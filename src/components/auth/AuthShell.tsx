import type { ReactNode } from 'react'
import { Clapperboard, Star, Users } from 'lucide-react'
import { cn } from '../../lib/cn'

export const INPUT_CLASS =
  'h-11 w-full rounded-xl bg-night-950 px-3.5 text-sm text-zinc-100 ring-1 ring-white/12 transition outline-none placeholder:text-zinc-600 focus:ring-2 focus:ring-lilac-400'

export const LABEL_CLASS = 'mb-1.5 block text-xs font-semibold text-zinc-300'

interface AuthShellProps {
  title: string
  subtitle: string
  children: ReactNode
  footer?: ReactNode
}

/** Moldura das telas de login/cadastro, com um painel explicando o que dá para fazer logado. */
export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="mx-auto grid max-w-5xl gap-8 py-4 lg:grid-cols-[1fr_0.9fr] lg:py-10">
      <div className="rounded-3xl border border-white/10 bg-night-900/80 p-6 shadow-card sm:p-8">
        <h1 className="font-display text-2xl font-bold text-zinc-100 sm:text-3xl">{title}</h1>
        <p className="mt-1 text-sm text-zinc-400">{subtitle}</p>
        <div className="mt-6">{children}</div>
        {footer ? <div className="mt-6 text-center text-sm text-zinc-400">{footer}</div> : null}
      </div>

      <aside
        className={cn(
          'hidden flex-col justify-between rounded-3xl border border-white/8 p-8 lg:flex',
          'bg-gradient-to-br from-lilac-600/25 via-night-900 to-sakura-600/20',
        )}
      >
        <div>
          <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-lilac-500 to-sakura-500 shadow-glow">
            <Star className="size-6 fill-white text-white" aria-hidden="true" />
          </span>
          <h2 className="mt-5 font-display text-2xl font-bold text-zinc-100">
            Meu Diário de Animes
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-300">
            Sem login você vê tudo. Com login você dá sua nota de 0 a 10, muda quando quiser e
            pede o próximo vídeo.
          </p>
        </div>

        <ul className="space-y-3 text-sm text-zinc-300">
          <li className="flex items-center gap-3">
            <Star className="size-4 text-gold-400" aria-hidden="true" />
            Dê sua nota de 0 a 10
          </li>
          <li className="flex items-center gap-3">
            <Users className="size-4 text-aqua-400" aria-hidden="true" />
            Veja a média da galera
          </li>
          <li className="flex items-center gap-3">
            <Clapperboard className="size-4 text-sakura-400" aria-hidden="true" />
            Peça o próximo vídeo
          </li>
        </ul>
      </aside>
    </div>
  )
}

export function GoogleMark() {
  return (
    <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12S6.6 21.8 12 21.8c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12Z"
      />
      <path
        fill="#34A853"
        d="M3.6 7.4l3.2 2.3C7.7 7.8 9.7 6.2 12 6.2c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2 8.4 2.2 5.3 4.3 3.6 7.4Z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.8c2.6 0 4.8-.9 6.4-2.4l-3-2.4c-.8.6-1.9 1-3.4 1-3.8 0-5.2-2.5-5.5-3.8l-3.2 2.5c1.7 3.1 4.9 5.1 8.7 5.1Z"
      />
      <path
        fill="#4285F4"
        d="M21.6 14.5c0-.5-.1-.9-.1-1.3H12v3.9h5.5c-.3 1.3-1.1 2.4-2.1 3.1l3 2.4c1.8-1.6 3.2-4.1 3.2-8.1Z"
      />
    </svg>
  )
}
