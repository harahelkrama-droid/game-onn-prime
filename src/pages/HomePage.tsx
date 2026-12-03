import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Clapperboard,
  List,
  LogIn,
  Shield,
  Sparkles,
} from 'lucide-react'
import { AnimeGrid, AnimeGridSkeleton } from '../components/anime/AnimeGrid'
import { RankingList } from '../components/ranking/RankingList'
import { SeasonSection } from '../components/season/SeasonSection'
import { LivePixTriggerButton } from '../components/support/LivePixSupportModal'
import { Button } from '../components/ui/Button'
import { EmptyState, Skeleton } from '../components/ui/Feedback'
import { useAnimes } from '../context/AnimesContext'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { formatInt } from '../lib/format'
import { topByCrowd } from '../lib/ranking'

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] px-3 py-3 ring-1 ring-white/8">
      <dd className="font-display text-2xl font-bold text-zinc-100">{formatInt(value)}</dd>
      <dt className="mt-0.5 text-[11px] text-zinc-500">{label}</dt>
    </div>
  )
}

function ScoreDial() {
  return (
    <div className="relative mx-auto hidden aspect-square w-full max-w-xs place-items-center lg:grid" aria-hidden="true">
      <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-lilac-500/30 via-sakura-500/20 to-gold-400/20 blur-2xl" />
      <div className="relative grid size-56 place-items-center rounded-full border border-white/10 bg-night-950/80 shadow-card">
        <div className="absolute inset-3 rounded-full border border-dashed border-white/15" />
        <div className="text-center">
          <p className="text-xs font-semibold tracking-widest text-zinc-500 uppercase">Nota</p>
          <p className="font-display text-7xl font-extrabold text-gradient">10</p>
          <p className="text-xs text-zinc-500">de 0 a 10</p>
        </div>
      </div>
      <span className="absolute top-3 left-2 rounded-full bg-gold-400/18 px-3 py-1 text-xs font-semibold text-gold-300 ring-1 ring-gold-400/40">
        Minha nota
      </span>
      <span className="absolute right-0 bottom-8 rounded-full bg-aqua-400/15 px-3 py-1 text-xs font-semibold text-aqua-300 ring-1 ring-aqua-400/35">
        Nota da galera
      </span>
      <span className="absolute bottom-2 left-6 rounded-full bg-sakura-500/20 px-3 py-1 text-xs font-semibold text-sakura-300 ring-1 ring-sakura-400/40">
        Quero vídeo sobre esse
      </span>
    </div>
  )
}

function Hero() {
  const { items } = useAnimes()
  const { user, isAdmin } = useAuth()

  const totals = useMemo(
    () =>
      items.reduce(
        (acc, item) => ({
          animes: acc.animes + 1,
          votes: acc.votes + item.stats.ratingCount,
          requests: acc.requests + item.stats.requestCount,
        }),
        { animes: 0, votes: 0, requests: 0 },
      ),
    [items],
  )

  return (
    <section className="relative overflow-hidden rounded-3xl border border-white/8 bg-night-900/70 px-6 py-10 sm:px-10 sm:py-14">
      <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/6 px-3 py-1 text-xs font-semibold text-lilac-300 ring-1 ring-white/10">
            <Sparkles className="size-3.5" aria-hidden="true" />
            Diário aberto para a galera
          </span>

          <h1 className="mt-4 font-display text-4xl leading-[1.05] font-extrabold text-zinc-50 sm:text-5xl lg:text-6xl">
            Os animes que eu assisti, <span className="text-gradient">com a nota da galera.</span>
          </h1>

          <p className="mt-4 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">
            Dê sua nota de 0 a 10, veja a média de quem assistiu e peça o próximo vídeo (análise, comparar animes ou teorias). Você também pode apoiar o projeto pelo LivePix!
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            {!user ? (
              <>
                <Link to="/entrar">
                  <Button size="lg" leftIcon={<LogIn className="size-5" aria-hidden="true" />}>
                    Entrar para votar
                  </Button>
                </Link>
                <Link to="/animes">
                  <Button
                    size="lg"
                    variant="secondary"
                    leftIcon={<List className="size-5" aria-hidden="true" />}
                  >
                    Ver a lista
                  </Button>
                </Link>
              </>
            ) : isAdmin ? (
              <Link to="/admin">
                <Button size="lg" leftIcon={<Shield className="size-5" aria-hidden="true" />}>
                  Adicionar anime
                </Button>
              </Link>
            ) : (
              <Link to="/animes">
                <Button size="lg" leftIcon={<List className="size-5" aria-hidden="true" />}>
                  Ver a lista
                </Button>
              </Link>
            )}
            <LivePixTriggerButton variant="banner" />
          </div>

          <dl className="mt-8 grid max-w-md grid-cols-3 gap-3">
            <Stat label="Animes na lista" value={totals.animes} />
            <Stat label="Votos da galera" value={totals.votes} />
            <Stat label="Pedidos de vídeo" value={totals.requests} />
          </dl>
        </div>

        <ScoreDial />
      </div>
    </section>
  )
}

