import { PromoVideosTab } from './admin/PromoVideosTab'

export default function PromoVideosPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl font-bold text-zinc-100 sm:text-4xl">
          Kit de Vídeos de Divulgação
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Assista aqui mesmo e baixe os 2 vídeos (.mp4) prontos para postar no seu canal do YouTube, Shorts, Instagram Reels e TikTok.
        </p>
      </header>
      <PromoVideosTab />
    </div>
  )
}
