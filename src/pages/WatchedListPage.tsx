import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Check, Eye, LogIn, Plus, Search, Sparkles, Star, Trash2 } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { CoverImage } from '../components/ui/CoverImage'
import { EmptyState, PageSpinner, Skeleton } from '../components/ui/Feedback'
import { ShareBar } from '../components/ui/ShareBar'
import { useAnimes } from '../context/AnimesContext'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import type { PublicUserProfile, WatchedAnime } from '../data'
import { episodesLabel, formatScore, pluralize, seasonLabel, typeLabel } from '../lib/format'
import {
  isAbortError,
  pickCardCoverUrl,
  pickCoverUrl,
  searchAnime,
  type JikanAnime,
} from '../lib/jikan'
import { getSuggestions, type Suggestion } from '../lib/suggestions'

function buildShareUrl(userId: string): string {
  const rawBase = import.meta.env.BASE_URL || '/'
  let base = rawBase === './' ? '/' : rawBase
  if (
    base === '/' &&
    typeof window !== 'undefined' &&
    window.location.hostname.endsWith('.github.io')
  ) {
    const firstSegment = window.location.pathname.split('/').filter(Boolean)[0]
    if (firstSegment) base = `/${firstSegment}/`
  }
  const normalized = base.endsWith('/') ? base : `${base}/`
  return `${window.location.origin}${normalized}lista/${userId}`
}

function jikanToWatched(item: JikanAnime, score: number | null, note: string | null) {
  return {
    malId: item.mal_id,
    title: item.title?.trim() || `Anime #${item.mal_id}`,
    coverUrl: pickCoverUrl(item.images) ?? '',
    episodes: typeof item.episodes === 'number' ? item.episodes : null,
    year: typeof item.year === 'number' ? item.year : item.aired?.prop?.from?.year ?? null,
    season: item.season ?? null,
    type: item.type ?? null,
    malScore: typeof item.score === 'number' ? item.score : null,
    score,
    note,
  }
}

/**
 * Página de lista pessoal "Animes que já vi" (`/ja-vi` para quem está logado editar a própria
 * e `/lista/:userId` aberta publicamente para qualquer colega/rede social visualizar).
 */
