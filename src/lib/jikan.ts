import { seasonFromMonth } from './format'
import type { AnimeInput } from '../data/types'

/**
 * Cliente da API Jikan (https://jikan.moe) — API pública do MyAnimeList.
 * Não precisa de chave. Limites oficiais: ~3 pedidos por segundo e 60 por minuto,
 * por isso aqui há fila, cache e nova tentativa automática em caso de 429.
 */

export const JIKAN_BASE_URL = 'https://api.jikan.moe/v4'

const DEFAULT_MIN_INTERVAL_MS = 420
const MAX_RETRIES = 2
const CACHE_PREFIX = 'diario-animes:jikan:'
const SEARCH_TTL_MS = 10 * 60 * 1000
const SEASON_TTL_MS = 30 * 60 * 1000
const PAGE_SIZE = 24

// ---------------------------------------------------------------------------
// Tipos (apenas os campos usados pelo site)
// ---------------------------------------------------------------------------
export interface JikanImageSet {
  image_url?: string
  small_image_url?: string
  large_image_url?: string
}

export interface JikanImages {
  jpg?: JikanImageSet
  webp?: JikanImageSet
}

export interface JikanEntity {
  mal_id?: number
  type?: string
  name?: string
  url?: string
}

export interface JikanDateParts {
  day?: number | null
  month?: number | null
  year?: number | null
}

export interface JikanAnime {
  mal_id: number
  url?: string
  images?: JikanImages
  title?: string
  title_english?: string | null
  title_japanese?: string | null
  title_synonyms?: string[]
  type?: string | null
  episodes?: number | null
  status?: string | null
  airing?: boolean
  aired?: {
    from?: string | null
    to?: string | null
    prop?: { from?: JikanDateParts; to?: JikanDateParts }
  }
  duration?: string | null
  rating?: string | null
  score?: number | null
  scored_by?: number | null
  rank?: number | null
  popularity?: number | null
  members?: number | null
  synopsis?: string | null
  season?: string | null
  year?: number | null
  broadcast?: { string?: string | null }
  genres?: JikanEntity[]
  themes?: JikanEntity[]
  demographics?: JikanEntity[]
  studios?: JikanEntity[]
}

export interface JikanPagination {
  last_visible_page?: number
  has_next_page?: boolean
  current_page?: number
  items?: { count?: number; total?: number; per_page?: number }
}

export interface JikanListResponse<T> {
  data?: T[]
  pagination?: JikanPagination
}

export interface JikanPage {
  items: JikanAnime[]
  page: number
  hasNextPage: boolean
  total: number
}

export type SeasonFilter = 'tv' | 'movie' | 'all'

export class JikanError extends Error {
  readonly status: number | null

