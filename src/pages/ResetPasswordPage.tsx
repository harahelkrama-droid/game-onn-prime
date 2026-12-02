import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthShell, INPUT_CLASS, LABEL_CLASS } from '../components/auth/AuthShell'
import { Button } from '../components/ui/Button'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

export default function ResetPasswordPage() {
  const { user, loading: authLoading, resetPassword, updatePassword } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const handleRequest = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await resetPassword(email)
      setSent(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível enviar o e-mail.')
    } finally {
      setLoading(false)
    }
  }

  const handleUpdate = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (password.length < 6) {
      setError('A senha precisa ter pelo menos 6 caracteres.')
      return
    }
    if (password !== confirm) {
      setError('As duas senhas precisam ser iguais.')
      return
    }

    setLoading(true)
    try {
      await updatePassword(password)
      toast('Senha atualizada! Você já está logado.', 'success')
      navigate('/', { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível atualizar a senha.')
    } finally {
      setLoading(false)
    }
  }

  // chegou pelo link do e-mail: o Supabase já abriu a sessão e mostra o formulário de nova senha
  if (!authLoading && user) {
    return (
      <AuthShell title="Criar nova senha" subtitle="Escolha uma senha nova para a sua conta.">
        <form onSubmit={(event) => void handleUpdate(event)} className="space-y-4">
          <div>
            <label htmlFor="new-password" className={LABEL_CLASS}>
              Nova senha
            </label>
            <input
              id="new-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              required
              minLength={6}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="confirm-password" className={LABEL_CLASS}>
              Repita a nova senha
            </label>
            <input
              id="confirm-password"
              type="password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              autoComplete="new-password"
              required
              minLength={6}
              className={INPUT_CLASS}
            />
          </div>

          {error ? (
            <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">
              {error}
            </p>
          ) : null}

          <Button type="submit" size="lg" fullWidth loading={loading}>
            Salvar nova senha
          </Button>
        </form>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Recuperar senha"
      subtitle="Digite seu e-mail e enviaremos um link para criar uma nova senha."
      footer={
        <Link to="/entrar" className="font-semibold text-lilac-300 hover:text-lilac-200">
          Voltar para o login
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4">
          <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-sm leading-relaxed text-emerald-200">
            Se <strong className="text-white">{email}</strong> estiver cadastrado, você vai receber
            um e-mail com o link para redefinir a senha. Confira também a caixa de spam.
          </p>
          <Button variant="secondary" onClick={() => setSent(false)}>
            Enviar de novo
          </Button>
        </div>
      ) : (
        <form onSubmit={(event) => void handleRequest(event)} className="space-y-4">
          <div>
            <label htmlFor="reset-email" className={LABEL_CLASS}>
              E-mail da conta
            </label>
            <input
              id="reset-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
              placeholder="voce@exemplo.com"
              className={INPUT_CLASS}
            />
          </div>

          {error ? (
            <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">
              {error}
            </p>
          ) : null}

          <Button type="submit" size="lg" fullWidth loading={loading}>
            Enviar link de recuperação
          </Button>
        </form>
      )}
    </AuthShell>
  )
}
