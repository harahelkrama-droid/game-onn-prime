import { useState } from 'react'
import { Check, Clapperboard, Copy, Download, Film, Smartphone } from 'lucide-react'
import { useToast } from '../../context/ToastContext'

const SITE_URL = 'https://harahelkrama-droid.github.io/my-List-Animes/'

const YT_DESCRIPTION = `⭐ Acesse agora o Meu Diário de Animes: ${SITE_URL}

Lá no site você pode:
✅ Dar sua nota de 0 a 10 e mudar o Top 10 da galera
✅ Escolher o próximo vídeo (Análise, Comparar animes ou Teorias) e escrever sua ideia na caixa de pedidos
✅ Montar sua lista de Animes que já vi para compartilhar com os amigos
⚡ Apoiar o canal direto pelo LivePix!`

const SHORT_CAPTION = `Qual anime merece NOTA 10? 👀🔥 Entra no site do canal (link na bio / comentário fixado), vota de 0 a 10 e escreve qual análise, comparação ou teoria você quer ver! #animes #animesbrasil #otaku #frieren #jujutsukaisen #sololeveling`

export function PromoVideosTab() {
  const { toast } = useToast()
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  // Resolve corretamente mesmo quando hospedado em /my-List-Animes/ no GitHub Pages
  const prefix =
    typeof window !== 'undefined' &&
    window.location.pathname.startsWith('/my-List-Animes')
      ? '/my-List-Animes/'
      : import.meta.env.BASE_URL || '/'
  const shortVideoUrl = `${prefix}videos/short-reels-tiktok-meu-diario-animes.mp4`
  const ytVideoUrl = `${prefix}videos/youtube-apresentacao-meu-diario-animes.mp4`

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
      toast('Texto copiado para a área de transferência!', 'success')
      setTimeout(() => setCopiedKey(null), 2200)
    } catch {
      toast('Não foi possível copiar automaticamente.', 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-lilac-400/25 bg-lilac-500/10 p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-lilac-500/20 text-lilac-200 ring-1 ring-lilac-400/35">
            <Film className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Seus 2 vídeos prontos para assistir e baixar (.mp4)
            </h2>
            <p className="mt-0.5 text-xs text-zinc-300">
              Dê play aqui mesmo para assistir ou clique em <strong>Baixar vídeo (.mp4)</strong> para salvar direto no seu celular ou PC e postar no YouTube, Shorts, Reels e TikTok!
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Card 1: Short / Reels / TikTok */}
        <section className="flex flex-col justify-between rounded-3xl border border-white/10 bg-night-850 p-5 sm:p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sakura-500/18 px-3 py-1 text-xs font-bold text-sakura-200 ring-1 ring-sakura-400/35">
                <Smartphone className="size-3.5" aria-hidden="true" />
                Vertical 9:16 · Shorts / Reels / TikTok
              </span>
              <span className="text-xs text-zinc-500">31 seg · HD</span>
            </div>

            <h3 className="mt-3 font-display text-lg font-bold text-white">
              Vídeo Curto (YouTube Shorts, Reels e TikTok)
            </h3>

            <div className="mt-4 flex justify-center rounded-2xl bg-night-950 p-3 ring-1 ring-white/8">
              <video
                src={shortVideoUrl}
                controls
                playsInline
                preload="metadata"
                className="max-h-[440px] w-auto rounded-xl"
              />
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <a
              href={shortVideoUrl}
              download="short-reels-tiktok-meu-diario-animes.mp4"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sakura-500 to-lilac-500 px-4 py-3 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110"
            >
              <Download className="size-4" aria-hidden="true" />
              Baixar vídeo curto (.mp4)
            </a>

            <button
              type="button"
              onClick={() => void copyText('short', SHORT_CAPTION)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
            >
              {copiedKey === 'short' ? (
                <Check className="size-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="size-4" aria-hidden="true" />
              )}
              {copiedKey === 'short'
                ? 'Legenda copiada!'
                : 'Copiar legenda pronta para Shorts / Reels'}
            </button>
          </div>
        </section>

        {/* Card 2: YouTube Horizontal */}
        <section className="flex flex-col justify-between rounded-3xl border border-white/10 bg-night-850 p-5 sm:p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/18 px-3 py-1 text-xs font-bold text-red-200 ring-1 ring-red-400/35">
                <Clapperboard className="size-3.5" aria-hidden="true" />
                Horizontal 16:9 · Vídeo Principal YouTube
              </span>
              <span className="text-xs text-zinc-500">1 min · HD</span>
            </div>

            <h3 className="mt-3 font-display text-lg font-bold text-white">
              Vídeo de Apresentação para o Canal do YouTube
            </h3>

            <div className="mt-4 flex items-center justify-center rounded-2xl bg-night-950 p-3 ring-1 ring-white/8">
              <video
                src={ytVideoUrl}
                controls
                playsInline
                preload="metadata"
                className="aspect-video w-full rounded-xl"
              />
            </div>

            <div className="mt-4 rounded-2xl border border-white/8 bg-night-900/70 p-3.5 text-xs text-zinc-400">
              <p className="font-semibold text-zinc-200">Dica na hora de postar:</p>
              <p className="mt-1">
                Poste primeiro este vídeo horizontal no seu canal e cole a descrição no comentário fixado. Depois, ao postar o <strong>Short</strong>, vincule este vídeo como <strong>“Vídeo relacionado”</strong>!
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <a
              href={ytVideoUrl}
              download="youtube-apresentacao-meu-diario-animes.mp4"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-500 to-sakura-500 px-4 py-3 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110"
            >
              <Download className="size-4" aria-hidden="true" />
              Baixar vídeo do YouTube (.mp4)
            </a>

            <button
              type="button"
              onClick={() => void copyText('yt', YT_DESCRIPTION)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
            >
              {copiedKey === 'yt' ? (
                <Check className="size-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="size-4" aria-hidden="true" />
              )}
              {copiedKey === 'yt'
                ? 'Descrição copiada!'
                : 'Copiar descrição + link para o YouTube'}
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
