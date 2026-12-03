import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Check,
  GitCompareArrows,
  Lightbulb,
  LogIn,
  Pencil,
  Send,
  Sparkles,
  Trash2,
  Users,
  Video,
} from 'lucide-react'
import type { VideoRequestInput, VideoRequestKind } from '../../data/types'
import { cn } from '../../lib/cn'
import { LivePixTriggerButton } from '../support/LivePixSupportModal'
import { Button } from '../ui/Button'

export interface VideoTypeOption {
  value: VideoRequestKind
  label: string
  placeholder: string
  badgeClass: string
}

export const VIDEO_TYPE_OPTIONS: VideoTypeOption[] = [
  {
    value: 'analise',
    label: 'Análise',
    placeholder:
      'Ex.: Quero uma análise completa da obra, trilha sonora e por que o final dividiu opiniões...',
    badgeClass: 'bg-lilac-500/18 text-lilac-200 ring-lilac-400/35',
  },
  {
    value: 'comparacao',
    label: 'Comparar animes',
    placeholder:
      'Ex.: Comparar esse anime com Jujutsu Kaisen ou Chainsaw Man (sistema de poder, ritmo e vilões)...',
    badgeClass: 'bg-cyan-500/18 text-cyan-200 ring-cyan-400/35',
  },
  {
    value: 'teorias',
    label: 'Teorias',
    placeholder:
      'Ex.: Vídeo de teorias sobre os mistérios que ficaram em aberto e o que pode acontecer na próxima temporada...',
    badgeClass: 'bg-sakura-500/18 text-sakura-200 ring-sakura-400/35',
  },
  {
    value: 'resumo',
    label: 'Vale a pena / Resumo',
    placeholder:
      'Ex.: Vídeo rápido sem spoilers dizendo se vale a pena maratonar hoje em dia...',
    badgeClass: 'bg-gold-400/18 text-gold-200 ring-gold-400/35',
  },
  {
    value: 'personagens',
    label: 'Personagens / Poderes',
    placeholder:
      'Ex.: Explicando a evolução do protagonista ou o ranking dos personagens mais fortes...',
    badgeClass: 'bg-emerald-500/18 text-emerald-200 ring-emerald-400/35',
  },
  {
    value: 'outro',
    label: 'Outra ideia',
    placeholder:
      'Escreva exatamente como você imagina o vídeo sobre esse anime...',
    badgeClass: 'bg-white/10 text-zinc-200 ring-white/20',
  },
]

export function getVideoTypeMeta(kind: VideoRequestKind): VideoTypeOption {
  return VIDEO_TYPE_OPTIONS.find((opt) => opt.value === kind) ?? VIDEO_TYPE_OPTIONS[0]
}

interface VideoRequestPanelProps {
  animeTitle: string
  requested: boolean
  currentDetail: VideoRequestInput | null
  count: number
  isLoggedIn: boolean
  loginRedirectPath: string
  busy: boolean
  onSubmit: (input: VideoRequestInput) => Promise<void>
  onCancel: () => Promise<void>
}

