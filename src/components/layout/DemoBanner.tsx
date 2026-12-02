import { useEffect, useState } from 'react'
import { Database, X } from 'lucide-react'
import { isSupabaseConfigured, supabaseInitError } from '../../data'

const STEPS: Array<{ title: string; detail: string; code?: string }> = [
  {
    title: '1. Crie um projeto grátis no Supabase',
    detail: 'Entre em supabase.com, clique em New project e espere o banco ficar pronto.',
  },
  {
    title: '2. Crie as tabelas',
    detail:
      'No painel do Supabase, abra SQL Editor → New query, cole o conteúdo do arquivo supabase/schema.sql e clique em Run.',
  },
  {
    title: '3. Código de 6 dígitos por e-mail / SMS + Google',
    detail:
      'Para enviar código numérico de 6 dígitos por e-mail, em Authentication → Email Templates → Magic Link use {{ .Token }} no corpo do e-mail. Para SMS, ative Authentication → Providers → Phone. Para Google, ative Providers → Google e adicione /auth/callback nas Redirect URLs.',
  },
  {
    title: '4. Copie a URL e a chave pública',
    detail: 'Em Project Settings → API, copie a Project URL e a chave anon public.',
  },
  {
    title: '5. Crie o arquivo .env na raiz do projeto',
    detail: 'Use o .env.example como modelo:',
    code: 'VITE_SUPABASE_URL=https://seu-projeto.supabase.co\nVITE_SUPABASE_ANON_KEY=sua-chave-anon',
  },
  {
    title: '6. Reinicie o site',
    detail: 'Pare o servidor (Ctrl+C) e rode npm run dev de novo. Este aviso some.',
  },
  {
    title: '7. Acesso de Administrador já liberado!',
    detail:
      'O e-mail harahellima@gmail.com já está pré-autorizado como administrador automaticamente no banco e no site — basta entrar com o código de 6 dígitos e criar sua senha.',
  },
]

function SetupDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="setup-dialog-title"
        className="max-h-[85vh] w-full max-w-2xl animate-rise overflow-y-auto rounded-2xl border border-white/12 bg-night-850 p-6 shadow-card"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="setup-dialog-title" className="font-display text-xl font-bold text-zinc-100">
              Como ativar o Supabase
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Enquanto isso, o site funciona em modo demonstração: tudo fica salvo só neste
              navegador.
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

        <ol className="mt-5 space-y-4">
          {STEPS.map((step) => (
            <li key={step.title} className="rounded-xl bg-white/[0.03] p-4 ring-1 ring-white/8">
              <p className="text-sm font-semibold text-zinc-100">{step.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-zinc-400">{step.detail}</p>
              {step.code ? (
                <pre className="mt-2 overflow-x-auto rounded-lg bg-night-950 px-3 py-2 text-xs text-lilac-300 ring-1 ring-white/8">
                  <code>{step.code}</code>
                </pre>
              ) : null}
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

/** Aviso de que o site está sem Supabase (dados locais). */
export function DemoBanner() {
  const [open, setOpen] = useState(false)

  if (isSupabaseConfigured) return null

  return (
    <>
      <div className="border-b border-gold-400/20 bg-gold-400/8 px-4 py-2 text-xs text-gold-200">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p className="flex items-center gap-2">
            <Database className="size-3.5 shrink-0" aria-hidden="true" />
            <span>
              <strong>{supabaseInitError ? 'Supabase inválido' : 'Modo demonstração'}</strong> — sem
              Supabase configurado, login e dados ficam só neste navegador.
            </span>
          </p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="font-semibold underline underline-offset-2 hover:text-white"
          >
            Como ativar o Supabase
          </button>
        </div>
      </div>
      <SetupDialog open={open} onClose={() => setOpen(false)} />
    </>
  )
}
