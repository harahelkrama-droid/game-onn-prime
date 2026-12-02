import type { AnimeListItem } from '../../data'
import { AnimeCard } from './AnimeCard'
import { Skeleton } from '../ui/Feedback'

const GRID = 'grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6'

export function AnimeGrid({ animes }: { animes: AnimeListItem[] }) {
  return (
    <div className={GRID}>
      {animes.map((anime) => (
        <AnimeCard key={anime.id} anime={anime} />
      ))}
    </div>
  )
}

export function AnimeGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className={GRID} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="overflow-hidden rounded-2xl bg-night-850 ring-1 ring-white/6">
          <Skeleton className="aspect-[2/3] rounded-none" />
          <div className="space-y-2 p-3">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  )
}
