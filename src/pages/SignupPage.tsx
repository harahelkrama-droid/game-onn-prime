import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import { AuthShell, GoogleMark, INPUT_CLASS, LABEL_CLASS } from '../components/auth/AuthShell'
import { Button } from '../components/ui/Button'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { safeNext } from './LoginPage'

export default function SignupPage() {
  const { user, isDemo, signUp, signInWithGoogle } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const next = safeNext(searchParams.get('next'))

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false)

  useEffect(() => {
    if (user) navigate(next, { replace: true })
  }, [user, next, navigate])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (password.length < 6) {
      setError('A senha precisa ter pelo menos 6 caracteres.')
      return
    }

    setLoading(true)
    try {
      const result = await signUp(email, password, name)
      if (result.needsEmailConfirmation) {
        setAwaitingConfirmation(true)
      } else {
        toast('Conta criada! Você já está logado.', 'success')
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível criar a conta.')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogle = async () => {
    setError(null)
    setGoogleLoading(true)
    try {
      await signInWithGoogle()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível entrar com o Google.')
      setGoogleLoading(false)
    }
  }

  if (awaitingConfirmation) {
    return (
      <AuthShell
        title="Confirme seu e-mail"
        subtitle="Falta só um passo para ativar a sua conta."
      >
        <div className="space-y-4 text-sm text-zinc-300">
          <div className="flex items-start gap-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4">
            <MailCheck className="mt-0.5 size-5 shrink-0 text-emerald-300" aria-hidden="true" />
            <p className="leading-relaxed">
              Enviamos um link de confirmação para <strong className="text-white">{email}</strong>.
              Clique nele para ativar a conta e depois volte aqui para entrar.
            </p>
          </div>
          <Link to="/entrar" className="inline-block">
            <Button variant="secondary">Ir para o login</Button>
          </Link>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Criar conta"
      subtitle="Leva menos de um minuto. Com a conta você vota e pede vídeos."
      footer={
        <>
          Já tem conta?{' '}
          <Link
            to={`/entrar${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`}
            className="font-semibold text-lilac-300 hover:text-lilac-200"
          >
            Entrar
          </Link>
        </>
      }
    >
      {isDemo ? (
        <p className="mb-4 rounded-xl border border-gold-400/25 bg-gold-400/8 px-3.5 py-2.5 text-xs leading-relaxed text-gold-200">
          Modo demonstração: a conta fica só neste navegador e a primeira conta criada é a do
          administrador.
        </p>
      ) : null}

      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        <div>
          <label htmlFor="signup-name" className={LABEL_CLASS}>
            Como a galera te chama?
          </label>
          <input
            id="signup-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            placeholder="Seu nome ou apelido"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="signup-email" className={LABEL_CLASS}>
            E-mail
          </label>
          <input
            id="signup-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
            placeholder="voce@exemplo.com"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="signup-password" className={LABEL_CLASS}>
            Senha (mínimo de 6 caracteres)
          </label>
          <input
            id="signup-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            required
            minLength={6}
            placeholder="Crie uma senha"
            className={INPUT_CLASS}
          />
        </div>

        {error ? (
          <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">
            {error}
          </p>
        ) : null}

        <Button type="submit" size="lg" fullWidth loading={loading}>
          Criar conta
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-zinc-600">
        <span className="h-px flex-1 bg-white/8" />
        ou
        <span className="h-px flex-1 bg-white/8" />
      </div>

      <Button
        variant="secondary"
        size="lg"
        fullWidth
        loading={googleLoading}
        onClick={() => void handleGoogle()}
        leftIcon={<GoogleMark />}
      >
        Entrar com Google
      </Button>
    </AuthShell>
  )
}
