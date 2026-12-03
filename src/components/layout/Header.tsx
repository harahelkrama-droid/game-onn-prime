import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Eye, Home, List, LogIn, LogOut, Shield, Star, Trophy } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { cn } from '../../lib/cn'
import { LivePixTriggerButton } from '../support/LivePixSupportModal'
import { Button } from '../ui/Button'

export const NAV_ITEMS = [
  { to: '/', label: 'Início', icon: Home, end: true },
  { to: '/animes', label: 'Minha lista', icon: List, end: false },
  { to: '/ranking', label: 'Ranking', icon: Trophy, end: false },
  { to: '/ja-vi', label: 'Já vi', icon: Eye, end: false },
] as const

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] ?? '')
      .join('')
      .toUpperCase() || '?'
  )
}

function UserMenu() {
  const { user, isAdmin, signOut } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  if (!user) return null

  const handleSignOut = async () => {
    setOpen(false)
    try {
      await signOut()
      toast('Você saiu da sua conta.', 'info')
      navigate('/')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não foi possível sair.', 'error')
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-full bg-white/5 py-1 pr-3 pl-1 ring-1 ring-white/12 transition hover:bg-white/10"
      >
        {user.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt=""
            className="size-7 rounded-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="grid size-7 place-items-center rounded-full bg-gradient-to-br from-lilac-500 to-sakura-500 text-[11px] font-bold text-white">
            {initials(user.name)}
          </span>
        )}
        <span className="max-w-28 truncate text-xs font-semibold text-zinc-200">{user.name}</span>
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-56 animate-rise rounded-2xl border border-white/12 bg-night-850 p-1.5 shadow-card"
        >
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold text-zinc-100">{user.name}</p>
            <p className="truncate text-xs text-zinc-500">{user.email}</p>
          </div>

          <Link
            to="/ja-vi"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-zinc-300 transition hover:bg-white/8 hover:text-white"
          >
            <Eye className="size-4 text-lilac-400" aria-hidden="true" />
            Animes que já vi
          </Link>

          {isAdmin ? (
            <Link
              to="/admin"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-zinc-300 transition hover:bg-white/8 hover:text-white"
            >
              <Shield className="size-4 text-gold-400" aria-hidden="true" />
              Painel do admin
            </Link>
          ) : null}

          <button
            type="button"
            role="menuitem"
            onClick={() => void handleSignOut()}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-zinc-300 transition hover:bg-white/8 hover:text-white"
          >
            <LogOut className="size-4" aria-hidden="true" />
            Sair
          </button>
        </div>
      ) : null}
    </div>
  )
}

export function Header() {
  const { user, isAdmin } = useAuth()

  return (
    <header className="sticky top-0 z-40 border-b border-white/8 glass">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-lilac-500 to-sakura-500 shadow-glow">
            <Star className="size-5 fill-white text-white" aria-hidden="true" />
          </span>
          <span className="font-display text-base font-bold tracking-tight text-zinc-100 sm:text-lg">
            Meu Diário <span className="text-gradient">de Animes</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'rounded-xl px-3.5 py-2 text-sm font-semibold transition',
                  isActive ? 'bg-white/10 text-white' : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
          {isAdmin ? (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                cn(
                  'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition',
                  isActive
                    ? 'bg-gold-400/15 text-gold-300'
                    : 'text-gold-300/80 hover:bg-gold-400/10 hover:text-gold-300',
                )
              }
            >
              <Shield className="size-4" aria-hidden="true" />
              Admin
            </NavLink>
          ) : null}
        </nav>

        <div className="flex items-center gap-2">
          <LivePixTriggerButton variant="header" />
          {user ? (
            <UserMenu />
          ) : (
            <Link to="/entrar">
              <Button size="sm" leftIcon={<LogIn className="size-4" aria-hidden="true" />}>
                Entrar
              </Button>
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}
