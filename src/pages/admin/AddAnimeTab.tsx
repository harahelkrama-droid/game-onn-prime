import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, ExternalLink, Plus, Search, Sparkles, X } from 'lucide-react'
import { OwnerRatingField, parseOwnerRating } from '../../components/anime/OwnerRatingInput'
import { Button } from '../../components/ui/Button'
import { CoverImage } from '../../components/ui/CoverImage'
import { Skeleton } from '../../components/ui/Feedback'
import { useAnimes } from '../../context/AnimesContext'
import { useToast } from '../../context/ToastContext'
import { cn } from '../../lib/cn'
import {
  episodesLabel,
  formatScore,
  seasonLabel,
  statusLabel,
  typeLabel,
} from '../../lib/format'
import {
  isAbortError,
  jikanToAnimeInput,
  pickCardCoverUrl,
  pickCoverUrl,
  searchAnime,
  type JikanAnime,
} from '../../lib/jikan'
import {
  fallbackQueries,
  getSuggestions,
  hasExactTitle,
  type Suggestion,
} from '../../lib/suggestions'

type SearchState =
  | { status: 'idle' }
  | { status: 'loading'; query: string }
  | {
      status: 'results'
      query: string
      items: JikanAnime[]
      exact: boolean
      suggestions: Suggestion[]
      page: number
      hasNext: boolean
    }
  | { status: 'empty'; query: string; suggestions: Suggestion[]; similar: JikanAnime[] }
  | { status: 'error'; query: string; message: string }

const GRID = 'grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6'

function mergeUnique(current: JikanAnime[], incoming: JikanAnime[]): JikanAnime[] {
  const seen = new Set(current.map((item) => item.mal_id))
  return [...current, ...incoming.filter((item) => !seen.has(item.mal_id))]
}

function animeInfo(item: JikanAnime): string {
  return [
    typeLabel(item.type),
    episodesLabel(item.episodes),
    seasonLabel(item.season, item.year ?? item.aired?.prop?.from?.year ?? null),
  ]
    .filter(Boolean)
    .join(' · ')
}

