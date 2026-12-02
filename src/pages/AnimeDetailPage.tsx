import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, ExternalLink, Eye, LogIn, Pencil, Star, Trash2 } from 'lucide-react'
import { CommentsSection } from '../components/anime/CommentsSection'
import { OwnerRatingEditor } from '../components/anime/OwnerRatingInput'
import { RatingHistogram } from '../components/anime/RatingHistogram'
import { RatingPicker } from '../components/anime/RatingPicker'
import { VideoRequestButton } from '../components/anime/VideoRequestButton'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { CoverImage } from '../components/ui/CoverImage'
import { EmptyState, ErrorState, PageSpinner, Skeleton } from '../components/ui/Feedback'
import { SCORE_LABELS, type ScoreKind } from '../components/ui/ScorePill'
import { ShareBar } from '../components/ui/ShareBar'
import { useAnimes } from '../context/AnimesContext'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import type { Anime } from '../data'
import { cn } from '../lib/cn'
import {
  episodesLabel,
  formatDate,
  formatInt,
  formatScore,
  pluralize,
  seasonLabel,
  statusLabel,
  typeLabel,
} from '../lib/format'

const SCORE_COLORS: Record<ScoreKind, string> = {
  owner: 'text-gold-300',
  crowd: 'text-aqua-300',
  mal: 'text-sky-300',
  mine: 'text-lilac-300',
}

function ScoreCard({ kind, value, hint }: { kind: ScoreKind; value: number | null; hint: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/8">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-400">
        <Star className={cn('size-3.5 fill-current', SCORE_COLORS[kind])} aria-hidden="true" />
        {SCORE_LABELS[kind]}
      </p>
      <p className={cn('mt-1 font-display text-3xl font-extrabold', SCORE_COLORS[kind])}>
        {formatScore(value)}
      </p>
      <p className="mt-0.5 text-xs text-zinc-500">{hint}</p>
    </div>
  )
}

function Chip({ children }: { children: string }) {
  return (
    <span className="rounded-full bg-white/8 px-2.5 py-1 text-xs font-semibold text-zinc-300 ring-1 ring-white/10">
      {children}
    </span>
  )
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocorreu um erro inesperado.'
}