export function VideoRequestPanel({
  animeTitle,
  requested,
  currentDetail,
  count,
  isLoggedIn,
  loginRedirectPath,
  busy,
  onSubmit,
  onCancel,
}: VideoRequestPanelProps) {
  const [videoType, setVideoType] = useState<VideoRequestKind>(
    currentDetail?.videoType ?? 'analise',
  )
  const [idea, setIdea] = useState<string>(currentDetail?.idea ?? '')
  const [editing, setEditing] = useState<boolean>(!requested)

  useEffect(() => {
    setVideoType(currentDetail?.videoType ?? 'analise')
    setIdea(currentDetail?.idea ?? '')
    setEditing(!requested)
  }, [requested, currentDetail?.videoType, currentDetail?.idea])

  const activeMeta = getVideoTypeMeta(videoType)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    await onSubmit({ videoType, idea })
    setEditing(false)
  }

  return (
    <div className="rounded-3xl border border-white/8 bg-night-850/90 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Video className="size-4 text-sakura-400" aria-hidden="true" />
          <h2 className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
            Próximo vídeo · Pedir vídeo
          </h2>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/6 px-2.5 py-1 text-xs font-semibold text-zinc-300 ring-1 ring-white/10">
          <Sparkles className="size-3.5 text-sakura-400" aria-hidden="true" />
          {count} {count === 1 ? 'pedido registrado' : 'pedidos registrados'}
        </span>
      </div>

      <p className="mt-2 text-sm text-zinc-400">
        Quer ver um vídeo sobre <strong className="text-zinc-200">{animeTitle}</strong>? Escolha o formato (análise, comparar animes, teorias...) e escreva na caixa abaixo exatamente o que você gostaria de assistir.
      </p>

      {requested && !editing ? (
        <div className="mt-4 space-y-3 rounded-2xl border border-sakura-400/30 bg-sakura-500/10 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sakura-200">
              <Check className="size-4" aria-hidden="true" />
              Seu pedido de vídeo foi enviado!
            </span>
            <span
              className={cn(
                'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1',
                getVideoTypeMeta(currentDetail?.videoType ?? 'analise').badgeClass,
              )}
            >
              {getVideoTypeMeta(currentDetail?.videoType ?? 'analise').label}
            </span>
          </div>

          {currentDetail?.idea ? (
            <p className="rounded-xl bg-night-900/70 p-3 text-sm whitespace-pre-line text-zinc-200">
              “{currentDetail.idea}”
            </p>
          ) : (
            <p className="text-xs text-zinc-400">
              Você ainda não escreveu detalhes — clique em <strong>Editar pedido</strong> se quiser sugerir uma teoria, análise ou comparação específica.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => setEditing(true)}
                leftIcon={<Pencil className="size-3.5" aria-hidden="true" />}
              >
                Editar pedido
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => void onCancel()}
                leftIcon={<Trash2 className="size-3.5" aria-hidden="true" />}
              >
                Retirar pedido
              </Button>
            </div>

            <LivePixTriggerButton
              variant="banner"
              contextLabel={`Quer dar ainda mais força para o vídeo de "${animeTitle}"? Você também pode apoiar pelo LivePix e mencionar sua ideia na mensagem!`}
            />
          </div>
        </div>
      ) : (
        <form onSubmit={(event) => void handleSubmit(event)} className="mt-4 space-y-4">
          <div>
            <span className="block text-xs font-semibold text-zinc-300">
              1. Que tipo de vídeo você quer?
            </span>
            <div
              role="radiogroup"
              aria-label="Tipo de vídeo desejado"
              className="mt-2 flex flex-wrap gap-2"
            >
              {VIDEO_TYPE_OPTIONS.map((opt) => {
                const selected = videoType === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setVideoType(opt.value)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition',
                      selected
                        ? cn('ring-2', opt.badgeClass)
                        : 'bg-white/5 text-zinc-400 ring-1 ring-white/10 hover:bg-white/10 hover:text-zinc-200',
                    )}
                  >
                    {opt.value === 'comparacao' ? (
                      <GitCompareArrows className="size-3.5" aria-hidden="true" />
                    ) : opt.value === 'teorias' ? (
                      <Lightbulb className="size-3.5" aria-hidden="true" />
                    ) : opt.value === 'personagens' ? (
                      <Users className="size-3.5" aria-hidden="true" />
                    ) : null}
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="video-request-idea"
                className="text-xs font-semibold text-zinc-300"
              >
                2. Escreva como você quer esse vídeo (análise, comparação, teoria...)
              </label>
              <span className="text-[11px] text-zinc-500">{idea.length}/500</span>
            </div>

            <textarea
              id="video-request-idea"
              rows={3}
              maxLength={500}
              value={idea}
              onChange={(event) => setIdea(event.target.value)}
              placeholder={activeMeta.placeholder}
              className="mt-1.5 w-full resize-y rounded-2xl border border-white/12 bg-night-900/90 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 transition focus:border-sakura-400/60 focus:ring-2 focus:ring-sakura-400/25 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {isLoggedIn ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="submit"
                  disabled={busy}
                  className="bg-gradient-to-r from-sakura-500 to-lilac-500 text-white hover:brightness-110"
                  leftIcon={<Send className="size-4" aria-hidden="true" />}
                >
                  {busy
                    ? 'Enviando...'
                    : requested
                      ? 'Salvar alterações do pedido'
                      : 'Enviar pedido de vídeo'}
                </Button>
                {requested ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => setEditing(false)}
                  >
                    Cancelar edição
                  </Button>
                ) : null}
              </div>
            ) : (
              <Link to={`/entrar?redirect=${encodeURIComponent(loginRedirectPath)}`}>
                <Button
                  type="button"
                  leftIcon={<LogIn className="size-4" aria-hidden="true" />}
                >
                  Entrar para enviar pedido de vídeo
                </Button>
              </Link>
            )}

            <LivePixTriggerButton
              variant="subtle"
              contextLabel={`Apoie pelo LivePix para impulsionar novos vídeos sobre "${animeTitle}" e manter o site evoluindo!`}
            />
          </div>
        </form>
      )}
    </div>
  )
}
