import { Star } from 'lucide-react'
import { cn } from '../../lib/cn'
import { formatScore } from '../../lib/format'

export type ScoreKind = 'owner' | 'crowd' | 'mal' | 'mine'

const STYLES: Record<ScoreKind, string> = {
  owner: 'bg-gold-400/18 text-gold-300 ring-gold-400/40',
  crowd: 'bg-aqua-400/15 text-aqua-300 ring-aqua-400/35',
  mal: 'bg-sky-400/15 text-sky-300 ring-sky-400/30',
  mine: 'bg-lilac-500/25 text-lilac-300 ring-lilac-400/40',
}

export const SCORE_LABELS: Record<ScoreKind, string> = {
  owner: 'Minha nota',
  crowd: 'Nota da galera',
  mal: 'Nota no MyAnimeList',
  mine: 'Sua nota',
}

interface ScorePillProps {
  kind: ScoreKind
  value: number | null
  className?: string
}

export function ScorePill({ kind, value, className }: ScorePillProps) {
  return (
    <span
      title={SCORE_LABELS[kind]}
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 backdrop-blur',
        STYLES[kind],
        className,
      )}
    >
      <Star className="size-3 fill-current" aria-hidden="true" />
      {formatScore(value)}
    </span>
  )
}
