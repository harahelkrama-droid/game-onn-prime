import { NavLink, useNavigate } from 'react-router-dom'
import { LogIn, LogOut, Shield } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { cn } from '../../lib/cn'
import { NAV_ITEMS } from './Header'

const ITEM_CLASS =
  'flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-semibold transition'

/** Barra de navegação fixa embaixo da tela no celular. */
export function MobileNav() {
  const { user, isAdmin, signOut } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const handleSignOut = async () => {
    try {
      await signOut()
      toast('Você saiu da sua conta.', 'info')
      navigate('/')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não foi possível sair.', 'error')
    }
  }

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/8 glass md:hidden"
    >
      <div className="mx-auto flex max-w-md items-stretch px-2 pb-[env(safe-area-inset-bottom)]">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(ITEM_CLASS, isActive ? 'text-lilac-300' : 'text-zinc-500 hover:text-zinc-300')
              }
            >
              <Icon className="size-5" aria-hidden="true" />
              {item.label}
            </NavLink>
          )
        })}

        {isAdmin ? (
          <NavLink
            to="/admin"
            className={({ isActive }) =>
              cn(ITEM_CLASS, isActive ? 'text-gold-300' : 'text-gold-300/70 hover:text-gold-300')
            }
          >
            <Shield className="size-5" aria-hidden="true" />
            Admin
          </NavLink>
        ) : user ? (
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className={cn(ITEM_CLASS, 'text-zinc-500 hover:text-zinc-300')}
          >
            <LogOut className="size-5" aria-hidden="true" />
            Sair
          </button>
        ) : (
          <NavLink
            to="/entrar"
            className={({ isActive }) =>
              cn(ITEM_CLASS, isActive ? 'text-lilac-300' : 'text-zinc-500 hover:text-zinc-300')
            }
          >
            <LogIn className="size-5" aria-hidden="true" />
            Entrar
          </NavLink>
        )}
      </div>
    </nav>
  )
}
