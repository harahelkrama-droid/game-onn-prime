import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Calendar, CheckCircle2, Mail, ShieldCheck, Smartphone, UserRound } from 'lucide-react'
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
import { calculateAgeFromBirthDate, validatePermanentEmail } from '../lib/emailValidation'
import { safeNext } from './LoginPage'

type SignupStep = 'email' | 'choose-method' | 'verify-code' | 'profile-details'

export default function SignupPage() {
  const {
    user,
    isDemo,
    signInWithGoogle,
    sendOtpCode,
    verifyOtpCode,
    completeRegistrationProfile,
  } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const next = safeNext(searchParams.get('next'))

  const [step, setStep] = useState<SignupStep>('email')
  const inOnboardingFlowRef = useRef(false)

  // Etapa 1: apenas o e-mail (sem e-mail temporário)
  const [email, setEmail] = useState('')

  // Etapa 2: escolha de método de confirmação (E-mail ou SMS)
  const [channel, setChannel] = useState<OtpChannel>('email')
  const [phone, setPhone] = useState('')
  const [sentTarget, setSentTarget] = useState('')
  const [demoCode, setDemoCode] = useState<string | null>(null)

  // Etapa 3: código de 6 dígitos
  const [otpCode, setOtpCode] = useState('')

  // Etapa 4: nome, data de nascimento, idade e senha de acesso
  const [name, setName] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [age, setAge] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)

  // Só redireciona automaticamente se já estiver logado antes de iniciar o fluxo de cadastro
  useEffect(() => {
    if (user && !inOnboardingFlowRef.current && step === 'email') {
      navigate(next, { replace: true })
    }
  }, [user, step, next, navigate])

  const normalizedEmail = normalizeEmailInput(email)
  const isAdminEmail = isDesignatedAdminEmail(normalizedEmail)

  // Atualiza automaticamente a idade quando a pessoa escolhe a data de nascimento
  const handleBirthDateChange = (nextBirthDate: string) => {
    setBirthDate(nextBirthDate)
    const computed = calculateAgeFromBirthDate(nextBirthDate)
    if (computed !== null) {
      setAge(String(computed))
    }
  }

  // Etapa 1 → valida o e-mail (bloqueando temporários) e avança para escolher o método
  const handleEmailStep = (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    const validationError = validatePermanentEmail(normalizedEmail)
    if (validationError) {
      setError(validationError)
      return
    }

    inOnboardingFlowRef.current = true
    setEmail(normalizedEmail)
    setStep('choose-method')
  }

  // Etapa 2 → envia código real por E-mail ou SMS (vinculando ao e-mail informado na etapa 1)
  const handleSendConfirmation = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    const target = channel === 'email' ? normalizedEmail : phone
    if (channel === 'phone' && phone.replace(/\D/g, '').length < 10) {
      setError('Digite seu telefone celular com DDD (ex.: 41 99999-9999).')
      return
    }

    setLoading(true)
    try {
      const result = await sendOtpCode(channel, target, {
        emailToBind: normalizedEmail,
      })
      setSentTarget(result.target)
      setDemoCode(result.demoCode ?? null)
      setOtpCode('')
      setStep('verify-code')
      toast(
        channel === 'email'
          ? `Código de confirmação enviado para ${result.target}!`
          : `SMS com código de 6 dígitos enviado para ${result.target}!`,
        'success',
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível enviar o código de confirmação.')
    } finally {
      setLoading(false)
    }
  }

  // Etapa 3 → valida o código de 6 dígitos e avança para Nome, Data de Nascimento e Idade
  const handleVerifyCode = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await verifyOtpCode(channel, sentTarget, otpCode, {
        emailToBind: normalizedEmail,
      })
      setStep('profile-details')
      toast('Conta confirmada! Agora complete seus dados.', 'success')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Código inválido ou expirado.')
    } finally {
      setLoading(false)
    }
  }

  // Etapa 4 → salva Nome, Data de Nascimento, Idade (e senha para futuros logins)
  const handleCompleteProfile = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    const cleanName = name.trim()
    if (cleanName.length < 2) {
      setError('Digite seu nome ou como quer ser chamado (pelo menos 2 letras).')
      return
    }

    const computedAge = calculateAgeFromBirthDate(birthDate)
    if (computedAge === null) {
      setError('Informe uma data de nascimento válida.')
      return
    }

    const parsedAge = Number(age)
    if (!Number.isInteger(parsedAge) || parsedAge < 1 || parsedAge > 120) {
      setError('Informe sua idade corretamente.')
      return
    }

    if (Math.abs(parsedAge - computedAge) > 1) {
      setError(
        `A idade informada (${parsedAge}) não confere com a data de nascimento (${computedAge} anos).`,
      )
      return
    }

    if (password.length < 6) {
      setError('Crie uma senha com pelo menos 6 caracteres para entrar nas próximas vezes.')
      return
    }

    if (password !== confirmPassword) {
      setError('As duas senhas precisam ser iguais.')
      return
    }

    setLoading(true)
    try {
      await completeRegistrationProfile({
        name: cleanName,
        birthDate,
        age: parsedAge,
        email: normalizedEmail,
        password,
      })
      inOnboardingFlowRef.current = false
      toast('Cadastro concluído! Bem-vindo ao Meu Diário de Animes.', 'success')
      navigate(next, { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível concluir o cadastro.')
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

  const stepNumber =
    step === 'email' ? 1 : step === 'choose-method' ? 2 : step === 'verify-code' ? 3 : 4

  return (
    <AuthShell
      title={
        step === 'email'
          ? 'Criar conta'
          : step === 'choose-method'
            ? 'Confirme sua conta'
            : step === 'verify-code'
              ? 'Digite o código de 6 dígitos'
              : 'Complete seu perfil'
      }
      subtitle={
        step === 'email'
          ? 'Comece informando apenas seu e-mail pessoal (não aceitamos e-mails temporários).'
          : step === 'choose-method'
            ? 'Escolha um dos dois métodos para receber seu código de confirmação.'
            : step === 'verify-code'
              ? `Enviamos o código para ${sentTarget} via ${channel === 'email' ? 'E-mail' : 'SMS'}.`
              : 'Conta confirmada! Agora informe seu nome, data de nascimento, idade e crie sua senha.'
      }
      footer={
        step === 'email' ? (
          <>
            Já tem conta?{' '}
            <Link
              to={`/entrar${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`}
              className="font-semibold text-lilac-300 hover:text-lilac-200"
            >
              Entrar
            </Link>
          </>
        ) : undefined
      }
    >
      {/* Indicador visual das etapas */}
      <div className="mb-5 flex items-center gap-1.5" aria-label={`Etapa ${stepNumber} de 4`}>
        {[1, 2, 3, 4].map((n) => (
          <span
            key={n}
            className={cn(
              'h-1.5 flex-1 rounded-full transition-colors',
              n <= stepNumber ? 'bg-lilac-400' : 'bg-white/10',
            )}
          />
        ))}
      </div>

      {/* ETAPA 1: Somente E-mail */}
      {step === 'email' ? (
        <>
          <form onSubmit={handleEmailStep} className="space-y-4">
            <div>
              <label htmlFor="signup-email" className={LABEL_CLASS}>
                Seu e-mail pessoal
              </label>
              <input
                id="signup-email"
                type="email"
                inputMode="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  if (error) setError(null)
                }}
                autoComplete="email"
                required
                placeholder="voce@gmail.com"
                className={INPUT_CLASS}
              />
              <p className="mt-1.5 text-[11px] text-zinc-500">
                Use um e-mail permanente (Gmail, Outlook, iCloud, Yahoo…). E-mails temporários são
                bloqueados.
              </p>
            </div>

            {isAdminEmail ? (
              <div className="flex items-start gap-2 rounded-xl border border-gold-400/35 bg-gold-400/10 px-3.5 py-2.5 text-xs text-gold-200">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold-300" aria-hidden="true" />
                <span>
                  E-mail do administrador ({DESIGNATED_ADMIN_EMAIL}) reconhecido! Seu perfil terá
                  acesso automático ao painel Admin após confirmar.
                </span>
              </div>
            ) : null}

            {error ? (
              <p
                role="alert"
                className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
              >
                {error}
              </p>
            ) : null}

            <Button type="submit" size="lg" fullWidth>
              Continuar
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
            Continuar com Google
          </Button>
        </>
      ) : null}

      {/* ETAPA 2: Escolher um dos dois métodos para confirmar a conta (E-mail ou SMS) */}
      {step === 'choose-method' ? (
        <form onSubmit={(event) => void handleSendConfirmation(event)} className="space-y-4">
          <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3.5 py-2.5 text-xs text-zinc-300 ring-1 ring-white/10">
            <span>
              E-mail: <strong className="text-white">{normalizedEmail}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setStep('email')
                setError(null)
              }}
              className="inline-flex items-center gap-1 font-semibold text-lilac-300 hover:text-lilac-200"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Trocar
            </button>
          </div>

          <div>
            <span className={LABEL_CLASS}>Como prefere confirmar sua conta?</span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                aria-pressed={channel === 'email'}
                onClick={() => {
                  setChannel('email')
                  setError(null)
                }}
                className={cn(
                  'flex flex-col items-center gap-1.5 rounded-2xl px-3 py-3.5 text-sm font-semibold ring-1 transition focus-visible:outline-none',
                  channel === 'email'
                    ? 'bg-lilac-500/20 text-lilac-100 ring-2 ring-lilac-400'
                    : 'bg-white/[0.03] text-zinc-400 ring-white/10 hover:text-zinc-200',
                )}
              >
                <Mail className="size-5" aria-hidden="true" />
                <span>Código por E-mail</span>
              </button>

              <button
                type="button"
                aria-pressed={channel === 'phone'}
                onClick={() => {
                  setChannel('phone')
                  setError(null)
                }}
                className={cn(
                  'flex flex-col items-center gap-1.5 rounded-2xl px-3 py-3.5 text-sm font-semibold ring-1 transition focus-visible:outline-none',
                  channel === 'phone'
                    ? 'bg-lilac-500/20 text-lilac-100 ring-2 ring-lilac-400'
                    : 'bg-white/[0.03] text-zinc-400 ring-white/10 hover:text-zinc-200',
                )}
              >
                <Smartphone className="size-5" aria-hidden="true" />
                <span>Código por SMS</span>
              </button>
            </div>
          </div>

          {channel === 'phone' ? (
            <div>
              <label htmlFor="signup-phone" className={LABEL_CLASS}>
                Seu celular com DDD para receber o SMS
              </label>
              <input
                id="signup-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                autoComplete="tel"
                required
                placeholder="(41) 99999-9999"
                className={INPUT_CLASS}
              />
              <p className="mt-1.5 text-[11px] text-zinc-500">
                O SMS real de 6 dígitos será enviado e vinculado automaticamente ao seu e-mail{' '}
                <strong className="text-zinc-300">{normalizedEmail}</strong>.
              </p>
            </div>
          ) : (
            <p className="text-xs text-zinc-400">
              Enviaremos um código de 6 dígitos para{' '}
              <strong className="text-zinc-200">{normalizedEmail}</strong>.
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
            {channel === 'email' ? 'Enviar código por E-mail' : 'Enviar código por SMS'}
          </Button>
        </form>
      ) : null}

      {/* ETAPA 3: Digitar o código de 6 dígitos recebido */}
      {step === 'verify-code' ? (
        <form onSubmit={(event) => void handleVerifyCode(event)} className="space-y-4">
          {isDemo && demoCode ? (
            <div
              data-testid="demo-otp-banner"
              className="rounded-xl border border-gold-400/35 bg-gold-400/12 px-3.5 py-3 text-xs text-gold-200"
            >
              Modo demonstração (sem Supabase conectado) — código simulado:{' '}
              <strong className="font-mono text-base tracking-widest text-gold-100">
                {demoCode}
              </strong>
            </div>
          ) : null}

          <div>
            <label htmlFor="signup-otp-code" className={LABEL_CLASS}>
              Código de confirmação (6 dígitos)
            </label>
            <input
              id="signup-otp-code"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              value={otpCode}
              onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              autoComplete="one-time-code"
              required
              placeholder="000000"
              className={cn(INPUT_CLASS, 'text-center font-mono text-xl font-bold tracking-[0.4em]')}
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
            Confirmar conta
          </Button>

          <div className="flex items-center justify-between text-xs text-zinc-400">
            <button
              type="button"
              onClick={() => {
                setStep('choose-method')
                setError(null)
              }}
              className="font-semibold text-lilac-300 hover:text-lilac-200"
            >
              Escolher outro método
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={(event) => void handleSendConfirmation(event)}
              className="hover:text-zinc-200"
            >
              Reenviar código
            </button>
          </div>
        </form>
      ) : null}

      {/* ETAPA 4: Nome, Data de Nascimento, Idade e Senha */}
      {step === 'profile-details' ? (
        <form onSubmit={(event) => void handleCompleteProfile(event)} className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
            <CheckCircle2 className="size-4 shrink-0 text-emerald-300" aria-hidden="true" />
            <span>
              Conta confirmada para <strong className="text-white">{normalizedEmail}</strong>!
            </span>
          </div>

          <div>
            <label htmlFor="signup-name" className={LABEL_CLASS}>
              Seu nome
            </label>
            <div className="relative">
              <UserRound
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-500"
                aria-hidden="true"
              />
              <input
                id="signup-name"
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                required
                placeholder="Como a galera te chama?"
                className={cn(INPUT_CLASS, 'pl-10')}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_120px]">
            <div>
              <label htmlFor="signup-birthdate" className={LABEL_CLASS}>
                Data de nascimento
              </label>
              <div className="relative">
                <Calendar
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-500"
                  aria-hidden="true"
                />
                <input
                  id="signup-birthdate"
                  type="date"
                  value={birthDate}
                  onChange={(event) => handleBirthDateChange(event.target.value)}
                  autoComplete="bday"
                  required
                  max={new Date().toISOString().slice(0, 10)}
                  className={cn(INPUT_CLASS, 'pl-10')}
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-age" className={LABEL_CLASS}>
                Idade
              </label>
              <input
                id="signup-age"
                type="number"
                min={1}
                max={120}
                value={age}
                onChange={(event) => setAge(event.target.value)}
                required
                placeholder="Ex.: 22"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="signup-password" className={LABEL_CLASS}>
              Crie sua senha (mínimo 6 caracteres)
            </label>
            <input
              id="signup-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              required
              minLength={6}
              placeholder="Para entrar com e-mail e senha depois"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="signup-confirm-password" className={LABEL_CLASS}>
              Confirme sua senha
            </label>
            <input
              id="signup-confirm-password"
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
            Concluir cadastro
          </Button>
        </form>
      ) : null}
    </AuthShell>
  )
}