  constructor(message: string, status: number | null = null) {
    super(message)
    this.name = 'JikanError'
    this.status = status
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

// ---------------------------------------------------------------------------
// Conversão Jikan → formato do site
// ---------------------------------------------------------------------------
/** Capa grande e em WebP primeiro (carrega até 3x mais rápido) para salvar e exibir no destaque */
export function pickCoverUrl(images: JikanImages | undefined): string | null {
  return (
    images?.webp?.large_image_url ||
    images?.jpg?.large_image_url ||
    images?.webp?.image_url ||
    images?.jpg?.image_url ||
    null
  )
}

/** Miniatura leve (WebP / tamanho padrão ~20–35 KB) para grades de cards carregarem na hora */
export function pickCardCoverUrl(images: JikanImages | undefined): string | null {
  return (
    images?.webp?.image_url ||
    images?.jpg?.image_url ||
    images?.webp?.large_image_url ||
    images?.jpg?.large_image_url ||
    null
  )
}

/** Remove o rodapé "[Written by MAL Rewrite]" que vem em muitas sinopses. */
export function cleanSynopsis(synopsis: string | null | undefined): string | null {
  if (!synopsis) return null
  const cleaned = synopsis.replace(/\s*\[Written by [^\]]*\]\s*$/i, '').trim()
  return cleaned || null
}

export function jikanToAnimeInput(item: JikanAnime): AnimeInput {
  const from = item.aired?.prop?.from
  return {
    malId: item.mal_id,
    title: item.title?.trim() || `Anime #${item.mal_id}`,
    titleEnglish: item.title_english?.trim() || null,
    titleJapanese: item.title_japanese?.trim() || null,
    synopsis: cleanSynopsis(item.synopsis),
    coverUrl: pickCoverUrl(item.images) ?? '',
    episodes: typeof item.episodes === 'number' ? item.episodes : null,
    year:
      typeof item.year === 'number'
        ? item.year
        : typeof from?.year === 'number'
          ? from.year
          : null,
    season: item.season ?? seasonFromMonth(from?.month ?? null),
    airStatus: item.status ?? null,
    type: item.type ?? null,
    malScore: typeof item.score === 'number' ? item.score : null,
    malUrl: item.url ?? `https://myanimelist.net/anime/${item.mal_id}`,
    genres: (item.genres ?? []).map((g) => g.name).filter((n): n is string => Boolean(n)),
    studios: (item.studios ?? []).map((s) => s.name).filter((n): n is string => Boolean(n)),
  }
}

// ---------------------------------------------------------------------------
// Cliente
// ---------------------------------------------------------------------------
type Params = Record<string, string | number | boolean | undefined>

interface CacheEntry {
  expiresAt: number
  value: unknown
}

export interface JikanClientOptions {
  /** implementação de fetch (permite trocar por uma de teste) */
  fetchImpl?: (url: string, init?: RequestInit) => Promise<Response>
  /** intervalo mínimo entre pedidos, em ms */
  minIntervalMs?: number
  baseUrl?: string
  cache?: boolean
}

export interface JikanClient {
  /** busca animes pelo nome */
  searchAnime(query: string, page?: number, signal?: AbortSignal): Promise<JikanPage>
  /** animes da temporada mais recente (/seasons/now) */
  getSeasonAnime(
    page?: number,
    filter?: SeasonFilter,
    options?: { signal?: AbortSignal; force?: boolean },
  ): Promise<JikanPage>
}

function buildUrl(baseUrl: string, path: string, params: Params): string {
  const url = new URL(baseUrl + path)
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') continue
    url.searchParams.set(key, String(value))
  }
  return url.toString()
}

function toPage(response: JikanListResponse<JikanAnime> | null | undefined): JikanPage {
  const items = Array.isArray(response?.data) ? response.data : []
  return {
    items,
    page: response?.pagination?.current_page ?? 1,
    hasNextPage: Boolean(response?.pagination?.has_next_page),
    total: response?.pagination?.items?.total ?? items.length,
  }
}

