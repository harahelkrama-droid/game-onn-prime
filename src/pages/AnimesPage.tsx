import { useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import { AnimeGrid, AnimeGridSkeleton } from '../components/anime/AnimeGrid'
import { ErrorState } from '../components/ui/Feedback'
import { ShareBar } from '../components/ui/ShareBar'
import { useAnimes } from '../context/AnimesContext'
import { normalizeText } from '../lib/suggestions'
import type { AnimeListItem } from '../data'
import { EmptyDiary } from './HomePage'

type SortKey = 'recent' | 'owner' | 'crowd' | 'requests' | 'title' | 'year'

const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: 'recent', label: 'Mais recentes' },
  { value: 'owner', label: 'Minha nota (maior)' },
  { value: 'crowd', label: 'Nota da galera (maior)' },
  { value: 'requests', label: 'Mais pedidos para vídeo' },
  { value: 'title', label: 'Nome (A–Z)' },
  { value: 'year', label: 'Ano (mais novos)' },
]

const byTitle = (a: AnimeListItem, b: AnimeListItem) => a.title.localeCompare(b.title, 'pt-BR')

const COMPARATORS: Record<SortKey, (a: AnimeListItem, b: AnimeListItem) => number> = {
  recent: (a, b) => b.createdAt.localeCompare(a.createdAt) || byTitle(a, b),
  owner: (a, b) => (b.ownerRating ?? -1) - (a.ownerRating ?? -1) || byTitle(a, b),
  crowd: (a, b) =>
    (b.stats.ratingAvg ?? -1) - (a.stats.ratingAvg ?? -1) ||
    b.stats.ratingCount - a.stats.ratingCount ||
    byTitle(a, b),
  requests: (a, b) => b.stats.requestCount - a.stats.requestCount || byTitle(a, b),
  title: byTitle,
  year: (a, b) => (b.year ?? 0) - (a.year ?? 0) || byTitle(a, b),
}

const SELECT_CLASS =
  'h-10 rounded-xl bg-night-900 px-3 text-sm text-zinc-200 ring-1 ring-white/12 transition outline-none focus:ring-2 focus:ring-lilac-400'

export default function AnimesPage() {
  const { items, loading, error, refresh } = useAnimes()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortKey>('recent')
  const [genre, setGenre] = useState('')

  const genres = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of items) {
      for (const name of item.genres) counts.set(name, (counts.get(name) ?? 0) + 1)
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name]) => name)
  }, [items])

  const filtered = useMemo(() => {
    const needle = normalizeText(query)
    const list = items.filter((item) => {
      if (genre && !item.genres.includes(genre)) return false
      if (!needle) return true
      return [item.title, item.titleEnglish, item.titleJapanese, ...item.genres].some(
        (text) => text && normalizeText(text).includes(needle),
      )
    })
    return [...list].sort(COMPARATORS[sort])
  }, [items, query, sort, genre])

  const hasFilters = query.trim() !== '' || genre !== ''

  return (
    <div className="space-y-6">
      <header className="space-y-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-zinc-100 sm:text-4xl">Minha lista</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {loading
              ? 'Carregando os animes do diário…'
              : `${items.length} ${items.length === 1 ? 'anime' : 'animes'} no diário. Clique em um para ver a sinopse, comentar e dar sua nota.`}
          </p>
        </div>

        {items.length > 0 ? (
          <ShareBar
            title="Minha Lista — Meu Diário de Animes"
            text={`Confira a lista com ${items.length} animes avaliados no Meu Diário de Animes!`}
            url={window.location.href}
            label="Compartilhar esta lista nas redes sociais e com colegas"
          />
        ) : null}
      </header>

      {error ? (
        <ErrorState message={error} onRetry={() => void refresh()} />
      ) : loading ? (
        <AnimeGridSkeleton count={12} />
      ) : items.length === 0 ? (
        <EmptyDiary />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-500"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Filtrar por nome ou gênero…"
                aria-label="Filtrar animes"
                className="h-10 w-full rounded-xl bg-night-900 pr-9 pl-9 text-sm text-zinc-100 ring-1 ring-white/12 transition outline-none placeholder:text-zinc-600 focus:ring-2 focus:ring-lilac-400"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-zinc-500 hover:text-zinc-200"
                  aria-label="Limpar filtro"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
              aria-label="Ordenar por"
              className={SELECT_CLASS}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <select
              value={genre}
              onChange={(event) => setGenre(event.target.value)}
              aria-label="Filtrar por gênero"
              className={SELECT_CLASS}
            >
              <option value="">Todos os gêneros</option>
              {genres.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          {filtered.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/12 px-6 py-12 text-center text-sm text-zinc-400">
              Nenhum anime encontrado com esses filtros.
              {hasFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setGenre('')
                  }}
                  className="ml-2 font-semibold text-lilac-300 underline underline-offset-2 hover:text-lilac-200"
                >
                  Limpar filtros
                </button>
              ) : null}
            </p>
          ) : (
            <AnimeGrid animes={filtered} />
          )}
        </>
      )}
    </div>
  )
}
