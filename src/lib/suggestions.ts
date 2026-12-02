import { SUGGESTION_ENTRIES } from './suggestions-data'
import type { JikanAnime } from './jikan'

/**
 * Sugestões para nomes digitados errados: compara o texto com uma lista de
 * animes conhecidos e devolve os mais parecidos.
 */

export interface Suggestion {
  /** nome exibido e primeiro termo de busca */
  label: string
  /** termos alternativos para tentar na API, em ordem */
  terms: string[]
}

const MIN_QUERY_LENGTH = 2
const MIN_SCORE = 0.62
const CONTAINS_SCORE = 0.82

/** minúsculas, sem acento e sem pontuação */
export function normalizeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (a.length === 0) return b.length
  if (b.length === 0) return a.length

  let previous = new Array<number>(b.length + 1)
  let current = new Array<number>(b.length + 1)
  for (let j = 0; j <= b.length; j++) previous[j] = j

  for (let i = 1; i <= a.length; i++) {
    current[0] = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost)
    }
    const swap = previous
    previous = current
    current = swap
  }

  return previous[b.length]
}

function trigrams(value: string): Set<string> {
  const padded = `  ${value} `
  const result = new Set<string>()
  for (let i = 0; i <= padded.length - 3; i++) {
    result.add(padded.slice(i, i + 3))
  }
  return result
}

/** Coeficiente de Dice entre trigramas (0 a 1) */
function diceCoefficient(a: string, b: string): number {
  const left = trigrams(a)
  const right = trigrams(b)
  if (left.size === 0 || right.size === 0) return 0
  let shared = 0
  for (const gram of left) {
    if (right.has(gram)) shared++
  }
  return (2 * shared) / (left.size + right.size)
}

/** Semelhança entre dois textos já normalizados (0 a 1) */
export function similarityNormalized(a: string, b: string): number {
  if (!a || !b) return 0
  if (a === b) return 1

  const longest = Math.max(a.length, b.length)
  const byDistance = 1 - levenshtein(a, b) / longest
  const byTrigrams = diceCoefficient(a, b)
  let score = Math.max(byDistance, byTrigrams)

  const contained =
    (a.length >= 4 && b.includes(a)) || (b.length >= 4 && a.includes(b))
  if (contained) score = Math.max(score, CONTAINS_SCORE)

  return score
}

export function similarity(a: string, b: string): number {
  return similarityNormalized(normalizeText(a), normalizeText(b))
}

interface DictionaryEntry {
  label: string
  terms: string[]
  candidates: string[]
}

const DICTIONARY: DictionaryEntry[] = SUGGESTION_ENTRIES.map(([label, ...aliases]) => ({
  label,
  terms: [label, ...aliases],
  candidates: [label, ...aliases].map(normalizeText).filter(Boolean),
}))

/** Devolve os animes conhecidos mais parecidos com o texto digitado. */
export function getSuggestions(query: string, limit = 6): Suggestion[] {
  const normalized = normalizeText(query)
  if (normalized.length < MIN_QUERY_LENGTH) return []

  const scored: Array<{ entry: DictionaryEntry; score: number }> = []
  for (const entry of DICTIONARY) {
    let best = 0
    for (const candidate of entry.candidates) {
      const score = similarityNormalized(normalized, candidate)
      if (score > best) best = score
    }
    if (best >= MIN_SCORE) scored.push({ entry, score: best })
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.entry.label.length - b.entry.label.length ||
      a.entry.label.localeCompare(b.entry.label),
  )

  return scored.slice(0, limit).map(({ entry }) => ({ label: entry.label, terms: entry.terms }))
}

/** true quando algum resultado bate com o nome digitado (exato ou palavra/prefixo principal) */
export function hasExactTitle(items: JikanAnime[], query: string): boolean {
  const normalized = normalizeText(query)
  if (!normalized) return false

  return items.some((item) => {
    const titles = [
      item.title,
      item.title_english,
      item.title_japanese,
      ...(item.title_synonyms ?? []),
    ]
    return titles.some((title) => {
      if (!title) return false
      const normTitle = normalizeText(title)
      if (normTitle === normalized) return true
      if (normalized.length >= 3) {
        const words = normTitle.split(' ')
        if (words.includes(normalized) || normTitle.includes(normalized)) return true
      }
      return false
    })
  })
}

/**
 * Quando a busca não devolve nada, tenta recortes do próprio texto
 * (sem a última palavra, só a palavra mais longa) para achar algo parecido.
 */
export function fallbackQueries(query: string): string[] {
  const words = normalizeText(query).split(' ').filter(Boolean)
  if (words.length < 2) return []

  const withoutLast = words.slice(0, -1).join(' ')
  const longest = [...words].sort((a, b) => b.length - a.length)[0]
  const candidates = [withoutLast, longest]
  const unique = new Set<string>()

  for (const candidate of candidates) {
    if (candidate.length >= 3 && candidate !== normalizeText(query)) {
      unique.add(candidate)
    }
  }
  return [...unique]
}
