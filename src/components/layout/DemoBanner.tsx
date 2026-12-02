import { useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, Flame, Smartphone, Trash2, X } from 'lucide-react'
import {
  clearRuntimeFirebaseConfig,
  getActiveFirebaseConfig,
  isFirebaseConfigured,
  isSupabaseConfigured,
  parseFirebaseSnippet,
  saveRuntimeFirebaseConfig,
} from '../../data'
import { Button } from '../ui/Button'

const FIREBASE_STEPS: Array<{ title: string; detail: string }> = [
  {
    title: '1. Abra o Firebase Console com sua conta Google',
    detail:
      'Acesse console.firebase.google.com → clique em "Criar um projeto" (Create a project), dê um nome (ex.: meu-diario-animes) e conclua.',
  },
  {
    title: '2. Ative o envio de SMS (Telefone) em 1 clique',
    detail:
      'No menu lateral esquerdo, vá em Build → Authentication → Começar (Get started) → aba "Sign-in method" → clique em "Telefone (Phone)" → marque Ativar → Salvar. Aproveite e ative também "E-mail/senha" e "Google".',
  },
  {
    title: '3. Autorize o domínio do seu GitHub Pages',
    detail:
      'Ainda em Authentication → aba "Settings" → "Authorized domains (Domínios autorizados)" → clique em "Adicionar domínio" e coloque: harahelkrama-droid.github.io',
  },
  {
    title: '4. Copie e cole seu firebaseConfig logo abaixo!',
    detail:
      'Clique na engrenagem (Configurações do projeto) → role até "Seus apps" → clique no ícone Web (</>) → registre o app e copie o trecho const firebaseConfig = { ... } e cole na caixa abaixo.',
  },
]

function SetupDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const active = getActiveFirebaseConfig()
  const [snippet, setSnippet] = useState(() =>
    active ? JSON.stringify(active, null, 2) : '',
  )
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  if (!open) return null

  const handleSaveFirebase = (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    try {
      const parsed = parseFirebaseSnippet(snippet)
      saveRuntimeFirebaseConfig(parsed)
      window.location.reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Configuração inválida.')
    }
  }

  const handleClearFirebase = () => {
    clearRuntimeFirebaseConfig()
    window.location.reload()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="setup-dialog-title"
        className="max-h-[88vh] w-full max-w-2xl animate-rise overflow-y-auto rounded-2xl border border-white/12 bg-night-850 p-6 shadow-card"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="setup-dialog-title"
              className="flex items-center gap-2 font-display text-xl font-bold text-zinc-100"
            >
              <Flame className="size-5 text-amber-400" aria-hidden="true" />
              Ativar SMS Real com Firebase Authentication (sem Twilio!)
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Siga os 4 passos rápidos abaixo e cole seu <code className="text-lilac-300">firebaseConfig</code> aqui mesmo — não precisa mexer em terminal!
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/8 hover:text-white"
            aria-label="Fechar"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <ol className="mt-5 space-y-3">
          {FIREBASE_STEPS.map((step) => (
            <li key={step.title} className="rounded-xl bg-white/[0.03] p-3.5 ring-1 ring-white/8">
              <p className="text-sm font-semibold text-zinc-100">{step.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">{step.detail}</p>
            </li>
          ))}
        </ol>

        <form onSubmit={handleSaveFirebase} className="mt-5 space-y-3 rounded-2xl border border-lilac-400/25 bg-night-950/80 p-4">
          <label
            htmlFor="firebase-snippet-box"
            className="block text-xs font-semibold tracking-wide text-lilac-200 uppercase"
          >
            Cole aqui o seu firebaseConfig do Google Firebase
          </label>
          <textarea
            id="firebase-snippet-box"
            rows={6}
            value={snippet}
            onChange={(event) => setSnippet(event.target.value)}
            placeholder={`const firebaseConfig = {\n  apiKey: "AIzaSy...",\n  authDomain: "seu-projeto.firebaseapp.com",\n  projectId: "seu-projeto",\n  appId: "1:123456:web:abcdef"\n};`}
            className="w-full rounded-xl bg-night-900 p-3 font-mono text-xs text-zinc-100 ring-1 ring-white/12 outline-none placeholder:text-zinc-600 focus:ring-2 focus:ring-lilac-400"
          />

          {error ? (
            <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2">
            {active ? (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={handleClearFirebase}
                leftIcon={<Trash2 className="size-3.5" aria-hidden="true" />}
              >
                Desconectar Firebase
              </Button>
            ) : (
              <span className="text-[11px] text-zinc-500">
                Para deixar fixo para todos os visitantes, coloque também no arquivo <code>.env</code> (veja <code>PASSO-A-PASSO-SMS.md</code>).
              </span>
            )}
            <Button
              type="submit"
              size="sm"
              leftIcon={<CheckCircle2 className="size-4" aria-hidden="true" />}
            >
              Salvar e ativar SMS Real
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

/** Barra superior para ativar rapidamente o Firebase Authentication (SMS real) quando ainda não está configurado. */
export function DemoBanner() {
  const [open, setOpen] = useState(false)

  if (isSupabaseConfigured || isFirebaseConfigured) return null

  return (
    <>
      <div className="border-b border-gold-400/20 bg-gold-400/8 px-4 py-2 text-xs text-gold-200">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p className="flex items-center gap-2">
            <Smartphone className="size-3.5 shrink-0" aria-hidden="true" />
            <span>
              <strong>Modo demonstração</strong> — ative o <strong>Firebase Authentication</strong>{' '}
              para disparar SMS real de 6 dígitos direto no celular (sem precisar de Twilio).
            </span>
          </p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="font-semibold underline underline-offset-2 hover:text-white"
          >
            Ativar Firebase / SMS real
          </button>
        </div>
      </div>
      <SetupDialog open={open} onClose={() => setOpen(false)} />
    </>
  )
}
