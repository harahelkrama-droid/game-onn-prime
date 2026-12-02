import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Plus, RefreshCw, Star } from 'lucide-react'
import { useAnimes } from '../../context/AnimesContext'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { cn } from '../../lib/cn'
import {
  currentSeason,
  episodesLabel,
  formatScore,
  seasonLabel,
  typeLabel,
} from '../../lib/format'
import {
  getSeasonAnime,
  jikanToAnimeInput,
  pickCardCoverUrl,
  type JikanAnime,
  type SeasonFilter,
} from '../../lib/jikan'
import { Button } from '../ui/Button'
import { CoverImage } from '../ui/CoverImage'
import { ErrorState, Skeleton } from '../ui/Feedback'

const FILTERS: Array<{ value: SeasonFilter; label: string }> = [
  { value: 'tv', label: 'Séries' },
  { value: 'movie', label: 'Filmes' },
  { value: 'all', label: 'Tudo' },
]

const GRID = 'grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6'

/** "Animes da Temporada Atual" — puxado automaticamente da API Jikan (/seasons/now). */
export function SeasonSection() {
  const { byMalId, addAnime } = useAnimes()
  const { isAdmin } = useAuth()
  const { toast } = useToast()

  const [filter, setFilter] = useState<SeasonFilter>('tv')
  const [items, setItems] = useState<JikanAnime[]>([])
  const [page, setPage] = useState(1)
  const [hasNext, setHasNext] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [addingId, setAddingId] = useState<number | null>(null)
  const requestId = useRef(0)

  const load = useCallback(
    async (targetPage: number, activeFilter: SeasonFilter, force = false) => {
      const id = ++requestId.current
      if (targetPage === 1) setLoading(true)
      else setLoadingMore(true)
      setError(null)

      try {
        const result = await getSeasonAnime(targetPage, activeFilter, { force })
        if (id !== requestId.current) return

        setItems((current) => {
          if (targetPage === 1) return result.items
          const seen = new Set(current.map((item) => item.mal_id))
          return [...current, ...result.items.filter((item) => !seen.has(item.mal_id))]
        })
        setPage(targetPage)
        setHasNext(result.hasNextPage)
      } catch (e) {
        if (id !== requestId.current) return
        setError(e instanceof Error ? e.message : 'Não foi possível carregar a temporada.')
      } finally {
        if (id === requestId.current) {
          setLoading(false)
          setLoadingMore(false)
        }
      }
    },
    [],
  )

  useEffect(() => {
    void load(1, filter)
  }, [filter, load])

  const seasonText = useMemo(() => {
    const sample = items.find((item) => item.season && item.year)
    if (sample?.season && sample.year) return seasonLabel(sample.season, sample.year)
    const fallback = currentSeason()
    return seasonLabel(fallback.season, fallback.year)
  }, [items])

  const handleAdd = async (item: JikanAnime) => {
    setAddingId(item.mal_id)
    try {
      await addAnime(jikanToAnimeInput(item), null)
      toast(`"${item.title}" entrou na sua lista!`, 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não foi possível adicionar o anime.', 'error')
    } finally {
      setAddingId(null)
    }
  }

  return (
    <section id="temporada" className="scroll-mt-20">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-2xl font-bold text-zinc-100 sm:text-3xl">
              Animes da Temporada Atual
            </h2>
            {seasonText ? (
              <span className="rounded-full bg-lilac-500/20 px-3 py-1 text-xs font-semibold text-lilac-300 ring-1 ring-lilac-400/35">
                {seasonText}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-zinc-400">
            Atualizado automaticamente pelo MyAnimeList. Nota exibida: a do MyAnimeList.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Filtrar por tipo"
            className="flex rounded-xl bg-white/5 p-1 ring-1 ring-white/10"
          >
            {FILTERS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFilter(option.value)}
                aria-pressed={filter === option.value}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                  filter === option.value
                    ? 'bg-white/14 text-white'
                    : 'text-zinc-400 hover:text-zinc-200',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void load(1, filter, true)}
            disabled={loading}
            className="grid size-9 place-items-center rounded-xl bg-white/5 text-zinc-400 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
            aria-label="Atualizar lista da temporada"
            title="Atualizar"
          >
            <RefreshCw className={cn('size-4', loading && 'animate-spin')} aria-hidden="true" />
          </button>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void load(1, filter, true)} />
      ) : loading ? (
        <div className={GRID} aria-hidden="true">
          {Array.from({ length: 12 }, (_, index) => (
            <div key={index} className="overflow-hidden rounded-2xl bg-night-850 ring-1 ring-white/6">
              <Skeleton className="aspect-[2/3] rounded-none" />
              <div className="space-y-2 p-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-8 w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/12 px-6 py-10 text-center text-sm text-zinc-400">
          A API não devolveu animes para essa combinação. Tente outro filtro.
        </p>
      ) : (
        <>
          <ul className={GRID}>
            {items.map((item, idx) => {
              const inList = byMalId.get(item.mal_id)
              const info = [typeLabel(item.type), episodesLabel(item.episodes)]
                .filter(Boolean)
                .join(' · ')

              return (
                <li
                  key={item.mal_id}
                  className="group flex flex-col overflow-hidden rounded-2xl bg-night-850 ring-1 ring-white/8 transition duration-300 hover:ring-white/20"
                >
                  <div className="relative aspect-[2/3] overflow-hidden bg-night-800">
                    <CoverImage
                      src={pickCardCoverUrl(item.images)}
                      alt={`Capa de ${item.title ?? 'anime'}`}
                      priority={idx < 6}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    {inList ? (
                      <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-emerald-500/25 px-2 py-0.5 text-[11px] font-semibold text-emerald-200 ring-1 ring-emerald-400/40 backdrop-blur">
                        <Check className="size-3" aria-hidden="true" />
                        Na lista
                      </span>
                    ) : null}
                    <span
                      className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-sky-300 ring-1 ring-white/15 backdrop-blur"
                      title="Nota no MyAnimeList"
                    >
                      <Star className="size-3 fill-current" aria-hidden="true" />
                      {formatScore(item.score ?? null)}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col gap-1.5 p-3">
                    <h3
                      className="line-clamp-2 font-display text-sm leading-snug font-semibold text-zinc-100"
                      title={item.title}
                    >
                      {item.title}
                    </h3>
                    <p className="text-[11px] text-zinc-500">{info}</p>

                    <div className="mt-auto pt-2">
                      {inList ? (
                        <Link
                          to={`/animes/${inList.id}`}
                          className="flex h-9 w-full items-center justify-center rounded-lg bg-white/5 text-xs font-semibold text-zinc-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white"
                        >
                          Ver na lista
                        </Link>
                      ) : isAdmin ? (
                        <Button
                          size="sm"
                          fullWidth
                          className="h-auto min-h-9 whitespace-normal py-1.5 leading-tight"
                          leftIcon={<Plus className="size-3.5" aria-hidden="true" />}
                          loading={addingId === item.mal_id}
                          onClick={() => void handleAdd(item)}
                        >
                          Adicionar na minha lista
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>

          {hasNext ? (
            <div className="mt-6 flex justify-center">
              <Button
                variant="secondary"
                loading={loadingMore}
                onClick={() => void load(page + 1, filter)}
              >
                Carregar mais animes
              </Button>
            </div>
          ) : null}
        </>
      )}
    </section>
  )
}
