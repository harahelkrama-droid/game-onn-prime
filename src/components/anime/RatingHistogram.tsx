import { useMemo } from 'react'
import { cn } from '../../lib/cn'
import { pluralize } from '../../lib/format'

interface RatingHistogramProps {
  ratings: number[]
  myScore: number | null
}

/** Distribuição das notas da galera (0 a 10). */
export function RatingHistogram({ ratings, myScore }: RatingHistogramProps) {
  const counts = useMemo(() => {
    const result = new Array<number>(11).fill(0)
    for (const score of ratings) {
      if (Number.isInteger(score) && score >= 0 && score <= 10) result[score]++
    }
    return result
  }, [ratings])

  const max = Math.max(1, ...counts)

  return (
    <div>
      <div className="flex h-28 items-end gap-1.5">
        {counts.map((count, score) => (
          <div key={score} className="flex h-full flex-1 items-end">
            <div
              className={cn(
                'w-full rounded-t-md transition-all duration-300',
                count === 0
                  ? 'bg-white/6'
                  : score === myScore
                    ? 'bg-lilac-400'
                    : 'bg-aqua-400/50',
              )}
              style={{ height: `${count === 0 ? 4 : Math.max(10, (count / max) * 100)}%` }}
              title={`${count} ${pluralize(count, 'voto', 'votos')} com nota ${score}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1.5">
        {counts.map((_, score) => (
          <span
            key={score}
            className={cn(
              'flex-1 text-center text-[10px]',
              score === myScore ? 'font-bold text-lilac-300' : 'text-zinc-500',
            )}
          >
            {score}
          </span>
        ))}
      </div>
    </div>
  )
}
