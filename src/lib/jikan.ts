import { currentSeason, seasonFromMonth } from './format'
import type { AnimeInput } from '../data/types'

/**
 * Cliente de busca de animes e temporada atual:
 * 1) Tenta primeiro a API Jikan (https://api.jikan.moe/v4) — oficial do MyAnimeList, sem chave.
 * 2) Se a Jikan estiver lenta (> 3,5s), der rate-limit (429), cair ou for bloqueada pela rede/ISP,
 *    faz fallback AUTOMÁTICO e transparente para a API pública do AniList (https://graphql.anilist.co,
 *    também gratuita, sem chave de API, rapidíssima e já devolve o idMal oficial do MyAnimeList!).
 */

export const JIKAN_BASE_URL = 'https://api.jikan.moe/v4'
export const ANILIST_GRAPHQL_URL = 'https://graphql.anilist.co'

const DEFAULT_MIN_INTERVAL_MS = 280
const MAX_RETRIES = 1
const JIKAN_TIMEOUT_MS = 3800
const ANILIST_TIMEOUT_MS = 6000
const CACHE_PREFIX = 'diario-animes:jikan:v2:'
const SEARCH_TTL_MS = 60 * 60 * 1000
const SEASON_TTL_MS = 2 * 60 * 60 * 1000
const SEARCH_PAGE_SIZE = 12
const SEASON_PAGE_SIZE = 18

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

/** Remove tags HTML e o rodapé "[Written by MAL Rewrite]" que vêm em sinopses. */
export function cleanSynopsis(synopsis: string | null | undefined): string | null {
  if (!synopsis) return null
  const withoutHtml = synopsis
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?[^>]+(>|$)/g, '')
  const cleaned = withoutHtml
    .replace(/\s*\[Written by [^\]]*\]\s*$/i, '')
    .replace(/\s*\(Source:[^)]+\)\s*$/i, '')
    .trim()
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
    genres: (item.genres ?? [])
      .map((genre) => genre.name?.trim() ?? '')
      .filter((name) => name.length > 0),
    studios: (item.studios ?? [])
      .map((studio) => studio.name?.trim() ?? '')
      .filter((name) => name.length > 0),
  }
}

// ---------------------------------------------------------------------------
// Fallback ultra-rápido via AniList GraphQL (público, sem chave de API)
// ---------------------------------------------------------------------------
interface AniListMedia {
  id: number
  idMal?: number | null
  title?: {
    romaji?: string | null
    english?: string | null
    native?: string | null
  }
  synonyms?: string[] | null
  coverImage?: {
    extraLarge?: string | null
    large?: string | null
    medium?: string | null
  }
  description?: string | null
  episodes?: number | null
  season?: string | null
  seasonYear?: number | null
  startDate?: { year?: number | null; month?: number | null; day?: number | null }
  status?: string | null
  format?: string | null
  averageScore?: number | null
  genres?: string[] | null
  studios?: { nodes?: Array<{ name?: string | null }> | null }
}

const ANILIST_MEDIA_FIELDS = `
  id
  idMal
  title { romaji english native }
  synonyms
  coverImage { extraLarge large medium }
  description(asHtml: false)
  episodes
  season
  seasonYear
  startDate { year month day }
  status
  format
  averageScore
  genres
  studios(isMain: true) { nodes { name } }
`

function mapAniListFormat(format: string | null | undefined): string | null {
  switch (format) {
    case 'TV':
    case 'TV_SHORT':
      return 'TV'
    case 'MOVIE':
      return 'Movie'
    case 'OVA':
      return 'OVA'
    case 'ONA':
      return 'ONA'
    case 'SPECIAL':
      return 'Special'
    default:
      return format ?? null
  }
}

function mapAniListStatus(status: string | null | undefined): string | null {
  switch (status) {
    case 'RELEASING':
      return 'Currently Airing'
    case 'FINISHED':
      return 'Finished Airing'
    case 'NOT_YET_RELEASED':
      return 'Not yet aired'
    default:
      return status ?? null
  }
}

