import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { KeyRound, Lock, Mail, ShieldCheck, Smartphone } from 'lucide-react'
import { AuthShell, GoogleMark, INPUT_CLASS, LABEL_CLASS } from '../components/auth/AuthShell'
import { Button } from '../components/ui/Button'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import {
  DESIGNATED_ADMIN_EMAIL,
  isDesignatedAdminEmail,
  normalizeEmailInput,
  type OtpChannel,
} from '../data'
import { cn } from '../lib/cn'

/** Garante que o redirecionamento pós-login seja uma rota interna do site. */
export function safeNext(value: string | null): string {
  if (!value) return '/'
  if (!value.startsWith('/') || value.startsWith('//')) return '/'
  if (value.startsWith('/entrar') || value.startsWith('/cadastro')) return '/'
  return value
}

type AuthMode = 'otp' | 'password'
type OtpStep = 'request' | 'verify' | 'create-password'

export default function LoginPage() {
  const {
    user,
    isDemo,
    signIn,
    signInWithGoogle,
    sendOtpCode,
    verifyOtpCode,
    updatePassword,
  } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const next = safeNext(searchParams.get('next'))

  const [mode, setMode] = useState<AuthMode>('otp')
  const [channel, setChannel] = useState<OtpChannel>('email')
  const [otpStep, setOtpStep] = useState<OtpStep>('request')
  // trava o redirecionamento enquanto o código de 6 dígitos está sendo verificado / senha criada
  const suppressAutoRedirectRef = useRef(false)

  // campos OTP
  const [otpEmail, setOtpEmail] = useState('')
  const [otpPhone, setOtpPhone] = useState('')
  const [bindAdminEmail, setBindAdminEmail] = useState(DESIGNATED_ADMIN_EMAIL)
  const [wantAdminPhoneBind, setWantAdminPhoneBind] = useState(false)
  const [sentTarget, setSentTarget] = useState('')
  const [demoCode, setDemoCode] = useState<string | null>(null)
  const [otpCode, setOtpCode] = useState('')

  // criação de senha pós-OTP
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [emailForPassword, setEmailForPassword] = useState('')

  // campos login tradicional com senha
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)

  // Só redireciona automaticamente se NÃO estivermos no meio da verificação do código / criação da nova senha!
  useEffect(() => {
    if (user && !suppressAutoRedirectRef.current && otpStep !== 'create-password') {
      navigate(next, { replace: true })
    }
  }, [user, otpStep, next, navigate])

  const isAdminTyped =
    channel === 'email' ? isDesignatedAdminEmail(otpEmail) : wantAdminPhoneBind

  const handleSendOtp = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const target = channel === 'email' ? otpEmail : otpPhone
      const emailToBind =
        channel === 'phone' && wantAdminPhoneBind ? bindAdminEmail : undefined
      const result = await sendOtpCode(channel, target, { emailToBind })
      setSentTarget(result.target)
      setDemoCode(result.demoCode ?? null)
      setOtpCode('')
      setOtpStep('verify')
      toast(
        channel === 'email'
          ? `Código de 6 dígitos enviado para ${result.target}!`
          : `Código SMS de 6 dígitos enviado para ${result.target}!`,
        'success',
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível enviar o código.')
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOtp = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    suppressAutoRedirectRef.current = true
    try {
      const emailToBind =
        channel === 'phone' && wantAdminPhoneBind ? bindAdminEmail : undefined
      await verifyOtpCode(channel, sentTarget, otpCode, { emailToBind })

      const initialEmail =
        channel === 'email'
          ? normalizeEmailInput(sentTarget)
          : emailToBind
            ? normalizeEmailInput(emailToBind)
            : ''
      setEmailForPassword(initialEmail)
      setOtpStep('create-password')
      toast('Código confirmado! Agora crie sua senha de acesso.', 'success')
    } catch (e) {
      suppressAutoRedirectRef.current = false
      setError(e instanceof Error ? e.message : 'Código inválido.')
    } finally {
      setLoading(false)
    }
  }

  const handleCreatePasswordAfterOtp = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (newPassword.length < 6) {
      setError('A senha precisa ter pelo menos 6 caracteres.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('As duas senhas precisam ser iguais.')
      return
    }

    const needEmail = channel === 'phone' && !user?.email
    if (needEmail && !emailForPassword.trim().includes('@')) {
      setError('Informe seu e-mail para poder entrar com e-mail e senha depois.')
      return
    }

    setLoading(true)
    try {
      await updatePassword(newPassword, {
        email: emailForPassword.trim() ? emailForPassword : undefined,
      })
      toast('Senha criada com sucesso! Acesso liberado.', 'success')
      suppressAutoRedirectRef.current = false
      setOtpStep('request')
      navigate(next, { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar a nova senha.')
    } finally {
      setLoading(false)
    }
  }

  const handlePasswordSignIn = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await signIn(email, password)
      toast('Bem-vindo de volta!', 'success')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível entrar.')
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

  // Etapa 3 do fluxo OTP: criar senha nova depois de digitar o código de 6 dígitos
  if (otpStep === 'create-password') {
    const adminDetected =
      isDesignatedAdminEmail(emailForPassword) || isDesignatedAdminEmail(user?.email)

    return (
      <AuthShell
        title="Crie sua senha nova"
        subtitle="Código verificado! Defina uma senha agora para poder entrar direto com e-mail e senha quando quiser."
      >
        {adminDetected ? (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-gold-400/35 bg-gold-400/10 px-3.5 py-3 text-xs text-gold-200">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold-300" aria-hidden="true" />
            <span>
              <strong>Perfil de Administrador liberado!</strong> Conta reconhecida para{' '}
              <span className="underline">{DESIGNATED_ADMIN_EMAIL}</span>.
            </span>
          </div>
        ) : null}

        <form onSubmit={(event) => void handleCreatePasswordAfterOtp(event)} className="space-y-4">
          {channel === 'phone' ? (
            <div>
              <label htmlFor="otp-bind-email" className={LABEL_CLASS}>
                Seu e-mail (para entrar com e-mail/senha depois)
              </label>
              <input
                id="otp-bind-email"
                type="email"
                value={emailForPassword}
                onChange={(event) => setEmailForPassword(event.target.value)}
                required
                placeholder="harahellima@gmail.com"
                className={INPUT_CLASS}
              />
            </div>
          ) : (
            <div className="rounded-xl bg-white/[0.04] px-3.5 py-2.5 text-xs text-zinc-300 ring-1 ring-white/8">
              E-mail verificado: <strong className="text-white">{emailForPassword}</strong>
            </div>
          )}

          <div>
            <label htmlFor="otp-new-password" className={LABEL_CLASS}>
              Nova senha (mínimo 6 caracteres)
            </label>
            <input
              id="otp-new-password"
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
              required
              minLength={6}
              placeholder="Crie sua senha"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="otp-confirm-password" className={LABEL_CLASS}>
              Confirme a nova senha
            </label>
            <input
              id="otp-confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              required
              minLength={6}
              placeholder="Repita a senha"
              className={INPUT_CLASS}
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
            >
              {error}
            </p>
          ) : null}

          <Button type="submit" size="lg" fullWidth loading={loading}>
            Salvar senha e acessar
          </Button>
        </form>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Entrar"
      subtitle="Escolha entrar recebendo um código de 6 dígitos (e-mail ou telefone) ou usando e-mail e senha."
      footer={
        <>
          Ainda não tem conta?{' '}
          <Link
            to={`/cadastro${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`}
            className="font-semibold text-lilac-300 hover:text-lilac-200"
          >
            Criar conta com senha
          </Link>
        </>
      }
    >
      {/* Seletor do modo: Código de 6 dígitos (sem senha) vs E-mail/Senha */}
      <div
        role="tablist"
        aria-label="Como deseja entrar"
        className="mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-white/[0.04] p-1 ring-1 ring-white/10"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'otp'}
          onClick={() => {
            setMode('otp')
            setError(null)
          }}
          className={cn(
            'inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition',
            mode === 'otp' ? 'bg-white/14 text-white shadow' : 'text-zinc-400 hover:text-zinc-200',
          )}
        >
          <KeyRound className="size-3.5" aria-hidden="true" />
          Código de 6 dígitos
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'password'}
          onClick={() => {
            setMode('password')
            setError(null)
          }}
          className={cn(
            'inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition',
            mode === 'password'
              ? 'bg-white/14 text-white shadow'
              : 'text-zinc-400 hover:text-zinc-200',
          )}
        >
          <Lock className="size-3.5" aria-hidden="true" />
          E-mail e senha
        </button>
      </div>

      {mode === 'otp' ? (
        otpStep === 'request' ? (
          <form onSubmit={(event) => void handleSendOtp(event)} className="space-y-4">
            <div>
              <span className={LABEL_CLASS}>Por onde quer receber o código de 6 dígitos?</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={channel === 'email'}
                  onClick={() => {
                    setChannel('email')
                    setError(null)
                  }}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ring-1 transition',
                    channel === 'email'
                      ? 'bg-lilac-500/20 text-lilac-200 ring-lilac-400/50'
                      : 'bg-white/[0.03] text-zinc-400 ring-white/10 hover:text-zinc-200',
                  )}
                >
                  <Mail className="size-4" aria-hidden="true" />
                  E-mail
                </button>
                <button
                  type="button"
                  aria-pressed={channel === 'phone'}
                  onClick={() => {
                    setChannel('phone')
                    setError(null)
                  }}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ring-1 transition',
                    channel === 'phone'
                      ? 'bg-lilac-500/20 text-lilac-200 ring-lilac-400/50'
                      : 'bg-white/[0.03] text-zinc-400 ring-white/10 hover:text-zinc-200',
                  )}
                >
                  <Smartphone className="size-4" aria-hidden="true" />
                  Telefone (SMS)
                </button>
              </div>
            </div>

            {channel === 'email' ? (
              <div>
                <label htmlFor="otp-email" className={LABEL_CLASS}>
                  Seu e-mail (sem precisar de senha)
                </label>
                <input
                  id="otp-email"
                  type="text"
                  inputMode="email"
                  value={otpEmail}
                  onChange={(event) => setOtpEmail(event.target.value)}
                  autoComplete="email"
                  required
                  placeholder="Ex.: harahellima@gmail.com"
                  className={INPUT_CLASS}
                />
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label htmlFor="otp-phone" className={LABEL_CLASS}>
                    Seu telefone com DDD
                  </label>
                  <input
                    id="otp-phone"
                    type="tel"
                    inputMode="tel"
                    value={otpPhone}
                    onChange={(event) => setOtpPhone(event.target.value)}
                    autoComplete="tel"
                    required
                    placeholder="(41) 99999-9999"
                    className={INPUT_CLASS}
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={wantAdminPhoneBind}
                    onChange={(event) => setWantAdminPhoneBind(event.target.checked)}
                    className="rounded border-white/20 bg-night-950 text-lilac-500"
                  />
                  Vincular ao e-mail do administrador ({DESIGNATED_ADMIN_EMAIL})
                </label>

                {wantAdminPhoneBind ? (
                  <div>
                    <label htmlFor="admin-bind-email" className={LABEL_CLASS}>
                      E-mail da conta
                    </label>
                    <input
                      id="admin-bind-email"
                      type="text"
                      value={bindAdminEmail}
                      onChange={(event) => setBindAdminEmail(event.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                ) : null}
              </div>
            )}

            {isAdminTyped ? (
              <div className="flex items-start gap-2 rounded-xl border border-gold-400/30 bg-gold-400/10 px-3.5 py-2.5 text-xs text-gold-200">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold-300" aria-hidden="true" />
                <span>
                  E-mail do dono reconhecido! Enviaremos o código de 6 dígitos sem pedir senha e,
                  em seguida, você cria sua senha e recebe acesso ao painel de Admin.
                </span>
              </div>
            ) : (
              <p className="text-xs text-zinc-500">
                Você receberá um código de 6 dígitos e, depois de confirmar, poderá definir uma
                senha para também entrar com e-mail e senha.
              </p>
            )}

            {error ? (
              <p
                role="alert"
                className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
              >
                {error}
              </p>
            ) : null}

            <Button type="submit" size="lg" fullWidth loading={loading}>
              Enviar código de 6 dígitos
            </Button>
          </form>
        ) : (
          <form onSubmit={(event) => void handleVerifyOtp(event)} className="space-y-4">
            <div className="rounded-xl bg-white/[0.04] p-3.5 text-xs text-zinc-300 ring-1 ring-white/10">
              Enviamos um código de 6 dígitos para{' '}
              <strong className="text-white">{sentTarget}</strong> por{' '}
              {channel === 'email' ? 'e-mail' : 'SMS'}.
            </div>

            {isDemo && demoCode ? (
              <div
                data-testid="demo-otp-banner"
                className="rounded-xl border border-gold-400/35 bg-gold-400/12 px-3.5 py-3 text-xs text-gold-200"
              >
                Modo demonstração — seu código de 6 dígitos é:{' '}
                <strong className="font-mono text-base tracking-widest text-gold-100">
                  {demoCode}
                </strong>
              </div>
            ) : null}

            <div>
              <label htmlFor="otp-code-input" className={LABEL_CLASS}>
                Código de 6 dígitos
              </label>
              <input
                id="otp-code-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={otpCode}
                onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                autoComplete="one-time-code"
                required
                placeholder="000000"
                className={cn(
                  INPUT_CLASS,
                  'text-center font-mono text-xl tracking-[0.4em] font-bold',
                )}
              />
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
              >
                {error}
              </p>
            ) : null}

            <Button
              type="submit"
              size="lg"
              fullWidth
              loading={loading}
              disabled={otpCode.length !== 6}
            >
              Verificar código
            </Button>

            <div className="flex items-center justify-between text-xs text-zinc-400">
              <button
                type="button"
                onClick={() => {
                  setOtpStep('request')
                  setError(null)
                }}
                className="font-semibold text-lilac-300 hover:text-lilac-200"
              >
                Trocar e-mail / telefone
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={(event) => void handleSendOtp(event)}
                className="hover:text-zinc-200"
              >
                Reenviar código
              </button>
            </div>
          </form>
        )
      ) : (
        <form onSubmit={(event) => void handlePasswordSignIn(event)} className="space-y-4">
          <div>
            <label htmlFor="login-email" className={LABEL_CLASS}>
              E-mail
            </label>
            <input
              id="login-email"
              type="text"
              inputMode="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
              placeholder="voce@exemplo.com"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className={LABEL_CLASS}>
                Senha
              </label>
              <Link
                to="/redefinir-senha"
                className="mb-1.5 text-xs font-semibold text-zinc-400 hover:text-zinc-200"
              >
                Esqueci minha senha
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
              placeholder="Sua senha"
              className={INPUT_CLASS}
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
            >
              {error}
            </p>
          ) : null}

          <Button type="submit" size="lg" fullWidth loading={loading}>
            Entrar com senha
          </Button>
        </form>
      )}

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
