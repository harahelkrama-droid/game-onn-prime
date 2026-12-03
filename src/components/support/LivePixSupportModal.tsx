import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { Copy, ExternalLink, Heart, QrCode, Shield, Sparkles, X, Zap } from 'lucide-react'
import { useAnimes } from '../../context/AnimesContext'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { cn } from '../../lib/cn'
import { Button } from '../ui/Button'

interface LivePixSupportModalProps {
  open: boolean
  onClose: () => void
  /** texto opcional para contextualizar (ex.: após pedir um vídeo) */
  contextLabel?: string
}

export function LivePixSupportModal({
  open,
  onClose,
  contextLabel,
}: LivePixSupportModalProps) {
  const { supportSettings } = useAnimes()
  const { isAdmin } = useAuth()
  const { toast } = useToast()
  const [copied, setCopied] = useState(false)

  if (!open) return null

  const livepixUrl = supportSettings.livepixUrl.trim()
  const hasUrl = Boolean(livepixUrl)

  const handleCopyLink = async () => {
    if (!hasUrl) return
    try {
      await navigator.clipboard.writeText(livepixUrl)
      setCopied(true)
      toast('Link do LivePix copiado!', 'success')
      setTimeout(() => setCopied(false), 2500)
    } catch {
      toast('Não foi possível copiar automaticamente.', 'error')
    }
  }

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="livepix-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="relative w-full max-w-lg animate-rise overflow-hidden rounded-3xl border border-emerald-400/25 bg-night-850 p-6 shadow-card sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-56 rounded-full bg-emerald-500/15 blur-3xl"
        />

        <div className="relative flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-night-950 shadow-lg shadow-emerald-500/20">
              <Zap className="size-6 fill-current" aria-hidden="true" />
            </span>
            <div>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold tracking-wider text-emerald-300 uppercase">
                <Sparkles className="size-3.5" aria-hidden="true" />
                Apoio oficial · LivePix
              </span>
              <h2
                id="livepix-modal-title"
                className="font-display text-xl font-extrabold text-white"
              >
                Apoie o Meu Diário de Animes
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de apoio"
            className="rounded-xl p-1.5 text-zinc-400 transition hover:bg-white/8 hover:text-white"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {contextLabel ? (
          <div className="mt-4 rounded-2xl border border-lilac-400/25 bg-lilac-500/10 px-4 py-2.5 text-xs text-lilac-200">
            {contextLabel}
          </div>
        ) : null}

        <p className="mt-4 text-sm leading-relaxed text-zinc-300">
          {supportSettings.supportMessage}
        </p>

        <div className="mt-4 grid gap-2.5 rounded-2xl border border-white/8 bg-night-900/70 p-4 text-xs text-zinc-400 sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <QrCode className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span>
              <strong className="text-zinc-200">Pix instantâneo:</strong> envie qualquer valor com mensagem personalizada pelo LivePix.
            </span>
          </div>
          <div className="flex items-start gap-2">
            <Heart className="mt-0.5 size-4 shrink-0 text-sakura-400" aria-hidden="true" />
            <span>
              <strong className="text-zinc-200">Destaque seu pedido:</strong> mencione o anime ou tema na mensagem do LivePix!
            </span>
          </div>
        </div>

        {supportSettings.monthlyGoalBrl ? (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-400/15 bg-emerald-500/8 px-3.5 py-2 text-xs text-emerald-200">
            <span>Meta mensal para servidores &amp; novos recursos</span>
            <strong className="font-bold text-emerald-300">
              R$ {supportSettings.monthlyGoalBrl}/mês
            </strong>
          </div>
        ) : null}

        {hasUrl ? (
          <div className="mt-5 space-y-2.5">
            <a
              href={livepixUrl}
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 px-5 py-3 text-sm font-extrabold text-night-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-105"
            >
              <Zap className="size-4 fill-current" aria-hidden="true" />
              Abrir LivePix e apoiar com Pix
              <ExternalLink className="size-4" aria-hidden="true" />
            </a>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-night-900/80 px-3 py-2">
              <span className="truncate font-mono text-xs text-zinc-400">{livepixUrl}</span>
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white/8 px-2.5 py-1 text-xs font-semibold text-zinc-200 transition hover:bg-white/14"
              >
                <Copy className="size-3.5" aria-hidden="true" />
                {copied ? 'Copiado!' : 'Copiar link'}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-gold-400/25 bg-gold-400/10 p-4 text-sm text-gold-200">
            <p className="font-semibold text-gold-100">
              Link do LivePix em configuração
            </p>
            <p className="mt-1 text-xs text-gold-200/85">
              {isAdmin
                ? 'Cole seu link https://livepix.gg/seu-usuario no Painel do Admin → aba "Apoio (LivePix)" para ativar o botão para os visitantes.'
                : 'O criador do Meu Diário de Animes está finalizando a conexão da página oficial do LivePix. Volte em instantes!'}
            </p>
            {isAdmin ? (
              <Link
                to="/admin?tab=support"
                onClick={onClose}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-gold-400/20 px-3.5 py-2 text-xs font-bold text-gold-200 ring-1 ring-gold-300/35 transition hover:bg-gold-400/30"
              >
                <Shield className="size-3.5" aria-hidden="true" />
                Configurar meu LivePix agora
              </Link>
            ) : null}
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Fechar
          </Button>
        </div>
      </div>
    </div>
  )

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent
}

interface LivePixTriggerButtonProps {
  variant?: 'header' | 'subtle' | 'banner'
  contextLabel?: string
  className?: string
}

export function LivePixTriggerButton({
  variant = 'header',
  contextLabel,
  className,
}: LivePixTriggerButtonProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          variant === 'header' &&
            'inline-flex items-center gap-1.5 rounded-xl bg-emerald-400/12 px-3 py-1.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/30 transition hover:bg-emerald-400/20 hover:text-emerald-200',
          variant === 'subtle' &&
            'inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 transition hover:text-emerald-200',
          variant === 'banner' &&
            'inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400/15 px-4 py-2 text-xs font-bold text-emerald-200 ring-1 ring-emerald-400/35 transition hover:bg-emerald-400/25',
          className,
        )}
      >
        <Zap className="size-3.5 fill-current" aria-hidden="true" />
        <span>LivePix · Apoiar</span>
      </button>

      <LivePixSupportModal
        open={open}
        onClose={() => setOpen(false)}
        contextLabel={contextLabel}
      />
    </>
  )
}
