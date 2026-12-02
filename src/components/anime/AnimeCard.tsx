import { Link } from 'react-router-dom'
import { MessageSquare, Users } from 'lucide-react'
import type { AnimeListItem } from '../../data'
import { cn } from '../../lib/cn'
import { formatScore, seasonLabel, typeLabel } from '../../lib/format'
import { CoverImage } from '../ui/CoverImage'
import { ScorePill } from '../ui/ScorePill'

interface AnimeCardProps {
  anime: AnimeListItem
  className?: string
}

export function AnimeCard({ anime, className }: AnimeCardProps) {
  const period = seasonLabel(anime.season, anime.year)

  return (
    <Link
      to={`/animes/${anime.id}`}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-2xl bg-night-850 ring-1 ring-white/8 transition duration-300 hover:-translate-y-1 hover:ring-white/20',
        className,
      )}
    >
      <div className="relative aspect-[2/3] overflow-hidden bg-night-800">
        <CoverImage
          src={anime.coverUrl}
          alt={`Capa de ${anime.title}`}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-night-950/85 to-transparent" />

        {anime.ownerRating !== null ? (
          <ScorePill kind="owner" value={anime.ownerRating} className="absolute top-2 left-2" />
        ) : null}
        {anime.myRating !== null ? (
          <ScorePill kind="mine" value={anime.myRating} className="absolute top-2 right-2" />
        ) : null}

        <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between gap-2 text-[11px] font-medium text-zinc-300">
          <span className="truncate">{typeLabel(anime.type) ?? 'Anime'}</span>
          {period ? <span className="shrink-0 text-zinc-400">{period}</span> : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <h3 className="line-clamp-2 font-display text-sm leading-snug font-semibold text-zinc-100 transition group-hover:text-white">
          {anime.title}
        </h3>

        <div className="mt-auto flex items-center justify-between gap-2 text-xs">
          <span
            className="inline-flex items-center gap-1 font-medium text-aqua-300"
            title="Nota da galera"
          >
            <Users className="size-3.5" aria-hidden="true" />
            {formatScore(anime.stats.ratingAvg)}
            <span className="text-zinc-500">({anime.stats.ratingCount})</span>
          </span>
          <div className="flex items-center gap-2 text-zinc-500">
            {(anime.stats.commentCount ?? 0) > 0 ? (
              <span className="inline-flex items-center gap-1" title="Comentários">
                <MessageSquare className="size-3" aria-hidden="true" />
                {anime.stats.commentCount}
              </span>
            ) : null}
            {anime.malScore !== null ? <span>MAL {formatScore(anime.malScore)}</span> : null}
          </div>
        </div>
      </div>
    </Link>
  )
}
