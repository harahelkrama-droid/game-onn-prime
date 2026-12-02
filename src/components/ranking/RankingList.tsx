import { Link } from 'react-router-dom'
import type { AnimeListItem } from '../../data'
import { cn } from '../../lib/cn'
import { formatScore, pluralize } from '../../lib/format'
import { CoverImage } from '../ui/CoverImage'

function rankStyle(position: number): string {
  if (position === 1) return 'bg-gold-400 text-night-950 shadow-glow'
  if (position === 2) return 'bg-zinc-300 text-night-950'
  if (position === 3) return 'bg-amber-700 text-white'
  return 'bg-white/6 text-zinc-400'
}

interface RankingListProps {
  items: AnimeListItem[]
  emptyMessage?: string
}

export function RankingList({
  items,
  emptyMessage = 'Ainda não há votos. Seja a primeira pessoa a avaliar um anime!',
}: RankingListProps) {
  if (items.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-white/12 bg-white/[0.02] px-6 py-10 text-center text-sm text-zinc-400">
        {emptyMessage}
      </p>
    )
  }

  return (
    <ol className="space-y-2">
      {items.map((anime, index) => (
        <li key={anime.id}>
          <Link
            to={`/animes/${anime.id}`}
            className="group flex items-center gap-3 rounded-2xl bg-night-850/80 p-2.5 ring-1 ring-white/8 transition hover:bg-night-800 hover:ring-white/20 sm:gap-4 sm:p-3"
          >
            <span
              className={cn(
                'grid size-8 shrink-0 place-items-center rounded-xl font-display text-sm font-bold sm:size-10 sm:text-base',
                rankStyle(index + 1),
              )}
            >
              {index + 1}
            </span>

            <CoverImage
              src={anime.coverUrl}
              alt=""
              className="h-14 w-10 shrink-0 rounded-lg object-cover sm:h-16 sm:w-12"
            />

            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm font-semibold text-zinc-100 transition group-hover:text-white sm:text-base">
                {anime.title}
              </p>
              <p className="text-xs text-zinc-500">
                {anime.stats.ratingCount}{' '}
                {pluralize(anime.stats.ratingCount, 'voto', 'votos')}
              </p>
            </div>

            {anime.ownerRating !== null ? (
              <div className="hidden text-right sm:block">
                <p className="text-[10px] tracking-wider text-zinc-500 uppercase">Minha nota</p>
                <p className="text-sm font-semibold text-gold-300">
                  {formatScore(anime.ownerRating)}
                </p>
              </div>
            ) : null}

            <div className="text-right">
              <p className="text-[10px] tracking-wider text-zinc-500 uppercase">Galera</p>
              <p className="font-display text-lg font-bold text-aqua-300">
                {formatScore(anime.stats.ratingAvg)}
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ol>
  )
}
