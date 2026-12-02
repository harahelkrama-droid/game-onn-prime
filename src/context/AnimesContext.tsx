import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  DataError,
  data as defaultData,
  type Anime,
  type AnimeBase,
  type AnimeInput,
  type AnimeListItem,
  type AnimeStats,
  type DataClient,
} from '../data'
import { useAuth } from './AuthContext'

interface AnimesContextValue {
  /** cliente de dados ativo */
  client: DataClient
  /** lista completa, já com média da galera, votos e dados do usuário logado */
  items: AnimeListItem[]
  loading: boolean
  error: string | null
  /** mapa mal_id → item (para saber se um anime da API já está na lista) */
  byMalId: Map<number, AnimeListItem>
  refresh: () => Promise<void>
  addAnime: (input: AnimeInput, ownerRating: number | null) => Promise<Anime>
  deleteAnime: (id: string) => Promise<void>
  setOwnerRating: (id: string, score: number | null) => Promise<void>
  rate: (animeId: string, score: number) => Promise<void>
  unrate: (animeId: string) => Promise<void>
  toggleRequest: (animeId: string) => Promise<void>
  /** só no modo demonstração: cria animes de exemplo */
  seedDemo: () => Promise<number>
}

const AnimesContext = createContext<AnimesContextValue | null>(null)

const EMPTY_STATS: AnimeStats = { ratingCount: 0, ratingAvg: null, requestCount: 0 }

function toBase(anime: Anime): AnimeBase {
  const { synopsis: _synopsis, ...base } = anime
  return base
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocorreu um erro inesperado.'
}

interface AnimesProviderProps {
  children: ReactNode
  /** cliente de dados (injetável em testes) */
  client?: DataClient
}

export function AnimesProvider({ children, client = defaultData }: AnimesProviderProps) {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [animes, setAnimes] = useState<AnimeBase[]>([])
  const [stats, setStats] = useState<Record<string, AnimeStats>>({})
  const [myRatings, setMyRatings] = useState<Record<string, number>>({})
  const [myRequests, setMyRequests] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refreshStats = useCallback(async () => {
    try {
      setStats(await client.listStats())
    } catch {
      // mantém as estatísticas que já estão na tela
    }
  }, [client])

  const refresh = useCallback(async () => {
    try {
      const [list, nextStats] = await Promise.all([client.listAnimes(), client.listStats()])
      setAnimes(list)
      setStats(nextStats)
      setError(null)
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setLoading(false)
    }
  }, [client])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    if (!userId) {
      setMyRatings({})
      setMyRequests([])
      return
    }

    let active = true
    Promise.all([client.listMyRatings(userId), client.listMyRequests(userId)])
      .then(([ratings, requests]) => {
        if (!active) return
        setMyRatings(ratings)
        setMyRequests(requests)
      })
      .catch(() => {
        if (!active) return
        setMyRatings({})
        setMyRequests([])
      })

    return () => {
      active = false
    }
  }, [client, userId])

  const addAnime = useCallback(
    async (input: AnimeInput, ownerRating: number | null) => {
      if (!userId) throw new DataError('Entre na sua conta para adicionar animes.')
      const created = await client.addAnime(input, ownerRating, userId)
      const base = toBase(created)
      setAnimes((current) => [base, ...current.filter((anime) => anime.id !== base.id)])
      setStats((current) => ({ ...current, [base.id]: EMPTY_STATS }))
      return created
    },
    [client, userId],
  )

  const deleteAnime = useCallback(
    async (id: string) => {
      await client.deleteAnime(id)
      setAnimes((current) => current.filter((anime) => anime.id !== id))
      setStats((current) => {
        const next = { ...current }
        delete next[id]
        return next
      })
    },
    [client],
  )

  const setOwnerRating = useCallback(
    async (id: string, score: number | null) => {
      await client.setOwnerRating(id, score)
      setAnimes((current) =>
        current.map((anime) => (anime.id === id ? { ...anime, ownerRating: score } : anime)),
      )
    },
    [client],
  )

  const rate = useCallback(
    async (animeId: string, score: number) => {
      if (!userId) throw new DataError('Entre na sua conta para dar sua nota.')
      const previous = myRatings[animeId] ?? null
      setMyRatings((current) => ({ ...current, [animeId]: score }))

      try {
        await client.setRating(userId, animeId, score)
        await refreshStats()
      } catch (e) {
        setMyRatings((current) => {
          const next = { ...current }
          if (previous === null) delete next[animeId]
          else next[animeId] = previous
          return next
        })
        throw e
      }
    },
    [client, userId, myRatings, refreshStats],
  )

  const unrate = useCallback(
    async (animeId: string) => {
      if (!userId) throw new DataError('Entre na sua conta para avaliar.')
      const previous = myRatings[animeId] ?? null
      setMyRatings((current) => {
        const next = { ...current }
        delete next[animeId]
        return next
      })

      try {
        await client.removeRating(userId, animeId)
        await refreshStats()
      } catch (e) {
        if (previous !== null) {
          setMyRatings((current) => ({ ...current, [animeId]: previous }))
        }
        throw e
      }
    },
    [client, userId, myRatings, refreshStats],
  )

  const toggleRequest = useCallback(
    async (animeId: string) => {
      if (!userId) throw new DataError('Entre na sua conta para pedir um vídeo.')
      const wasRequested = myRequests.includes(animeId)
      setMyRequests((current) =>
        wasRequested ? current.filter((id) => id !== animeId) : [...current, animeId],
      )

      try {
        await client.setRequest(userId, animeId, !wasRequested)
        await refreshStats()
      } catch (e) {
        setMyRequests((current) =>
          wasRequested ? [...current, animeId] : current.filter((id) => id !== animeId),
        )
        throw e
      }
    },
    [client, userId, myRequests, refreshStats],
  )

  const seedDemo = useCallback(async () => {
    if (!client.seedDemo) return 0
    const added = await client.seedDemo()
    await refresh()
    return added
  }, [client, refresh])

  const items = useMemo<AnimeListItem[]>(() => {
    const requested = new Set(myRequests)
    return animes.map((anime) => ({
      ...anime,
      stats: stats[anime.id] ?? EMPTY_STATS,
      myRating: myRatings[anime.id] ?? null,
      myRequest: requested.has(anime.id),
    }))
  }, [animes, stats, myRatings, myRequests])

  const byMalId = useMemo(() => {
    const map = new Map<number, AnimeListItem>()
    for (const item of items) map.set(item.malId, item)
    return map
  }, [items])

  const value = useMemo<AnimesContextValue>(
    () => ({
      client,
      items,
      loading,
      error,
      byMalId,
      refresh,
      addAnime,
      deleteAnime,
      setOwnerRating,
      rate,
      unrate,
      toggleRequest,
      seedDemo,
    }),
    [
      client,
      items,
      loading,
      error,
      byMalId,
      refresh,
      addAnime,
      deleteAnime,
      setOwnerRating,
      rate,
      unrate,
      toggleRequest,
      seedDemo,
    ],
  )

  return <AnimesContext.Provider value={value}>{children}</AnimesContext.Provider>
}

export function useAnimes(): AnimesContextValue {
  const context = useContext(AnimesContext)
  if (!context) throw new Error('useAnimes precisa estar dentro de AnimesProvider.')
  return context
}
