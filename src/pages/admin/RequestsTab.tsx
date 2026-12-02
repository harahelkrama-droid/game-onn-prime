import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Clapperboard, MessageSquareText } from 'lucide-react'
import {
  VIDEO_TYPE_OPTIONS,
  getVideoTypeMeta,
} from '../../components/anime/VideoRequestButton'
import { CoverImage } from '../../components/ui/CoverImage'
import { EmptyState } from '../../components/ui/Feedback'
import { useAnimes } from '../../context/AnimesContext'
import type { VideoRequestEntry, VideoRequestKind } from '../../data/types'
import { cn } from '../../lib/cn'
import { formatDate, formatInt, formatScore, pluralize } from '../../lib/format'
import { topByRequests } from '../../lib/ranking'

/** Aba do admin: ranking de animes pedidos + ideias escritas pelos inscritos (análise, comparar animes, teorias...). */
export function RequestsTab() {
  const { client, items, loading } = useAnimes()
  const [entries, setEntries] = useState<VideoRequestEntry[]>([])
  const [loadingEntries, setLoadingEntries] = useState(true)
  const [filterKind, setFilterKind] = useState<'all' | VideoRequestKind>('all')

  useEffect(() => {
    let active = true
    setLoadingEntries(true)
    client
      .listAnimeVideoRequests()
      .then((list) => {
        if (active) setEntries(list)
      })
      .catch(() => {
        if (active) setEntries([])
      })
      .finally(() => {
        if (active) setLoadingEntries(false)
      })

    return () => {
      active = false
    }
  }, [client, items])

  const requested = useMemo(() => topByRequests(items, 50), [items])
  const max = requested[0]?.stats.requestCount ?? 1

  const entriesByAnime = useMemo(() => {
    const map = new Map<string, VideoRequestEntry[]>()
    for (const entry of entries) {
      if (filterKind !== 'all' && entry.videoType !== filterKind) continue
      const current = map.get(entry.animeId) ?? []
      current.push(entry)
      map.set(entry.animeId, current)
    }
    return map
  }, [entries, filterKind])

  const visibleAnimes = useMemo(() => {
    if (filterKind === 'all') return requested
    return requested.filter((anime) => (entriesByAnime.get(anime.id)?.length ?? 0) > 0)
  }, [requested, filterKind, entriesByAnime])

  if (loading || loadingEntries) {
    return <p className="text-sm text-zinc-400">Carregando os pedidos de vídeo…</p>
  }

  if (requested.length === 0) {
    return (
      <EmptyState
        icon={<Clapperboard className="size-10" aria-hidden="true" />}
        title="Nenhum pedido de vídeo ainda"
        description="Quando a galera pedir um vídeo (análise, comparar animes, teorias...), o ranking e as mensagens aparecem aqui."
      />
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/8 bg-night-850/70 p-3">
        <span className="text-xs font-semibold text-zinc-400">Filtrar por formato:</span>
        <button
          type="button"
          onClick={() => setFilterKind('all')}
          className={cn(
            'rounded-xl px-3 py-1 text-xs font-semibold transition',
            filterKind === 'all'
              ? 'bg-white/14 text-white'
              : 'text-zinc-400 hover:bg-white/6 hover:text-zinc-200',
          )}
        >
          Todos ({entries.length})
        </button>
        {VIDEO_TYPE_OPTIONS.map((opt) => {
          const total = entries.filter((e) => e.videoType === opt.value).length
          if (total === 0) return null
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilterKind(opt.value)}
              className={cn(
                'rounded-xl px-3 py-1 text-xs font-semibold transition',
                filterKind === opt.value
                  ? cn('ring-1', opt.badgeClass)
                  : 'text-zinc-400 hover:bg-white/6 hover:text-zinc-200',
              )}
            >
              {opt.label} ({total})
            </button>
          )
        })}
      </div>

      {visibleAnimes.length === 0 ? (
        <p className="rounded-2xl border border-white/8 bg-night-850 p-6 text-center text-sm text-zinc-400">
          Nenhum pedido encontrado para esse filtro.
        </p>
      ) : (
        <ol className="space-y-3">
          {visibleAnimes.map((anime, index) => {
            const animeEntries = entriesByAnime.get(anime.id) ?? []
            return (
              <li
                key={anime.id}
                className="rounded-2xl border border-white/8 bg-night-850 p-4 transition hover:border-white/15"
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white/6 font-display text-sm font-bold text-zinc-400">
                    {index + 1}
                  </span>
                  <CoverImage
                    src={anime.coverUrl}
                    alt=""
                    className="h-14 w-10 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/animes/${anime.id}`}
                      className="truncate font-display text-base font-bold text-zinc-100 hover:text-lilac-300"
                    >
                      {anime.title}
                    </Link>
                    <p className="text-xs text-zinc-500">
                      Nota da galera {formatScore(anime.stats.ratingAvg)} · {anime.stats.ratingCount}{' '}
                      {pluralize(anime.stats.ratingCount, 'voto', 'votos')}
                    </p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/6">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-lilac-500 to-sakura-500"
                        style={{
                          width: `${Math.max(8, (anime.stats.requestCount / max) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                  <p className="shrink-0 text-right text-sm font-semibold text-sakura-300">
                    {formatInt(anime.stats.requestCount)}{' '}
                    <span className="text-xs font-normal text-zinc-500">
                      {pluralize(anime.stats.requestCount, 'pedido', 'pedidos')}
                    </span>
                  </p>
                </div>

                {animeEntries.length > 0 ? (
                  <div className="mt-3 space-y-2 border-t border-white/8 pt-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                      <MessageSquareText className="size-3.5 text-lilac-400" aria-hidden="true" />
                      O que a galera pediu sobre {anime.title}
                    </p>
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {animeEntries.map((entry) => {
                        const meta = getVideoTypeMeta(entry.videoType)
                        return (
                          <li
                            key={entry.id}
                            className="rounded-xl border border-white/8 bg-night-900/75 p-3 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-zinc-200">{entry.authorName}</span>
                              <span
                                className={cn(
                                  'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ring-1',
                                  meta.badgeClass,
                                )}
                              >
                                {meta.label}
                              </span>
                            </div>
                            {entry.idea ? (
                              <p className="mt-1.5 leading-relaxed whitespace-pre-line text-zinc-300">
                                “{entry.idea}”
                              </p>
                            ) : (
                              <p className="mt-1.5 italic text-zinc-500">
                                Pedido rápido (sem texto adicional)
                              </p>
                            )}
                            {entry.createdAt && !entry.createdAt.startsWith('1970-') ? (
                              <p className="mt-1.5 text-[10px] text-zinc-500">
                                {formatDate(entry.createdAt)}
                              </p>
                            ) : null}
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
