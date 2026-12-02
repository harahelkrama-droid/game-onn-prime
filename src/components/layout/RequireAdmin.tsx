import { useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { useAnimes } from '../../context/AnimesContext'
import { useAuth } from '../../context/AuthContext'
import { Button } from '../ui/Button'
import { EmptyState, PageSpinner } from '../ui/Feedback'

interface RequireAdminProps {
  children: ReactNode
}

/** Protege o painel do admin: precisa estar logado e ser administrador. */
export function RequireAdmin({ children }: RequireAdminProps) {
  const { user, isAdmin, loading } = useAuth()
  const { client } = useAnimes()
  const location = useLocation()
  const [adminExists, setAdminExists] = useState<boolean | null>(null)

  useEffect(() => {
    if (!user || isAdmin) return
    let active = true
    client
      .hasAnyAdmin()
      .then((value) => {
        if (active) setAdminExists(value)
      })
      .catch(() => {
        if (active) setAdminExists(null)
      })
    return () => {
      active = false
    }
  }, [user, isAdmin, client])

  if (loading) return <PageSpinner label="Verificando sua conta…" />

  if (!user) {
    return <Navigate to={`/entrar?next=${encodeURIComponent(location.pathname)}`} replace />
  }

  if (!isAdmin) {
    return (
      <EmptyState
        icon={<ShieldAlert className="size-10" aria-hidden="true" />}
        title="Acesso restrito ao administrador"
        description={
          adminExists === false
            ? 'Ainda não existe nenhum administrador no banco. Crie a sua conta, rode o comando abaixo no SQL Editor do Supabase e recarregue a página.'
            : 'Sua conta não tem permissão de administrador. Peça para o dono do diário liberar seu acesso.'
        }
        action={
          adminExists === false ? (
            <div className="max-w-full space-y-3">
              <pre className="overflow-x-auto rounded-lg bg-night-950 px-3 py-2 text-left text-xs text-lilac-300 ring-1 ring-white/8">
                <code>{`update public.profiles set is_admin = true where email = '${user.email}';`}</code>
              </pre>
              <Link to="/">
                <Button variant="secondary">Voltar ao início</Button>
              </Link>
            </div>
          ) : (
            <Link to="/">
              <Button variant="secondary">Voltar ao início</Button>
            </Link>
          )
        }
      />
    )
  }

  return <>{children}</>
}