export default function WatchedListPage() {
  const { userId: paramUserId } = useParams<{ userId: string }>()
  const { client, items: diaryItems } = useAnimes()
  const { user, loading: authLoading } = useAuth()
  const { toast } = useToast()

  const targetUserId = paramUserId ?? user?.id ?? null
  const isOwner = Boolean(user && targetUserId && user.id === targetUserId)

  const [profile, setProfile] = useState<PublicUserProfile | null>(null)
  const [watched, setWatched] = useState<WatchedAnime[]>([])
  const [loading, setLoading] = useState(true)

  // Busca Jikan para adicionar animes assistidos pelo nome (sem subir imagem)
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [results, setResults] = useState<JikanAnime[]>([])
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [searchedOnce, setSearchedOnce] = useState(false)
  const [savingMalId, setSavingMalId] = useState<number | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const loadList = useCallback(async () => {
    if (!targetUserId) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [pubProfile, list] = await Promise.all([
        client.getPublicProfile(targetUserId),
        client.listWatchedAnimes(targetUserId),
      ])
      setProfile(
        pubProfile ??
          (user && user.id === targetUserId
            ? { id: user.id, name: user.name, avatarUrl: user.avatarUrl, isAdmin: false }
            : null),
      )
      setWatched(list)
    } catch {
      setWatched([])
    } finally {
      setLoading(false)
    }
  }, [client, targetUserId, user])

  useEffect(() => {
    if (!authLoading) void loadList()
  }, [authLoading, loadList])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const watchedByMalId = useMemo(() => {
    const map = new Map<number, WatchedAnime>()
    for (const item of watched) map.set(item.malId, item)
    return map
  }, [watched])

  const diaryByMalId = useMemo(() => {
    const map = new Map<number, string>()
    for (const item of diaryItems) map.set(item.malId, item.id)
    return map
  }, [diaryItems])

  const runSearch = async (term: string) => {
    const clean = term.trim()
    if (clean.length < 2) {
      toast('Digite pelo menos 2 letras do nome do anime.', 'info')
      return
    }
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setSearching(true)
    setSearchedOnce(true)
    try {
      const page = await searchAnime(clean, 1, controller.signal)
      if (controller.signal.aborted) return
      setResults(page.items.slice(0, 8))
      setSuggestions(page.items.length === 0 ? getSuggestions(clean) : [])
    } catch (e) {
      if (!isAbortError(e)) {
        toast(e instanceof Error ? e.message : 'Não foi possível buscar na API Jikan.', 'error')
      }
    } finally {
      if (!controller.signal.aborted) setSearching(false)
    }
  }

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault()
    void runSearch(query)
  }

  const handleAddWatched = async (item: JikanAnime) => {
    if (!user) return
    setSavingMalId(item.mal_id)
    try {
      const saved = await client.upsertWatchedAnime(user.id, jikanToWatched(item, null, null))
      setWatched((prev) => [saved, ...prev.filter((w) => w.malId !== saved.malId)])
      toast(`"${saved.title}" entrou na sua lista de assistidos!`, 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não foi possível adicionar.', 'error')
    } finally {
      setSavingMalId(null)
    }
  }

  const handleScoreChange = async (item: WatchedAnime, nextScore: number | null) => {
    if (!user) return
    try {
      const saved = await client.upsertWatchedAnime(user.id, {
        malId: item.malId,
        title: item.title,
        coverUrl: item.coverUrl,
        episodes: item.episodes,
        year: item.year,
        season: item.season,
        type: item.type,
        malScore: item.malScore,
        score: nextScore,
        note: item.note,
      })
      setWatched((prev) => prev.map((w) => (w.malId === saved.malId ? saved : w)))
      toast('Nota atualizada na sua lista!', 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não foi possível salvar a nota.', 'error')
    }
  }

  const handleRemove = async (item: WatchedAnime) => {
    if (!user) return
    try {
      await client.removeWatchedAnime(user.id, item.malId)
      setWatched((prev) => prev.filter((w) => w.malId !== item.malId))
      toast(`"${item.title}" foi removido da sua lista.`, 'info')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não foi possível remover.', 'error')
    }
  }

  if (authLoading || loading) {
    return <PageSpinner label="Carregando lista de animes assistidos…" />
  }

  // Visitante em /ja-vi sem estar logado
  if (!paramUserId && !user) {
    return (
      <EmptyState
        icon={<Eye className="size-10" aria-hidden="true" />}
        title="Monte e compartilhe os animes que você já viu"
        description="Entre na sua conta para montar sua lista pessoal pelo nome (com capas oficiais do MyAnimeList) e gerar um link público para mandar para colegas e redes sociais."
        action={
          <Link to="/entrar?next=%2Fja-vi">
            <Button leftIcon={<LogIn className="size-4" aria-hidden="true" />}>
              Entrar para criar minha lista
            </Button>
          </Link>
        }
      />
    )
  }

  if (!targetUserId || (!profile && watched.length === 0 && !isOwner)) {
    return (
      <EmptyState
        title="Lista não encontrada"
        description="Esse link de lista não existe ou ainda não tem nenhum anime marcado como assistido."
        action={
          <Link to="/">
            <Button variant="secondary">Voltar ao início</Button>
          </Link>
        }
      />
    )
  }

  const ownerName = profile?.name ?? user?.name ?? 'Otaku'
  const shareUrl = buildShareUrl(targetUserId)
  const shareText = isOwner
    ? `Olha a minha lista com ${watched.length} ${pluralize(watched.length, 'anime que já assisti', 'animes que já assisti')} no Meu Diário de Animes!`
    : `Confira os animes que ${ownerName} já assistiu no Meu Diário de Animes!`

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-night-900/90 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-lilac-300 uppercase">
              <Eye className="size-3.5" aria-hidden="true" />
              Lista compartilhável de animes assistidos
            </p>
            <h1 className="mt-1 font-display text-3xl font-extrabold text-zinc-100 sm:text-4xl">
              {isOwner ? 'Animes que já vi' : `Animes que ${ownerName} já viu`}
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              {watched.length}{' '}
              {pluralize(watched.length, 'anime assistido', 'animes assistidos')} · mande o link
              abaixo para seus colegas ou poste nas redes sociais.
            </p>
          </div>
        </div>

        <ShareBar
          title={`Lista de animes de ${ownerName}`}
          text={shareText}
          url={shareUrl}
          label="Compartilhar minha lista nas redes sociais e com colegas"
        />
      </header>

      {isOwner ? (
        <section className="space-y-4 rounded-3xl border border-white/10 bg-night-850 p-5 sm:p-6">
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-100">
              Adicionar anime que você já assistiu
            </h2>
            <p className="text-xs text-zinc-400">
              Digite só o nome: buscamos a capa oficial e os dados direto na API Jikan.
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-500"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Ex.: Naruto, Death Note, Frieren…"
                aria-label="Buscar anime que já assisti"
                className="h-11 w-full rounded-xl bg-night-950 pr-4 pl-10 text-sm text-zinc-100 ring-1 ring-white/12 transition outline-none placeholder:text-zinc-600 focus:ring-2 focus:ring-lilac-400"
              />
            </div>
            <Button type="submit" loading={searching}>
              Buscar anime
            </Button>
          </form>

          {searching ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-hidden="true">
              {Array.from({ length: 4 }, (_, idx) => (
                <Skeleton key={idx} className="aspect-[2/3] rounded-xl" />
              ))}
            </div>
          ) : results.length > 0 ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
              {results.map((item, idx) => {
                const already = watchedByMalId.has(item.mal_id)
                return (
                  <li
                    key={item.mal_id}
                    className="flex flex-col overflow-hidden rounded-xl bg-night-900 ring-1 ring-white/10"
                  >
                    <div className="aspect-[2/3] overflow-hidden bg-night-800">
                      <CoverImage
                        src={pickCardCoverUrl(item.images)}
                        alt={`Capa de ${item.title ?? 'anime'}`}
                        priority={idx < 4}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="flex flex-1 flex-col gap-1.5 p-2.5">
                      <p className="line-clamp-2 text-xs font-semibold text-zinc-100">
                        {item.title}
                      </p>
                      <p className="text-[10px] text-zinc-500">
                        {[typeLabel(item.type), episodesLabel(item.episodes)]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      <div className="mt-auto pt-1">
                        <Button
                          size="sm"
                          fullWidth
                          variant={already ? 'secondary' : 'primary'}
                          disabled={already}
                          loading={savingMalId === item.mal_id}
                          onClick={() => void handleAddWatched(item)}
                          leftIcon={
                            already ? (
                              <Check className="size-3.5" aria-hidden="true" />
                            ) : (
                              <Plus className="size-3.5" aria-hidden="true" />
                            )
                          }
                        >
                          {already ? 'Já marquei' : 'Já vi!'}
                        </Button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : searchedOnce ? (
            <div className="rounded-xl bg-white/[0.03] p-4 text-sm text-zinc-400">
              <p>Nenhum anime encontrado com esse nome.</p>
              {suggestions.length > 0 ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
                    <Sparkles className="size-3.5 text-lilac-400" aria-hidden="true" />
                    Sugestões:
                  </span>
                  {suggestions.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => {
                        setQuery(s.label)
                        void runSearch(s.label)
                      }}
                      className="rounded-full bg-lilac-500/15 px-3 py-1 text-xs font-semibold text-lilac-200 ring-1 ring-lilac-400/35 hover:bg-lilac-500/25"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {watched.length === 0 ? (
        <EmptyState
          title="Nenhum anime marcado como assistido ainda"
          description={
            isOwner
              ? 'Use a busca acima ou clique em "Já assisti" na página de qualquer anime do diário.'
              : `${ownerName} ainda não adicionou animes nesta lista.`
          }
        />
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {watched.map((item) => {
            const diaryId = diaryByMalId.get(item.malId)
            const period = seasonLabel(item.season, item.year)
            return (
              <li
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl bg-night-850 ring-1 ring-white/8"
              >
                <div className="relative aspect-[2/3] overflow-hidden bg-night-800">
                  <CoverImage
                    src={item.coverUrl}
                    alt={`Capa de ${item.title}`}
                    className="h-full w-full object-cover"
                  />
                  {item.score !== null ? (
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-0.5 text-xs font-bold text-gold-300 ring-1 ring-gold-400/40 backdrop-blur">
                      <Star className="size-3 fill-current" aria-hidden="true" />
                      {item.score}/10
                    </span>
                  ) : null}
                  {item.malScore !== null ? (
                    <span className="absolute top-2 right-2 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-sky-300 ring-1 ring-white/15 backdrop-blur">
                      MAL {formatScore(item.malScore)}
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-1 flex-col gap-2 p-3">
                  {diaryId ? (
                    <Link
                      to={`/animes/${diaryId}`}
                      className="line-clamp-2 font-display text-sm font-semibold text-zinc-100 hover:text-lilac-300"
                    >
                      {item.title}
                    </Link>
                  ) : (
                    <h3 className="line-clamp-2 font-display text-sm font-semibold text-zinc-100">
                      {item.title}
                    </h3>
                  )}

                  <p className="text-[11px] text-zinc-500">
                    {[typeLabel(item.type), episodesLabel(item.episodes), period]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>

                  {isOwner ? (
                    <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                      <label className="flex items-center gap-1.5 text-xs text-zinc-400">
                        <span>Nota:</span>
                        <select
                          aria-label={`Nota pessoal para ${item.title}`}
                          value={item.score === null ? '' : String(item.score)}
                          onChange={(event) => {
                            const val = event.target.value
                            void handleScoreChange(item, val === '' ? null : Number(val))
                          }}
                          className="h-8 rounded-lg bg-night-950 px-2 text-xs font-semibold text-zinc-100 ring-1 ring-white/12"
                        >
                          <option value="">—</option>
                          {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </label>

                      <button
                        type="button"
                        onClick={() => void handleRemove(item)}
                        aria-label={`Remover ${item.title} dos assistidos`}
                        className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
