import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Trash2 } from 'lucide-react'
import { OwnerRatingEditor } from '../../components/anime/OwnerRatingInput'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { CoverImage } from '../../components/ui/CoverImage'
import { EmptyState } from '../../components/ui/Feedback'
import { useAnimes } from '../../context/AnimesContext'
import { useToast } from '../../context/ToastContext'
import type { AnimeListItem } from '../../data'
import { formatScore, seasonLabel, typeLabel } from '../../lib/format'
import { normalizeText } from '../../lib/suggestions'

/** Aba do admin: editar a "Minha nota" e remover animes da lista. */
export function ManageTab() {
  const { items, loading, setOwnerRating, deleteAnime } = useAnimes()
  const { toast } = useToast()
  const [filter, setFilter] = useState('')
  const [pendingDelete, setPendingDelete] = useState<AnimeListItem | null>(null)
  const [deleting, setDeleting] = useState(false)

  const filtered = useMemo(() => {
    const needle = normalizeText(filter)
    if (!needle) return items
    return items.filter((item) =>
      [item.title, item.titleEnglish].some((text) => text && normalizeText(text).includes(needle)),
    )
  }, [items, filter])

  const handleSaveRating = async (anime: AnimeListItem, score: number | null) => {
    try {
      await setOwnerRating(anime.id, score)
      toast(`Minha nota de "${anime.title}" foi salva.`, 'success')
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não foi possível salvar.', 'error')
      throw error
    }
  }

  const handleDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    try {
      await deleteAnime(pendingDelete.id)
      toast(`"${pendingDelete.title}" foi removido da lista.`, 'info')
      setPendingDelete(null)
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não foi possível remover.', 'error')
    } finally {
      setDeleting(false)
    }
  }

  if (loading) {
    return <p className="text-sm text-zinc-400">Carregando a lista…</p>
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title="Nenhum anime na lista"
        description="Use a aba “Adicionar anime” para buscar pelo nome."
      />
    )
  }

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-500"
          aria-hidden="true"
        />
        <input
          type="search"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder="Filtrar a lista…"
          aria-label="Filtrar a lista"
          className="h-10 w-full rounded-xl bg-night-900 pr-3 pl-9 text-sm text-zinc-100 ring-1 ring-white/12 transition outline-none placeholder:text-zinc-600 focus:ring-2 focus:ring-lilac-400"
        />
      </div>

      <ul className="space-y-2">
        {filtered.map((anime) => (
          <li
            key={anime.id}
            className="flex flex-col gap-4 rounded-2xl bg-night-850 p-3 ring-1 ring-white/8 sm:flex-row sm:items-center"
          >
            <Link to={`/animes/${anime.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <CoverImage
                src={anime.coverUrl}
                alt=""
                className="h-16 w-12 shrink-0 rounded-lg object-cover"
              />
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-semibold text-zinc-100 hover:text-white">
                  {anime.title}
                </p>
                <p className="truncate text-xs text-zinc-500">
                  {[
                    typeLabel(anime.type),
                    seasonLabel(anime.season, anime.year),
                    `MAL ${formatScore(anime.malScore)}`,
                    `${anime.stats.ratingCount} votos`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
            </Link>

            <div className="flex flex-wrap items-end gap-3">
              <OwnerRatingEditor
                value={anime.ownerRating}
                onSave={(score) => handleSaveRating(anime, score)}
              />
              <Button
                variant="danger"
                size="md"
                leftIcon={<Trash2 className="size-4" aria-hidden="true" />}
                onClick={() => setPendingDelete(anime)}
                aria-label={`Remover ${anime.title} da lista`}
              >
                Remover
              </Button>
            </div>
          </li>
        ))}
      </ul>

      {filtered.length === 0 ? (
        <p className="py-6 text-center text-sm text-zinc-400">Nenhum anime com esse nome.</p>
      ) : null}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Remover esse anime da lista?"
        description={
          pendingDelete
            ? `"${pendingDelete.title}" será apagado do diário, junto com as notas e os pedidos de vídeo.`
            : ''
        }
        confirmLabel="Remover"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  )
}
