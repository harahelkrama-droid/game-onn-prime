import { Clapperboard } from 'lucide-react'
import { cn } from '../../lib/cn'
import { formatInt } from '../../lib/format'

interface VideoRequestButtonProps {
  requested: boolean
  count: number
  onToggle: () => void
  disabled?: boolean
  busy?: boolean
  className?: string
}

/** Botão "Quero vídeo sobre esse": a galera vota no próximo vídeo. */
export function VideoRequestButton({
  requested,
  count,
  onToggle,
  disabled = false,
  busy = false,
  className,
}: VideoRequestButtonProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled || busy}
      aria-pressed={requested}
      className={cn(
        'inline-flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lilac-400 disabled:cursor-not-allowed disabled:opacity-60',
        requested
          ? 'bg-sakura-500/20 text-sakura-200 ring-1 ring-sakura-400/50 hover:bg-sakura-500/28'
          : 'bg-white/6 text-zinc-100 ring-1 ring-white/12 hover:bg-white/12 hover:ring-white/20',
        className,
      )}
    >
      <Clapperboard className="size-4 shrink-0" aria-hidden="true" />
      <span>{requested ? 'Vídeo pedido!' : 'Quero vídeo sobre esse'}</span>
      <span className="rounded-full bg-black/40 px-2 py-0.5 text-xs tabular-nums">
        {formatInt(count)}
      </span>
    </button>
  )
}