/** Estado vazio da lista, com atalho para o admin (ou para os exemplos, na demonstração). */
export function EmptyDiary() {
  const { seedDemo } = useAnimes()
  const { isAdmin, isDemo } = useAuth()
  const { toast } = useToast()
  const [seeding, setSeeding] = useState(false)

  const handleSeed = async () => {
    setSeeding(true)
    try {
      const added = await seedDemo()
      toast(
        added > 0
          ? `${added} animes de exemplo foram adicionados.`
          : 'Não foi possível buscar os exemplos agora. Tente de novo em instantes.',
        added > 0 ? 'success' : 'error',
      )
    } catch {
      toast('Não foi possível criar os exemplos.', 'error')
    } finally {
      setSeeding(false)
    }
  }

  return (
    <EmptyState
      icon={<Clapperboard className="size-10" aria-hidden="true" />}
      title="A lista ainda está vazia"
      description={
        isAdmin
          ? 'Entre no painel do admin e digite o nome do anime: a capa e os dados vêm direto do MyAnimeList.'
          : 'O dono do diário ainda não adicionou nenhum anime.'
      }
      action={
        isAdmin ? (
          <Link to="/admin">
            <Button leftIcon={<Shield className="size-4" aria-hidden="true" />}>
              Adicionar o primeiro anime
            </Button>
          </Link>
        ) : isDemo ? (
          <Button variant="secondary" loading={seeding} onClick={() => void handleSeed()}>
            Carregar animes de exemplo
          </Button>
        ) : undefined
      }
    />
  )
}

export default function HomePage() {
  const { items, loading } = useAnimes()
  const top10 = useMemo(() => topByCrowd(items, 10), [items])
  const latest = useMemo(() => items.slice(0, 12), [items])

  return (
    <div className="space-y-14">
      <Hero />

      <SeasonSection />

      <section id="ranking" className="scroll-mt-20">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-zinc-100 sm:text-3xl">
              Top 10 da Galera
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Ranking pela média das notas de quem assistiu.
            </p>
          </div>
          <Link
            to="/ranking"
            className="inline-flex items-center gap-1 text-sm font-semibold text-lilac-300 transition hover:text-lilac-200"
          >
            Ver ranking completo
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="space-y-2" aria-hidden="true">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-20 w-full rounded-2xl" />
            ))}
          </div>
        ) : (
          <RankingList items={top10} />
        )}
      </section>

      <section id="lista" className="scroll-mt-20">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-zinc-100 sm:text-3xl">
              Últimos adicionados
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Os animes mais recentes do diário. Clique para ver a sinopse e dar sua nota.
            </p>
          </div>
          <Link
            to="/animes"
            className="inline-flex items-center gap-1 text-sm font-semibold text-lilac-300 transition hover:text-lilac-200"
          >
            Ver lista completa
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <AnimeGridSkeleton count={6} />
        ) : latest.length === 0 ? (
          <EmptyDiary />
        ) : (
          <AnimeGrid animes={latest} />
        )}
      </section>
    </div>
  )
}
