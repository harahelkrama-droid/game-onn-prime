import { useState } from 'react'
import { Check, Copy, MessageCircle, Send, Share2 } from 'lucide-react'
import { cn } from '../../lib/cn'
import { Button } from './Button'

interface ShareBarProps {
  title: string
  text: string
  url: string
  label?: string
  className?: string
  compact?: boolean
}

/**
 * Barra para compartilhar uma lista ou página com colegas e redes sociais:
 * WhatsApp, X (Twitter), Telegram, Web Share nativa (celular) e copiar link.
 */
export function ShareBar({
  title,
  text,
  url,
  label = 'Compartilhar nas redes e com colegas',
  className,
  compact = false,
}: ShareBarProps) {
  const [copied, setCopied] = useState(false)

  const fullMessage = `${text}\n${url}`
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(fullMessage)}`
  const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      // fallback silencioso
    }
  }

  const handleNativeShare = async () => {
    try {
      await navigator.share({ title, text, url })
    } catch {
      // usuário fechou o menu nativo
    }
  }

  const chipClass =
    'inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold ring-1 transition'

  return (
    <div
      className={cn(
        compact
          ? 'flex flex-wrap items-center gap-2'
          : 'rounded-2xl bg-night-850 p-4 ring-1 ring-white/10',
        className,
      )}
    >
      {!compact ? (
        <p className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wide text-zinc-300 uppercase">
          <Share2 className="size-3.5 text-lilac-400" aria-hidden="true" />
          {label}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noreferrer"
          className={cn(
            chipClass,
            'bg-emerald-500/15 text-emerald-200 ring-emerald-400/35 hover:bg-emerald-500/25',
          )}
        >
          <MessageCircle className="size-3.5" aria-hidden="true" />
          WhatsApp
        </a>

        <a
          href={xHref}
          target="_blank"
          rel="noreferrer"
          className={cn(
            chipClass,
            'bg-white/8 text-zinc-100 ring-white/15 hover:bg-white/14',
          )}
        >
          <span className="font-display font-bold" aria-hidden="true">
            𝕏
          </span>
          Postar no X
        </a>

        <a
          href={telegramHref}
          target="_blank"
          rel="noreferrer"
          className={cn(
            chipClass,
            'bg-sky-500/15 text-sky-200 ring-sky-400/35 hover:bg-sky-500/25',
          )}
        >
          <Send className="size-3.5" aria-hidden="true" />
          Telegram
        </a>

        <Button
          size="sm"
          variant="secondary"
          onClick={() => void handleCopy()}
          leftIcon={
            copied ? (
              <Check className="size-3.5 text-emerald-300" aria-hidden="true" />
            ) : (
              <Copy className="size-3.5" aria-hidden="true" />
            )
          }
        >
          {copied ? 'Link copiado!' : 'Copiar link'}
        </Button>

        {canNativeShare ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void handleNativeShare()}
            leftIcon={<Share2 className="size-3.5" aria-hidden="true" />}
          >
            Mais apps
          </Button>
        ) : null}
      </div>
    </div>
  )
}
