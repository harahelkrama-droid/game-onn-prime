export type SeasonKey = 'winter' | 'spring' | 'summer' | 'fall'

export const SEASON_LABELS: Record<string, string> = {
  winter: 'Inverno',
  spring: 'Primavera',
  summer: 'Verão',
  fall: 'Outono',
}

export const STATUS_LABELS: Record<string, string> = {
  'Finished Airing': 'Finalizado',
  'Currently Airing': 'Em exibição',
  'Not yet aired': 'Em breve',
}

export const TYPE_LABELS: Record<string, string> = {
  TV: 'TV',
  Movie: 'Filme',
  OVA: 'OVA',
  ONA: 'ONA',
  Special: 'Especial',
  Music: 'Música',
  'TV Special': 'Especial de TV',
}

export function seasonFromMonth(month: number | null | undefined): SeasonKey | null {
  if (!month || month < 1 || month > 12) return null
  if (month <= 3) return 'winter'
  if (month <= 6) return 'spring'
  if (month <= 9) return 'summer'
  return 'fall'
}

export function currentSeason(now: Date = new Date()): { season: SeasonKey; year: number } {
  return { season: seasonFromMonth(now.getMonth() + 1) ?? 'winter', year: now.getFullYear() }
}

/** "Outono 2026", "2026" ou null */
export function seasonLabel(season: string | null | undefined, year: number | null | undefined): string | null {
  const name = season ? (SEASON_LABELS[season] ?? null) : null
  if (name && year) return `${name} ${year}`
  if (year) return String(year)
  return name
}

export function typeLabel(type: string | null | undefined): string | null {
  if (!type) return null
  return TYPE_LABELS[type] ?? type
}

export function statusLabel(status: string | null | undefined): string | null {
  if (!status) return null
  return STATUS_LABELS[status] ?? status
}

/** 8.7 → "8,7" */
export function formatScore(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

/** 1234 → "1.234" */
export function formatInt(value: number): string {
  return value.toLocaleString('pt-BR')
}

export function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural
}

export function episodesLabel(episodes: number | null | undefined): string {
  if (episodes === null || episodes === undefined) return 'Episódios a definir'
  return `${episodes} ${pluralize(episodes, 'episódio', 'episódios')}`
}