export function createJikanClient(options: JikanClientOptions = {}): JikanClient {
  const baseUrl = options.baseUrl ?? JIKAN_BASE_URL
  const minInterval = options.minIntervalMs ?? DEFAULT_MIN_INTERVAL_MS
  const useCache = options.cache ?? true
  const doFetch: (url: string, init?: RequestInit) => Promise<Response> =
    options.fetchImpl ?? ((url, init) => fetch(url, init))

  const memory = new Map<string, CacheEntry>()
  const inflight = new Map<string, Promise<unknown>>()
  let queueTail: Promise<void> = Promise.resolve()
  let lastRequestAt = 0

  function readCache(key: string): CacheEntry | null {
    const hit = memory.get(key)
    if (hit) return hit
    const storageKey = CACHE_PREFIX + key
    for (const store of [
      typeof localStorage !== 'undefined' ? localStorage : null,
      typeof sessionStorage !== 'undefined' ? sessionStorage : null,
    ]) {
      if (!store) continue
      try {
        const raw = store.getItem(storageKey)
        if (!raw) continue
        const entry = JSON.parse(raw) as CacheEntry
        memory.set(key, entry)
        return entry
      } catch {
        // segue para o próximo armazenamento
      }
    }
    return null
  }

  function writeCache(key: string, value: unknown, ttlMs: number): void {
    const entry: CacheEntry = { expiresAt: Date.now() + ttlMs, value }
    memory.set(key, entry)
    const storageKey = CACHE_PREFIX + key
    const serialized = JSON.stringify(entry)
    try {
      localStorage.setItem(storageKey, serialized)
      return
    } catch {
      // se localStorage estiver cheio, tenta sessionStorage
    }
    try {
      sessionStorage.setItem(storageKey, serialized)
    } catch {
      // segue apenas em memória
    }
  }

  function abortError(): DOMException {
    return new DOMException('Pedido cancelado.', 'AbortError')
  }

  function sleep(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(abortError())
        return
      }
      const onAbort = () => {
        clearTimeout(timer)
        reject(abortError())
      }
      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', onAbort)
        resolve()
      }, ms)
      signal?.addEventListener('abort', onAbort, { once: true })
    })
  }

  /** Serializa apenas no ritmo mínimo (~180ms) sem esperar o download anterior terminar! */
  function enqueue<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    const slot = queueTail.then(async () => {
      if (signal?.aborted) throw abortError()
      const wait = lastRequestAt + minInterval - Date.now()
      if (wait > 0) await sleep(wait, signal)
      lastRequestAt = Date.now()
    })
    queueTail = slot.then(
      () => undefined,
      () => undefined,
    )
    return slot.then(() => {
      if (signal?.aborted) throw abortError()
      return task()
    })
  }

  async function fetchJson(url: string, signal?: AbortSignal): Promise<unknown> {
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      const timeoutCtrl = new AbortController()
      const timer = setTimeout(() => timeoutCtrl.abort(), 5000)
      const onOuterAbort = () => timeoutCtrl.abort()
      signal?.addEventListener('abort', onOuterAbort, { once: true })

      let response: Response
      try {
        response = await doFetch(url, {
          signal: timeoutCtrl.signal,
          headers: { Accept: 'application/json' },
        })
      } catch (error) {
        clearTimeout(timer)
        signal?.removeEventListener('abort', onOuterAbort)
        if (signal?.aborted) throw abortError()
        if (attempt >= MAX_RETRIES) {
          throw new JikanError(
            'Não foi possível conectar à API Jikan. Verifique sua conexão e tente de novo.',
          )
        }
        await sleep(500 * (attempt + 1), signal)
        continue
      }
      clearTimeout(timer)
      signal?.removeEventListener('abort', onOuterAbort)

      if (response.ok) {
        return (await response.json()) as unknown
      }

      const canRetry = response.status === 429 || response.status >= 500
      if (canRetry && attempt < MAX_RETRIES) {
        const retryAfter = Number(response.headers.get('Retry-After'))
        const waitMs =
          Number.isFinite(retryAfter) && retryAfter > 0
            ? Math.min(retryAfter * 1000, 8000)
            : 1500 * (attempt + 1)
        await sleep(waitMs, signal)
        continue
      }

      if (response.status === 429) {
        throw new JikanError(
          'A API Jikan está limitando os pedidos agora. Espere alguns segundos e tente de novo.',
          429,
        )
      }
      if (response.status === 404) {
        throw new JikanError('Anime não encontrado no MyAnimeList.', 404)
      }
      throw new JikanError(
        `A API Jikan respondeu com erro ${response.status}. Tente de novo em instantes.`,
        response.status,
      )
    }

    throw new JikanError('Não foi possível consultar a API Jikan.')
  }

  async function request<T>(
    path: string,
    params: Params,
    opts: { ttlMs: number; signal?: AbortSignal; force?: boolean },
  ): Promise<T> {
    const url = buildUrl(baseUrl, path, params)
    const cached = useCache ? readCache(url) : null
    if (cached && !opts.force && cached.expiresAt > Date.now()) {
      return cached.value as T
    }

    const run = async (): Promise<T> => {
      try {
        const value = await enqueue(() => fetchJson(url, opts.signal), opts.signal)
        if (useCache) writeCache(url, value, opts.ttlMs)
        return value as T
      } catch (error) {
        // se a API falhar, aproveita o último resultado salvo (mesmo vencido)
        if (cached && !isAbortError(error)) return cached.value as T
        throw error
      }
    }

    if (opts.signal || opts.force) return run()

    const pending = inflight.get(url)
    if (pending) return pending as Promise<T>

    const promise = run().finally(() => {
      inflight.delete(url)
    })
    inflight.set(url, promise)
    return promise
  }

  return {
    searchAnime(query, page = 1, signal) {
      return request<JikanListResponse<JikanAnime>>(
        '/anime',
        { q: query.trim(), page, limit: PAGE_SIZE, sfw: true },
        { ttlMs: SEARCH_TTL_MS, signal },
      ).then(toPage)
    },

    getSeasonAnime(page = 1, filter = 'tv', opts = {}) {
      return request<JikanListResponse<JikanAnime>>(
        '/seasons/now',
        {
          page,
          limit: PAGE_SIZE,
          filter: filter === 'all' ? undefined : filter,
          sfw: true,
        },
        { ttlMs: SEASON_TTL_MS, signal: opts.signal, force: opts.force },
      ).then(toPage)
    },
  }
}

export const jikan = createJikanClient()

export const searchAnime = jikan.searchAnime
export const getSeasonAnime = jikan.getSeasonAnime
