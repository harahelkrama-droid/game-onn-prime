import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Clapperboard } from 'lucide-react'
import { CoverImage } from '../../components/ui/CoverImage'
import { EmptyState } from '../../components/ui/Feedback'
import { useAnimes } from '../../context/AnimesContext'
import { formatInt, formatScore, pluralize } from '../../lib/format'
import { topByRequests } from '../../lib/ranking'

/** Aba do admin: quais animes a galera mais pediu para o próximo vídeo. */
export function RequestsTab() {
  const { items, loading } = useAnimes()
  const requested = useMemo(() => topByRequests(items, 50), [items])
  const max = requested[0]?.stats.requestCount ?? 1

  if (loading) {
    return <p className="text-sm text-zinc-400">Carregando os pedidos…</p>
  }

  if (requested.length === 0) {
    return (
      <EmptyState
        icon={<Clapperboard className="size-10" aria-hidden="true" />}
        title="Nenhum pedido de vídeo ainda"
        description="Quando a galera clicar em “Quero vídeo sobre esse”, o ranking aparece aqui."
      />
    )
  }

  return (
    <ol className="space-y-2">
      {requested.map((anime, index) => (
        <li key={anime.id}>
          <Link
            to={`/animes/${anime.id}`}
            className="group flex items-center gap-3 rounded-2xl bg-night-850 p-3 ring-1 ring-white/8 transition hover:bg-night-800 hover:ring-white/20"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white/6 font-display text-sm font-bold text-zinc-400">
              {index + 1}
            </span>
            <CoverImage
              src={anime.coverUrl}
              alt=""
              className="h-14 w-10 shrink-0 rounded-lg object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm font-semibold text-zinc-100 group-hover:text-white">
                {anime.title}
              </p>
              <p className="text-xs text-zinc-500">
                Nota da galera {formatScore(anime.stats.ratingAvg)} · {anime.stats.ratingCount}{' '}
                {pluralize(anime.stats.ratingCount, 'voto', 'votos')}
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/6">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-lilac-500 to-sakura-500"
                  style={{ width: `${Math.max(8, (anime.stats.requestCount / max) * 100)}%` }}
                />
              </div>
            </div>
            <p className="shrink-0 text-right text-sm font-semibold text-sakura-300">
              {formatInt(anime.stats.requestCount)}{' '}
              <span className="text-xs font-normal text-zinc-500">
                {pluralize(anime.stats.requestCount, 'pedido', 'pedidos')}
              </span>
            </p>
          </Link>
        </li>
      ))}
    </ol>
  )
}
