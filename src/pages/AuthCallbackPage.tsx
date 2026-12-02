import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthShell } from '../components/auth/AuthShell'
import { Button } from '../components/ui/Button'
import { PageSpinner } from '../components/ui/Feedback'
import { useAuth } from '../context/AuthContext'

/**
 * Para onde o Supabase devolve o usuário depois do login com Google.
 * O cliente do Supabase troca o código pela sessão sozinho; aqui só esperamos
 * a sessão aparecer e voltamos para o início.
 */
export default function AuthCallbackPage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [error] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    return params.get('error_description') ?? params.get('error')
  })

  useEffect(() => {
    if (!loading && user) navigate('/', { replace: true })
  }, [loading, user, navigate])

  if (error) {
    return (
      <AuthShell title="Não foi possível entrar" subtitle="O login com Google não foi concluído.">
        <p className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </p>
        <Link to="/entrar" className="mt-4 inline-block">
          <Button variant="secondary">Tentar de novo</Button>
        </Link>
      </AuthShell>
    )
  }

  if (!loading && !user) {
    return (
      <AuthShell title="Não foi possível entrar" subtitle="A sessão não foi criada.">
        <p className="text-sm text-zinc-400">
          O link pode ter expirado ou já ter sido usado. Tente entrar novamente.
        </p>
        <Link to="/entrar" className="mt-4 inline-block">
          <Button variant="secondary">Ir para o login</Button>
        </Link>
      </AuthShell>
    )
  }

  return <PageSpinner label="Concluindo login…" />
}