function mapAniListToJikan(media: AniListMedia): JikanAnime {
  const malId = media.idMal ?? 10_000_000 + media.id
  const large = media.coverImage?.extraLarge || media.coverImage?.large || undefined
  const medium = media.coverImage?.large || media.coverImage?.medium || large
  const year = media.seasonYear ?? media.startDate?.year ?? null
  const season = media.season ? media.season.toLowerCase() : seasonFromMonth(media.startDate?.month ?? null)

  return {
    mal_id: malId,
    url: media.idMal
      ? `https://myanimelist.net/anime/${media.idMal}`
      : `https://anilist.co/anime/${media.id}`,
    images: {
      webp: { large_image_url: large, image_url: medium, small_image_url: media.coverImage?.medium ?? medium },
      jpg: { large_image_url: large, image_url: medium, small_image_url: media.coverImage?.medium ?? medium },
    },
    title: media.title?.romaji || media.title?.english || `Anime #${malId}`,
    title_english: media.title?.english ?? null,
    title_japanese: media.title?.native ?? null,
    title_synonyms: media.synonyms?.filter(Boolean) ?? [],
    type: mapAniListFormat(media.format),
    episodes: media.episodes ?? null,
    status: mapAniListStatus(media.status),
    airing: media.status === 'RELEASING',
    aired: {
      prop: {
        from: {
          year: media.startDate?.year ?? null,
          month: media.startDate?.month ?? null,
          day: media.startDate?.day ?? null,
        },
      },
    },
    score:
      typeof media.averageScore === 'number'
        ? Math.round((media.averageScore / 10) * 100) / 100
        : null,
    synopsis: cleanSynopsis(media.description),
    season,
    year,
    genres: (media.genres ?? []).map((name) => ({ name })),
    studios: (media.studios?.nodes ?? [])
      .map((s) => s?.name?.trim() ?? '')
      .filter(Boolean)
      .map((name) => ({ name })),
  }
}

async function fetchAniListFallback(
  doFetch: (url: string, init?: RequestInit) => Promise<Response>,
  queryBody: string,
  variables: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<JikanPage> {
  const timeoutCtrl = new AbortController()
  const timer = setTimeout(() => timeoutCtrl.abort(), ANILIST_TIMEOUT_MS)
  const onOuterAbort = () => timeoutCtrl.abort()
  signal?.addEventListener('abort', onOuterAbort, { once: true })

  try {
    const res = await doFetch(ANILIST_GRAPHQL_URL, {
      method: 'POST',
      signal: timeoutCtrl.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query: queryBody, variables }),
    })
    clearTimeout(timer)
    signal?.removeEventListener('abort', onOuterAbort)

    if (!res.ok) {
      throw new JikanError(`AniList respondeu HTTP ${res.status}`, res.status)
    }

    const json = (await res.json()) as {
      data?: {
        Page?: {
          pageInfo?: { currentPage?: number; hasNextPage?: boolean; total?: number }
          media?: AniListMedia[]
        }
      }
    }

    const pageData = json.data?.Page
    const media = Array.isArray(pageData?.media) ? pageData.media : []
    const items = media.map(mapAniListToJikan)
    return {
      items,
      page: pageData?.pageInfo?.currentPage ?? 1,
      hasNextPage: Boolean(pageData?.pageInfo?.hasNextPage),
      total: pageData?.pageInfo?.total ?? items.length,
    }
  } catch (err) {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onOuterAbort)
    if (signal?.aborted) {
      throw new DOMException('Pedido cancelado.', 'AbortError')
    }
    throw err
  }
}

// ---------------------------------------------------------------------------
// Cliente com cache, fila suave e fallback automático Jikan → AniList
// ---------------------------------------------------------------------------
type Params = Record<string, string | number | boolean | undefined>

interface CacheEntry {
  expiresAt: number
  value: unknown
}

export interface JikanClientOptions {
  baseUrl?: string
  /** intervalo mínimo entre pedidos em ms (padrão 280ms) */
  minIntervalMs?: number
  /** implementação de fetch (permite trocar nos testes) */
  fetchImpl?: (url: string, init?: RequestInit) => Promise<Response>
  /** usa cache em memória + localStorage (padrão true) */
  cache?: boolean
  /** ativa fallback automático na AniList quando a Jikan falha (padrão true na rede real) */
  enableFallback?: boolean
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
  const enableFallback = options.enableFallback ?? !options.fetchImpl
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
        // segue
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
      // tenta sessionStorage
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
      const timer = setTimeout(() => timeoutCtrl.abort(), JIKAN_TIMEOUT_MS)
      const onOuterAbort = () => timeoutCtrl.abort()
      signal?.addEventListener('abort', onOuterAbort, { once: true })

