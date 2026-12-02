import { Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-white/6', className)} aria-hidden="true" />
}

export function PageSpinner({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-zinc-400">
      <Loader2 className="size-7 animate-spin text-lilac-400" aria-hidden="true" />
      <p className="text-sm">{label}</p>
    </div>
  )
}

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/12 bg-white/[0.02] px-6 py-12 text-center',
        className,
      )}
    >
      {icon ? <div className="text-zinc-500">{icon}</div> : null}
      <h3 className="font-display text-lg font-semibold text-zinc-100">{title}</h3>
      {description ? <p className="max-w-md text-sm text-zinc-400">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}

interface ErrorStateProps {
  message: string
  onRetry?: () => void
  className?: string
}

export function ErrorState({ message, onRetry, className }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center gap-3 rounded-2xl border border-rose-400/25 bg-rose-500/8 px-6 py-8 text-center',
        className,
      )}
    >
      <p className="text-sm text-rose-200">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg bg-white/8 px-3 py-1.5 text-xs font-semibold text-zinc-100 transition hover:bg-white/14"
        >
          Tentar de novo
        </button>
      ) : null}
    </div>
  )
}
