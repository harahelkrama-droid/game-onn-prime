import { Link } from 'react-router-dom'
import { LivePixTriggerButton } from '../support/LivePixSupportModal'

export function Footer() {
  return (
    <footer className="border-t border-white/6 pb-20 md:pb-0">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-center text-xs text-zinc-500 sm:flex-row sm:px-6 sm:text-left lg:px-8">
        <p>
          Meu Diário de Animes · dados de capa, sinopse e notas fornecidos pela{' '}
          <a
            href="https://jikan.moe"
            target="_blank"
            rel="noreferrer"
            className="text-zinc-400 underline underline-offset-2 hover:text-zinc-200"
          >
            API Jikan
          </a>{' '}
          (MyAnimeList).
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <LivePixTriggerButton variant="subtle" />
          <Link to="/videos-divulgacao" className="text-lilac-300 hover:text-lilac-200">
            Baixar vídeos (.mp4)
          </Link>
          <Link to="/ranking" className="hover:text-zinc-300">
            Ranking
          </Link>
          <Link to="/animes" className="hover:text-zinc-300">
            Minha lista
          </Link>
        </div>
      </div>
    </footer>
  )
}
