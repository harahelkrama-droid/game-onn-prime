import { cn } from '../../lib/cn'

const SCORES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const

function selectedStyle(score: number): string {
  if (score <= 4) return 'bg-rose-500/25 text-rose-100 ring-2 ring-rose-400'
  if (score <= 6) return 'bg-amber-400/25 text-amber-100 ring-2 ring-amber-300'
  if (score <= 8) return 'bg-sky-400/25 text-sky-100 ring-2 ring-sky-300'
  return 'bg-emerald-400/25 text-emerald-100 ring-2 ring-emerald-300'
}

interface RatingPickerProps {
  value: number | null
  onChange: (score: number) => void
  disabled?: boolean
  busy?: boolean
  label?: string
}

/** Seletor de nota de 0 a 10 (um voto por pessoa, que pode ser mudado depois). */
export function RatingPicker({
  value,
  onChange,
  disabled = false,
  busy = false,
  label = 'Sua nota',
}: RatingPickerProps) {
  const hint = busy
    ? 'Salvando…'
    : value === null
      ? 'Toque em um número para avaliar'
      : 'Toque em outro número para mudar'

  return (
    <div>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-zinc-200">{label}</span>
        <span className="text-xs text-zinc-500">{hint}</span>
      </div>

      <div
        role="radiogroup"
        aria-label={label}
        className="grid grid-cols-6 gap-1.5 sm:grid-cols-11"
      >
        {SCORES.map((score) => {
          const selected = value === score
          return (
            <button
              key={score}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`Nota ${score}`}
              disabled={disabled || busy}
              onClick={() => onChange(score)}
              className={cn(
                'h-11 rounded-xl font-display text-sm font-bold transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lilac-400 disabled:cursor-not-allowed disabled:opacity-50',
                selected
                  ? selectedStyle(score)
                  : 'bg-white/5 text-zinc-300 ring-1 ring-white/10 hover:bg-white/12 hover:text-white',
              )}
            >
              {score}
            </button>
          )
        })}
      </div>
    </div>
  )
}