function ResultCard({
  item,
  selected,
  inList,
  priority = false,
  onSelect,
}: {
  item: JikanAnime
  selected: boolean
  inList: boolean
  priority?: boolean
  onSelect: () => void
}) {
  return (
    <li
      className={cn(
        'flex flex-col overflow-hidden rounded-2xl bg-night-850 ring-1 transition',
        selected ? 'ring-2 ring-gold-400' : 'ring-white/8 hover:ring-white/20',
      )}
    >
      <div className="relative aspect-[2/3] overflow-hidden bg-night-800">
        <CoverImage
          src={pickCardCoverUrl(item.images)}
          alt={`Capa de ${item.title ?? 'anime'}`}
          priority={priority}
          className="h-full w-full object-cover"
        />
        {inList ? (
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-emerald-500/25 px-2 py-0.5 text-[11px] font-semibold text-emerald-200 ring-1 ring-emerald-400/40 backdrop-blur">
            <Check className="size-3" aria-hidden="true" />
            Na lista
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <h3 className="line-clamp-2 font-display text-sm leading-snug font-semibold text-zinc-100">
          {item.title}
        </h3>
        {item.title_english && item.title_english !== item.title ? (
          <p className="line-clamp-1 text-[11px] text-zinc-500">{item.title_english}</p>
        ) : null}
        <p className="text-[11px] text-zinc-500">{animeInfo(item)}</p>

        <div className="mt-auto pt-2">
          <Button
            size="sm"
            fullWidth
            variant={selected ? 'gold' : 'secondary'}
            onClick={onSelect}
            disabled={inList}
          >
            {inList ? 'Já está na lista' : selected ? 'Selecionado' : 'Escolher esse'}
          </Button>
        </div>
      </div>
    </li>
  )
}

function SuggestionChips({
  suggestions,
  onPick,
}: {
  suggestions: Suggestion[]
  onPick: (suggestion: Suggestion) => void
}) {
  if (suggestions.length === 0) return null

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400">
        <Sparkles className="size-3.5 text-lilac-400" aria-hidden="true" />
        Você quis dizer:
      </span>
      {suggestions.map((suggestion) => (
        <button
          key={suggestion.label}
          type="button"
          onClick={() => onPick(suggestion)}
          className="rounded-full bg-lilac-500/15 px-3 py-1.5 text-xs font-semibold text-lilac-200 ring-1 ring-lilac-400/35 transition hover:bg-lilac-500/25"
        >
          {suggestion.label}
        </button>
      ))}
    </div>
  )
}

/** Modal de confirmação: mostra tudo o que veio da API antes de salvar. */
function PreviewDialog({
  item,
  inListId,
  ownerRating,
  onOwnerRatingChange,
  saving,
  onSave,
  onClose,
}: {
  item: JikanAnime
  inListId: string | null
  ownerRating: string
  onOwnerRatingChange: (value: string) => void
  saving: boolean
  onSave: () => void
  onClose: () => void
}) {
  const parsedRating = parseOwnerRating(ownerRating)
  const invalidRating = parsedRating === undefined

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [saving, onClose])

  const info = [
    typeLabel(item.type),
    episodesLabel(item.episodes),
    seasonLabel(item.season, item.year ?? item.aired?.prop?.from?.year ?? null),
    statusLabel(item.status),
  ].filter(Boolean) as string[]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={() => {
        if (!saving) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="preview-dialog-title"
        className="max-h-[90vh] w-full max-w-3xl animate-rise overflow-y-auto rounded-2xl border border-white/12 bg-night-850 p-5 shadow-card sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-lilac-300 uppercase">
              Dados puxados do MyAnimeList
            </p>
            <h2
              id="preview-dialog-title"
              className="mt-1 font-display text-xl font-bold text-zinc-100 sm:text-2xl"
            >
              {item.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/8 hover:text-white"
            aria-label="Fechar"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-[160px_1fr]">
          <CoverImage
            src={pickCoverUrl(item.images)}
            alt={`Capa de ${item.title ?? 'anime'}`}
            priority
            className="mx-auto aspect-[2/3] w-36 rounded-xl object-cover ring-1 ring-white/12 sm:mx-0 sm:w-full"
          />

          <div className="min-w-0 space-y-3">
            {item.title_english && item.title_english !== item.title ? (
              <p className="text-sm text-zinc-400">{item.title_english}</p>
            ) : null}
            {item.title_japanese ? (
              <p className="text-sm text-zinc-500">{item.title_japanese}</p>
            ) : null}

            <ul className="flex flex-wrap gap-1.5">
              {info.map((label) => (
                <li
                  key={label}
                  className="rounded-full bg-white/6 px-2.5 py-1 text-xs font-medium text-zinc-300 ring-1 ring-white/10"
                >
                  {label}
                </li>
              ))}
              <li className="rounded-full bg-sky-400/15 px-2.5 py-1 text-xs font-semibold text-sky-300 ring-1 ring-sky-400/30">
                Nota MAL {formatScore(item.score ?? null)}
              </li>
            </ul>

            {(item.genres ?? []).length > 0 ? (
              <p className="text-xs text-zinc-500">
                Gêneros: {(item.genres ?? []).map((genre) => genre.name).join(', ')}
              </p>
            ) : null}

            <p className="max-h-44 overflow-y-auto text-sm leading-relaxed whitespace-pre-line text-zinc-300">
              {item.synopsis?.trim() || 'A API não forneceu uma sinopse para este anime.'}
            </p>

            {item.url ? (
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-lilac-300 hover:text-lilac-200"
              >
                Conferir no MyAnimeList
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            ) : null}
          </div>
        </div>

        {inListId ? (
          <div className="mt-5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
            Esse anime já está na sua lista.{' '}
            <Link to={`/animes/${inListId}`} className="font-semibold underline underline-offset-2">
              Ver a página dele
            </Link>
            .
          </div>
        ) : (
          <div className="mt-5 rounded-xl bg-white/[0.03] p-4 ring-1 ring-white/8">
            <OwnerRatingField
              id="preview-owner-rating"
              value={ownerRating}
              onChange={onOwnerRatingChange}
              label="Minha nota para esse anime (opcional, 0 a 10)"
            />
          </div>
        )}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button
            onClick={onSave}
            loading={saving}
            disabled={Boolean(inListId) || invalidRating}
            leftIcon={<Plus className="size-4" aria-hidden="true" />}
          >
            Salvar na minha lista
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Aba principal do admin: buscar o anime pelo nome e salvar com os dados da API. */
export function AddAnimeTab() {
  const { byMalId, addAnime } = useAnimes()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [input, setInput] = useState('')
  const [state, setState] = useState<SearchState>({ status: 'idle' })
  const [selected, setSelected] = useState<JikanAnime | null>(null)
  const [ownerRating, setOwnerRating] = useState('')
  const [saving, setSaving] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const lastSearchedRef = useRef('')

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const runSearch = useCallback(
    async (terms: string[], opts: { autoOpenSingle?: boolean } = { autoOpenSingle: true }) => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      const { signal } = controller

      const unique = [...new Set(terms.map((term) => term.trim()).filter(Boolean))]
      if (unique.length === 0) return

      lastSearchedRef.current = unique[0].toLowerCase()
      setSelected(null)
      setState({ status: 'loading', query: unique[0] })

      for (const term of unique) {
        try {
          const page = await searchAnime(term, 1, signal)
          if (signal.aborted) return

          if (page.items.length > 0) {
            const exact = hasExactTitle(page.items, term)
            setState({
              status: 'results',
              query: term,
              items: page.items,
              exact,
              suggestions: exact ? [] : getSuggestions(term),
              page: 1,
              hasNext: page.hasNextPage,
            })
            if (opts.autoOpenSingle && page.items.length === 1) {
              setSelected(page.items[0])
            }
            return
          }
        } catch (error) {
          if (isAbortError(error)) return
          setState({
            status: 'error',
            query: term,
            message: error instanceof Error ? error.message : 'Não foi possível buscar o anime.',
          })
          return
        }
      }

      // nenhum termo devolveu resultado: tenta recortes e mostra sugestões
      const query = unique[0]
      const similar: JikanAnime[] = []
      for (const fallback of fallbackQueries(query)) {
        try {
          const page = await searchAnime(fallback, 1, signal)
          if (signal.aborted) return
          similar.push(...page.items)
        } catch {
          // uma tentativa extra que falhar não impede o resto
        }
      }
      if (signal.aborted) return

      setState({ status: 'empty', query, suggestions: getSuggestions(query), similar })
    },
    [],
  )

  // Busca antecipada automática enquanto digita (debounce 380ms) para já aparecer pronto!
  useEffect(() => {
    const trimmed = input.trim()
    if (trimmed.length < 3) return
    if (trimmed.toLowerCase() === lastSearchedRef.current) return

    const timer = window.setTimeout(() => {
      void runSearch([trimmed], { autoOpenSingle: false })
    }, 380)

    return () => {
      window.clearTimeout(timer)
    }
  }, [input, runSearch])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (input.trim().length < 2) {
      toast('Digite pelo menos 2 letras do nome do anime.', 'info')
      return
    }
    void runSearch([input])
  }

  const handleSuggestion = (suggestion: Suggestion) => {
    setInput(suggestion.label)
    void runSearch(suggestion.terms)
  }

  const handleLoadMore = async () => {
    if (state.status !== 'results' || loadingMore) return
    setLoadingMore(true)
    try {
      const page = await searchAnime(state.query, state.page + 1)
      setState((current) =>
        current.status === 'results'
          ? {
              ...current,
              items: mergeUnique(current.items, page.items),
              page: current.page + 1,
              hasNext: page.hasNextPage,
            }
          : current,
      )
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não foi possível carregar mais.', 'error')
    } finally {
      setLoadingMore(false)
    }
  }

  const handleSave = async () => {
    if (!selected) return
    const parsed = parseOwnerRating(ownerRating)
    if (parsed === undefined) return

    setSaving(true)
    try {
      const created = await addAnime(jikanToAnimeInput(selected), parsed)
      toast(`"${created.title}" entrou na sua lista!`, 'success')
      setSelected(null)
      navigate(`/animes/${created.id}`)
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não foi possível salvar.', 'error')
      setSaving(false)
    }
  }

  const selectedInList = selected ? byMalId.get(selected.mal_id) : undefined

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-zinc-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Digite o nome do anime. Ex.: Frieren"
            aria-label="Nome do anime"
            autoComplete="off"
            className="h-12 w-full rounded-2xl bg-night-900 pr-4 pl-11 text-base text-zinc-100 ring-1 ring-white/12 transition outline-none placeholder:text-zinc-600 focus:ring-2 focus:ring-lilac-400"
          />
        </div>
        <Button type="submit" size="lg" loading={state.status === 'loading'}>
          Buscar
        </Button>
      </form>

      <p className="text-xs text-zinc-500">
        Não é preciso enviar imagem: a capa oficial, a sinopse, a quantidade de episódios e o ano
        vêm direto do MyAnimeList.
      </p>

      {state.status === 'idle' ? (
        <div className="rounded-2xl border border-dashed border-white/12 bg-white/[0.02] px-6 py-12 text-center">
          <p className="font-display text-lg font-semibold text-zinc-200">
            Qual anime você quer adicionar?
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">
            Se existirem vários animes com o mesmo nome, você escolhe qual é o certo antes de
            salvar. Se digitar errado, o site sugere os nomes mais parecidos.
          </p>
        </div>
      ) : null}

      {state.status === 'loading' ? (
        <div className={GRID} aria-hidden="true">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="overflow-hidden rounded-2xl bg-night-850 ring-1 ring-white/6">
              <Skeleton className="aspect-[2/3] rounded-none" />
              <div className="space-y-2 p-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-8 w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {state.status === 'error' ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-400/25 bg-rose-500/8 px-6 py-8 text-center"
        >
          <p className="text-sm text-rose-200">{state.message}</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={() => void runSearch([state.query])}>
            Tentar de novo
          </Button>
        </div>
      ) : null}

      {state.status === 'empty' ? (
        <div className="space-y-6">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-8 text-center">
            <p className="font-display text-lg font-semibold text-zinc-100">
              Não encontramos “{state.query}”
            </p>
            <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">
              Confira se o nome está certo ou tente um dos nomes parecidos abaixo.
            </p>
            {state.suggestions.length > 0 ? (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {state.suggestions.map((suggestion) => (
                  <button
                    key={suggestion.label}
                    type="button"
                    onClick={() => handleSuggestion(suggestion)}
                    className="rounded-full bg-lilac-500/15 px-3.5 py-2 text-sm font-semibold text-lilac-200 ring-1 ring-lilac-400/35 transition hover:bg-lilac-500/25"
                  >
                    {suggestion.label}
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-zinc-500">
                Tente escrever o nome em inglês ou em japonês, como aparece no MyAnimeList.
              </p>
            )}
          </div>

          {state.similar.length > 0 ? (
            <div>
              <h3 className="mb-3 font-display text-lg font-bold text-zinc-100">
                Resultados parecidos
              </h3>
              <ul className={GRID}>
                {state.similar.map((item) => (
                  <ResultCard
                    key={item.mal_id}
                    item={item}
                    selected={selected?.mal_id === item.mal_id}
                    inList={byMalId.has(item.mal_id)}
                    onSelect={() => setSelected(item)}
                  />
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {state.status === 'results' ? (
        <div className="space-y-4">
          <div>
            <h3 className="font-display text-lg font-bold text-zinc-100">
              {state.exact
                ? `Resultados para “${state.query}”`
                : `Nenhum resultado exato para “${state.query}”`}
            </h3>
            {!state.exact ? (
              <>
                <p className="mt-1 text-sm text-zinc-400">
                  Veja os nomes mais parecidos e escolha o certo.
                </p>
                <SuggestionChips suggestions={state.suggestions} onPick={handleSuggestion} />
              </>
            ) : state.items.length > 1 ? (
              <p className="mt-1 text-sm text-zinc-400">
                Encontramos {state.items.length} animes. Escolha qual é o certo antes de salvar.
              </p>
            ) : null}
          </div>

          <ul className={GRID}>
            {state.items.map((item, idx) => (
              <ResultCard
                key={item.mal_id}
                item={item}
                priority={idx < 6}
                selected={selected?.mal_id === item.mal_id}
                inList={byMalId.has(item.mal_id)}
                onSelect={() => setSelected(item)}
              />
            ))}
          </ul>

          {state.hasNext ? (
            <div className="flex justify-center">
              <Button variant="secondary" loading={loadingMore} onClick={() => void handleLoadMore()}>
                Carregar mais resultados
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {selected ? (
        <PreviewDialog
          item={selected}
          inListId={selectedInList?.id ?? null}
          ownerRating={ownerRating}
          onOwnerRatingChange={setOwnerRating}
          saving={saving}
          onSave={() => void handleSave()}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </div>
  )
}