      let response: Response
      try {
        // IMPORTANTE: sem headers customizados para evitar preflight CORS desnecessário!
        response = await doFetch(url, { signal: timeoutCtrl.signal })
      } catch {
        clearTimeout(timer)
        signal?.removeEventListener('abort', onOuterAbort)
        if (signal?.aborted) throw abortError()
        if (attempt >= MAX_RETRIES) {
          throw new JikanError(
            'Não foi possível conectar à API de animes. Verifique sua conexão e tente de novo.',
          )
        }
        await sleep(400 * (attempt + 1), signal)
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
            ? Math.min(retryAfter * 1000, 2500)
            : 800 * (attempt + 1)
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

  async function requestWithFallback(
    cacheKey: string,
    jikanRunner: () => Promise<JikanPage>,
    anilistRunner: () => Promise<JikanPage>,
    opts: { ttlMs: number; signal?: AbortSignal; force?: boolean },
  ): Promise<JikanPage> {
    const cached = useCache ? readCache(cacheKey) : null
    if (cached && !opts.force && cached.expiresAt > Date.now()) {
      return cached.value as JikanPage
    }

    const execute = async (): Promise<JikanPage> => {
      try {
        const page = await jikanRunner()
        if (useCache) writeCache(cacheKey, page, opts.ttlMs)
        return page
      } catch (jikanErr) {
        if (isAbortError(jikanErr)) throw jikanErr
        if (enableFallback) {
          try {
            const fallbackPage = await anilistRunner()
            if (useCache) writeCache(cacheKey, fallbackPage, opts.ttlMs)
            return fallbackPage
          } catch (fallbackErr) {
            if (isAbortError(fallbackErr)) throw fallbackErr
          }
        }
        if (cached) return cached.value as JikanPage
        throw jikanErr
      }
    }

    if (opts.signal || opts.force) return execute()

    const pending = inflight.get(cacheKey)
    if (pending) return pending as Promise<JikanPage>

    const promise = execute().finally(() => {
      inflight.delete(cacheKey)
    })
    inflight.set(cacheKey, promise)
    return promise
  }

  return {
    searchAnime(query, page = 1, signal) {
      const clean = query.trim()
      const url = buildUrl(baseUrl, '/anime', {
        q: clean,
        page,
        limit: SEARCH_PAGE_SIZE,
        sfw: true,
      })

      return requestWithFallback(
        url,
        () =>
          enqueue(() => fetchJson(url, signal), signal).then((raw) =>
            toPage(raw as JikanListResponse<JikanAnime>),
          ),
        () =>
          fetchAniListFallback(
            doFetch,
            `query ($search: String, $page: Int, $perPage: Int) {
              Page(page: $page, perPage: $perPage) {
                pageInfo { currentPage hasNextPage total }
                media(search: $search, type: ANIME, isAdult: false, sort: [SEARCH_MATCH, POPULARITY_DESC]) {
                  ${ANILIST_MEDIA_FIELDS}
                }
              }
            }`,
            { search: clean, page, perPage: SEARCH_PAGE_SIZE },
            signal,
          ),
        { ttlMs: SEARCH_TTL_MS, signal },
      )
    },

    getSeasonAnime(page = 1, filter = 'tv', opts = {}) {
      const url = buildUrl(baseUrl, '/seasons/now', {
        page,
        limit: SEASON_PAGE_SIZE,
        filter: filter === 'all' ? undefined : filter,
        sfw: true,
      })
      const current = currentSeason()
      const formatIn =
        filter === 'tv'
          ? ['TV', 'TV_SHORT']
          : filter === 'movie'
            ? ['MOVIE']
            : ['TV', 'TV_SHORT', 'MOVIE', 'ONA', 'OVA']

      return requestWithFallback(
        url,
        () =>
          enqueue(() => fetchJson(url, opts.signal), opts.signal).then((raw) =>
            toPage(raw as JikanListResponse<JikanAnime>),
          ),
        () =>
          fetchAniListFallback(
            doFetch,
            `query ($page: Int, $perPage: Int, $season: MediaSeason, $seasonYear: Int, $formats: [MediaFormat]) {
              Page(page: $page, perPage: $perPage) {
                pageInfo { currentPage hasNextPage total }
                media(season: $season, seasonYear: $seasonYear, format_in: $formats, type: ANIME, isAdult: false, sort: [POPULARITY_DESC]) {
                  ${ANILIST_MEDIA_FIELDS}
                }
              }
            }`,
            {
              page,
              perPage: SEASON_PAGE_SIZE,
              season: current.season.toUpperCase(),
              seasonYear: current.year,
              formats: formatIn,
            },
            opts.signal,
          ),
        { ttlMs: SEASON_TTL_MS, signal: opts.signal, force: opts.force },
      )
    },
  }
}

export const jikan = createJikanClient()

export const searchAnime = jikan.searchAnime
export const getSeasonAnime = jikan.getSeasonAnime