export default function AnimeDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const {
    client,
    items,
    loading,
    error,
    refresh,
    rate,
    unrate,
    toggleRequest,
    setOwnerRating,
    deleteAnime,
  } = useAnimes()
  const { user, isAdmin } = useAuth()
  const { toast } = useToast()

  const item = items.find((anime) => anime.id === id)

  const [detail, setDetail] = useState<Anime | null>(null)
  const [ratings, setRatings] = useState<number[]>([])
  const [busyRating, setBusyRating] = useState(false)
  const [busyRequest, setBusyRequest] = useState(false)
  const [watchedMarked, setWatchedMarked] = useState(false)
  const [busyWatched, setBusyWatched] = useState(false)
  const [editingOwner, setEditingOwner] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // verifica se já está na lista pessoal "Já vi" do usuário logado
  useEffect(() => {
    if (!user || !item) {
      setWatchedMarked(false)
      return
    }
    let active = true
    client
      .listWatchedAnimes(user.id)
      .then((list) => {
        if (active) setWatchedMarked(list.some((w) => w.malId === item.malId))
      })
      .catch(() => {
        if (active) setWatchedMarked(false)
      })
    return () => {
      active = false
    }
  }, [user, item, client])

  // sinopse e demais detalhes completos
  useEffect(() => {
    if (!id) return
    let active = true
    setDetail(null)
    client
      .getAnime(id)
      .then((anime) => {
        if (active) setDetail(anime)
      })
      .catch(() => {
        if (active) setDetail(null)
      })
    return () => {
      active = false
    }
  }, [id, client])

  // notas usadas no gráfico de distribuição (recarrega quando chega voto novo)
  const ratingCount = item?.stats.ratingCount ?? 0
  useEffect(() => {
    if (!id) return
    let active = true
    client
      .listAnimeRatings(id)
      .then((scores) => {
        if (active) setRatings(scores)
      })
      .catch(() => {
        if (active) setRatings([])
      })
    return () => {
      active = false
    }
  }, [id, ratingCount, client])

  if (loading) return <PageSpinner label="Carregando anime…" />

  if (error) return <ErrorState message={error} onRetry={() => void refresh()} />

  if (!item) {
    return (
      <EmptyState
        title="Anime não encontrado"
        description="Esse anime não está na lista (ou foi removido)."
        action={
          <Link to="/animes">
            <Button variant="secondary">Voltar para a lista</Button>
          </Link>
        }
      />
    )
  }

  const loginUrl = `/entrar?next=${encodeURIComponent(`/animes/${item.id}`)}`
  const period = seasonLabel(item.season, item.year)
  const type = typeLabel(item.type)
  const status = statusLabel(item.airStatus)
  const synopsis = detail?.synopsis ?? null

  const handleRate = async (score: number) => {
    setBusyRating(true)
    try {
      await rate(item.id, score)
      toast(`Sua nota ${score} foi salva!`, 'success')
    } catch (e) {
      toast(messageOf(e), 'error')
    } finally {
      setBusyRating(false)
    }
  }

  const handleUnrate = async () => {
    setBusyRating(true)
    try {
      await unrate(item.id)
      toast('Sua nota foi removida.', 'info')
    } catch (e) {
      toast(messageOf(e), 'error')
    } finally {
      setBusyRating(false)
    }
  }

  const handleRequest = async () => {
    setBusyRequest(true)
    try {
      await toggleRequest(item.id)
      toast(
        item.myRequest
          ? 'Pedido cancelado.'
          : 'Pedido registrado! Quanto mais gente pedir, mais chance de virar vídeo.',
        item.myRequest ? 'info' : 'success',
      )
    } catch (e) {
      toast(messageOf(e), 'error')
    } finally {
      setBusyRequest(false)
    }
  }

  const handleOwnerSave = async (score: number | null) => {
    try {
      await setOwnerRating(item.id, score)
      toast('Minha nota foi atualizada.', 'success')
      setEditingOwner(false)
    } catch (e) {
      toast(messageOf(e), 'error')
      throw e
    }
  }

  const handleToggleWatched = async () => {
    if (!user) return
    setBusyWatched(true)
    try {
      if (watchedMarked) {
        await client.removeWatchedAnime(user.id, item.malId)
        setWatchedMarked(false)
        toast('Removido da sua lista de assistidos.', 'info')
      } else {
        await client.upsertWatchedAnime(user.id, {
          malId: item.malId,
          title: item.title,
          coverUrl: item.coverUrl,
          episodes: item.episodes,
          year: item.year,
          season: item.season,
          type: item.type,
          malScore: item.malScore,
          score: item.myRating,
          note: null,
        })
        setWatchedMarked(true)
        toast('Adicionado aos animes que você já viu! Compartilhe em "Já vi".', 'success')
      }
    } catch (e) {
      toast(messageOf(e), 'error')
    } finally {
      setBusyWatched(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await deleteAnime(item.id)
      toast('Anime removido da lista.', 'info')
      navigate('/animes', { replace: true })
    } catch (e) {
      toast(messageOf(e), 'error')
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  return (
    <div className="space-y-8">
      <Link
        to="/animes"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-400 transition hover:text-zinc-100"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Voltar para a lista
      </Link>

      <section className="relative overflow-hidden rounded-3xl border border-white/8 bg-night-900">
        {item.coverUrl ? (
          <img
            src={item.coverUrl}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full scale-125 object-cover opacity-20 blur-3xl"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-night-950 via-night-950/85 to-night-950/55" />

        <div className="relative grid gap-8 p-6 md:grid-cols-[240px_1fr] lg:grid-cols-[280px_1fr] lg:p-10">
          <div className="mx-auto w-48 md:mx-0 md:w-full">
            <CoverImage
              src={item.coverUrl}
              alt={`Capa de ${item.title}`}
              className="aspect-[2/3] w-full rounded-2xl object-cover shadow-card ring-1 ring-white/12"
            />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap gap-2">
              {type ? <Chip>{type}</Chip> : null}
              {period ? <Chip>{period}</Chip> : null}
              {status ? <Chip>{status}</Chip> : null}
            </div>

            <h1 className="mt-3 font-display text-3xl font-extrabold text-zinc-50 sm:text-4xl">
              {item.title}
            </h1>
            {item.titleEnglish && item.titleEnglish !== item.title ? (
              <p className="mt-1 text-sm text-zinc-400">{item.titleEnglish}</p>
            ) : null}
            {item.titleJapanese ? (
              <p className="text-sm text-zinc-500">{item.titleJapanese}</p>
            ) : null}

            <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <div>
                <dt className="inline text-zinc-500">Episódios: </dt>
                <dd className="inline text-zinc-200">{episodesLabel(item.episodes)}</dd>
              </div>
              {item.studios.length > 0 ? (
                <div>
                  <dt className="inline text-zinc-500">Estúdio: </dt>
                  <dd className="inline text-zinc-200">{item.studios.join(', ')}</dd>
                </div>
              ) : null}
              <div>
                <dt className="inline text-zinc-500">Adicionado em: </dt>
                <dd className="inline text-zinc-200">{formatDate(item.createdAt)}</dd>
              </div>
            </dl>

            {item.genres.length > 0 ? (
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {item.genres.map((genre) => (
                  <li
                    key={genre}
                    className="rounded-full bg-white/6 px-2.5 py-1 text-xs font-medium text-zinc-300 ring-1 ring-white/10"
                  >
                    {genre}
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <ScoreCard
                kind="owner"
                value={item.ownerRating}
                hint="nota do dono do diário"
              />
              <ScoreCard
                kind="crowd"
                value={item.stats.ratingAvg}
                hint={
                  item.stats.ratingCount > 0
                    ? `${formatInt(item.stats.ratingCount)} ${pluralize(item.stats.ratingCount, 'voto', 'votos')}`
                    : 'ainda sem votos'
                }
              />
              <ScoreCard kind="mal" value={item.malScore} hint="vindo do MyAnimeList" />
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="space-y-6">
          <div className="rounded-2xl bg-night-850 p-5 ring-1 ring-white/8 sm:p-6">
            <h2 className="mb-3 font-display text-lg font-bold text-zinc-100">Sinopse</h2>
            {detail === null ? (
              <div className="space-y-2" aria-hidden="true">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-11/12" />
                <Skeleton className="h-4 w-4/5" />
              </div>
            ) : synopsis ? (
              <p className="text-sm leading-relaxed whitespace-pre-line text-zinc-300">{synopsis}</p>
            ) : (
              <p className="text-sm text-zinc-500">
                A API não forneceu uma sinopse para este anime.
              </p>
            )}

            {item.malUrl ? (
              <a
                href={item.malUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-lilac-300 transition hover:text-lilac-200"
              >
                Ver no MyAnimeList
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            ) : null}
          </div>

          <div className="rounded-2xl bg-night-850 p-5 ring-1 ring-white/8 sm:p-6">
            <h2 className="mb-1 font-display text-lg font-bold text-zinc-100">
              Distribuição das notas
            </h2>
            <p className="mb-4 text-xs text-zinc-500">
              {item.stats.ratingCount > 0
                ? `${formatInt(item.stats.ratingCount)} ${pluralize(item.stats.ratingCount, 'pessoa votou', 'pessoas votaram')}`
                : 'Ainda não há votos para este anime.'}
            </p>
            <RatingHistogram ratings={ratings} myScore={item.myRating} />
          </div>

          <CommentsSection animeId={item.id} loginUrl={loginUrl} />
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl bg-night-850 p-5 ring-1 ring-white/8 sm:p-6">
            <h2 className="mb-1 font-display text-lg font-bold text-zinc-100">
              Lista de animes que já vi
            </h2>
            <p className="mb-4 text-sm text-zinc-400">
              Marque os animes que você já assistiu e compartilhe sua lista com colegas e redes
              sociais.
            </p>
            {user ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant={watchedMarked ? 'secondary' : 'primary'}
                  loading={busyWatched}
                  onClick={() => void handleToggleWatched()}
                  leftIcon={
                    watchedMarked ? (
                      <Check className="size-4 text-emerald-300" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )
                  }
                >
                  {watchedMarked ? 'Já marquei como assistido' : 'Marcar como já assisti'}
                </Button>
                <Link
                  to="/ja-vi"
                  className="text-xs font-semibold text-lilac-300 hover:text-lilac-200 hover:underline"
                >
                  Ver e compartilhar minha lista →
                </Link>
              </div>
            ) : (
              <Link to={loginUrl}>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Eye className="size-4" aria-hidden="true" />}
                >
                  Entrar para montar minha lista
                </Button>
              </Link>
            )}
          </div>

          <ShareBar
            title={`${item.title} — Meu Diário de Animes`}
            text={`Vem dar sua nota para "${item.title}" no Meu Diário de Animes!`}
            url={window.location.href}
            label="Compartilhar este anime"
          />

          <div className="rounded-2xl bg-night-850 p-5 ring-1 ring-white/8 sm:p-6">
            <h2 className="mb-4 font-display text-lg font-bold text-zinc-100">Avaliar</h2>
            {user ? (
              <>
                <RatingPicker value={item.myRating} onChange={(score) => void handleRate(score)} busy={busyRating} />
                {item.myRating !== null ? (
                  <button
                    type="button"
                    onClick={() => void handleUnrate()}
                    disabled={busyRating}
                    className="mt-3 text-xs text-zinc-500 underline underline-offset-2 transition hover:text-zinc-300 disabled:opacity-50"
                  >
                    Remover minha nota
                  </button>
                ) : null}
              </>
            ) : (
              <div className="text-sm text-zinc-400">
                <p>Entre na sua conta para dar uma nota de 0 a 10.</p>
                <Link to={loginUrl} className="mt-3 inline-block">
                  <Button leftIcon={<LogIn className="size-4" aria-hidden="true" />}>
                    Entrar para votar
                  </Button>
                </Link>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-night-850 p-5 ring-1 ring-white/8 sm:p-6">
            <h2 className="mb-1 font-display text-lg font-bold text-zinc-100">Próximo vídeo</h2>
            <p className="mb-4 text-sm text-zinc-400">
              Quer um vídeo sobre esse anime? Peça aqui — os mais pedidos viram vídeo.
            </p>
            {user ? (
              <VideoRequestButton
                requested={item.myRequest}
                count={item.stats.requestCount}
                onToggle={() => void handleRequest()}
                busy={busyRequest}
              />
            ) : (
              <>
                <VideoRequestButton
                  requested={false}
                  count={item.stats.requestCount}
                  onToggle={() => undefined}
                  disabled
                />
                <p className="mt-2 text-xs text-zinc-500">Entre na sua conta para pedir.</p>
              </>
            )}
          </div>

          {isAdmin ? (
            <div className="rounded-2xl bg-night-850 p-5 ring-1 ring-gold-400/20 sm:p-6">
              <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-gold-300">
                <Pencil className="size-4" aria-hidden="true" />
                Painel do dono
              </h2>

              {editingOwner ? (
                <OwnerRatingEditor value={item.ownerRating} onSave={handleOwnerSave} />
              ) : (
                <Button variant="gold" size="sm" onClick={() => setEditingOwner(true)}>
                  Alterar minha nota
                </Button>
              )}

              <div className="mt-4 border-t border-white/8 pt-4">
                <Button
                  variant="danger"
                  size="sm"
                  leftIcon={<Trash2 className="size-4" aria-hidden="true" />}
                  onClick={() => setConfirmDelete(true)}
                >
                  Remover da lista
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <ConfirmDialog
        open={confirmDelete}
        title="Remover esse anime da lista?"
        description={`"${item.title}" será apagado do diário, junto com as notas e os pedidos de vídeo.`}
        confirmLabel="Remover"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  )
}
