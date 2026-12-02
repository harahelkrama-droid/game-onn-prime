import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Clapperboard, Trophy } from 'lucide-react'
import { RankingList } from '../components/ranking/RankingList'
import { CoverImage } from '../components/ui/CoverImage'
import { Skeleton } from '../components/ui/Feedback'
import { useAnimes } from '../context/AnimesContext'
import { formatInt, pluralize } from '../lib/format'
import { topByCrowd, topByRequests } from '../lib/ranking'

export default function RankingPage() {
  const { items, loading } = useAnimes()
  const top10 = useMemo(() => topByCrowd(items, 10), [items])
  const requested = useMemo(() => topByRequests(items, 5), [items])
  const maxRequests = requested[0]?.stats.requestCount ?? 1

  return (
    <div className="space-y-12">
      <header>
        <h1 className="flex items-center gap-3 font-display text-3xl font-bold text-zinc-100 sm:text-4xl">
          <Trophy className="size-8 text-gold-400" aria-hidden="true" />
          Ranking da galera
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Top 10 pela média das notas. Em caso de empate, ganha quem tem mais votos.
        </p>
      </header>

      <section aria-labelledby="top10-heading">
        <h2 id="top10-heading" className="mb-4 font-display text-xl font-bold text-zinc-100">
          Top 10
        </h2>
        {loading ? (
          <div className="space-y-2" aria-hidden="true">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-20 w-full rounded-2xl" />
            ))}
          </div>
        ) : (
          <RankingList items={top10} />
        )}
      </section>

      <section aria-labelledby="requests-heading">
        <h2
          id="requests-heading"
          className="mb-1 flex items-center gap-2 font-display text-xl font-bold text-zinc-100"
        >
          <Clapperboard className="size-5 text-sakura-400" aria-hidden="true" />
          Mais pedidos para o próximo vídeo
        </h2>
        <p className="mb-4 text-sm text-zinc-400">
          Use o botão “Quero vídeo sobre esse” na página do anime para pedir.
        </p>

        {loading ? (
          <div className="space-y-2" aria-hidden="true">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-16 w-full rounded-2xl" />
            ))}
          </div>
        ) : requested.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-white/12 px-6 py-10 text-center text-sm text-zinc-400">
            Ninguém pediu um vídeo ainda. Entre na página de um anime e seja o primeiro!
          </p>
        ) : (
          <ol className="space-y-2">
            {requested.map((anime) => (
              <li key={anime.id}>
                <Link
                  to={`/animes/${anime.id}`}
                  className="group flex items-center gap-3 rounded-2xl bg-night-850/80 p-3 ring-1 ring-white/8 transition hover:bg-night-800 hover:ring-white/20"
                >
                  <CoverImage
                    src={anime.coverUrl}
                    alt=""
                    className="h-14 w-10 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-sm font-semibold text-zinc-100 group-hover:text-white">
                      {anime.title}
                    </p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/6">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-lilac-500 to-sakura-500"
                        style={{
                          width: `${Math.max(8, (anime.stats.requestCount / maxRequests) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                  <p className="shrink-0 text-right text-sm font-semibold text-sakura-300">
                    {formatInt(anime.stats.requestCount)}{' '}
                    <span className="text-xs font-normal text-zinc-500">
                      {pluralize(anime.stats.requestCount, 'pedido', 'pedidos')}
                    </span>
                  </p>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
