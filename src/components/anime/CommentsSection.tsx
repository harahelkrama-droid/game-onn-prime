import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { LogIn, MessageSquare, Send, Trash2 } from 'lucide-react'
import { useAnimes } from '../../context/AnimesContext'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import type { AnimeComment } from '../../data'
import { formatDate, pluralize } from '../../lib/format'
import { Button } from '../ui/Button'

interface CommentsSectionProps {
  animeId: string
  loginUrl: string
}

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] ?? '')
      .join('')
      .toUpperCase() || '?'
  )
}

/** Seção de comentários aberta para leitura pública; comentar exige login. */
export function CommentsSection({ animeId, loginUrl }: CommentsSectionProps) {
  const { client, refresh } = useAnimes()
  const { user, isAdmin } = useAuth()
  const { toast } = useToast()

  const [comments, setComments] = useState<AnimeComment[]>([])
  const [loading, setLoading] = useState(true)
  const [body, setBody] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const list = await client.listComments(animeId)
      setComments(list)
    } catch {
      setComments([])
    } finally {
      setLoading(false)
    }
  }, [client, animeId])

  useEffect(() => {
    void load()
  }, [load])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!user) return
    if (!body.trim()) {
      toast('Escreva seu comentário antes de publicar.', 'info')
      return
    }
    setSubmitting(true)
    try {
      const created = await client.addComment(user, animeId, body)
      setComments((prev) => [created, ...prev])
      setBody('')
      toast('Comentário publicado!', 'success')
      void refresh()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não foi possível comentar.', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (commentId: string) => {
    if (!user) return
    setDeletingId(commentId)
    try {
      await client.deleteComment(commentId, user.id, isAdmin)
      setComments((prev) => prev.filter((item) => item.id !== commentId))
      toast('Comentário removido.', 'info')
      void refresh()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não foi possível remover o comentário.', 'error')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section
      aria-labelledby="comments-heading"
      className="rounded-2xl bg-night-850 p-5 ring-1 ring-white/8 sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2
          id="comments-heading"
          className="flex items-center gap-2 font-display text-lg font-bold text-zinc-100"
        >
          <MessageSquare className="size-5 text-lilac-400" aria-hidden="true" />
          Comentários da galera
        </h2>
        <span className="text-xs text-zinc-500">
          {comments.length} {pluralize(comments.length, 'comentário', 'comentários')}
        </span>
      </div>

      {user ? (
        <form onSubmit={(event) => void handleSubmit(event)} className="mb-6 space-y-3">
          <label htmlFor="comment-body" className="sr-only">
            Deixe seu comentário sobre o anime
          </label>
          <textarea
            id="comment-body"
            rows={3}
            maxLength={1000}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="O que você achou desse anime? Conte para a galera (sem spoilers pesados!)…"
            className="w-full resize-y rounded-xl bg-night-950 p-3.5 text-sm text-zinc-100 ring-1 ring-white/12 transition outline-none placeholder:text-zinc-600 focus:ring-2 focus:ring-lilac-400"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-zinc-500">{body.length}/1000</span>
            <Button
              type="submit"
              loading={submitting}
              disabled={!body.trim()}
              leftIcon={<Send className="size-4" aria-hidden="true" />}
            >
              Comentar
            </Button>
          </div>
        </form>
      ) : (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/[0.03] p-4 ring-1 ring-white/8">
          <p className="text-sm text-zinc-400">
            Entre na sua conta para deixar um comentário sobre este anime.
          </p>
          <Link to={loginUrl}>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<LogIn className="size-4" aria-hidden="true" />}
            >
              Entrar para comentar
            </Button>
          </Link>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-zinc-500">Carregando comentários…</p>
      ) : comments.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-zinc-500">
          Ainda não há comentários. Seja a primeira pessoa a comentar!
        </p>
      ) : (
        <ul className="space-y-3">
          {comments.map((comment) => {
            const canDelete = Boolean(user && (user.id === comment.userId || isAdmin))
            return (
              <li
                key={comment.id}
                className="rounded-xl bg-night-900/80 p-4 ring-1 ring-white/8"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    {comment.authorAvatar ? (
                      <img
                        src={comment.authorAvatar}
                        alt=""
                        className="size-8 rounded-full object-cover ring-1 ring-white/15"
                      />
                    ) : (
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-lilac-500/20 text-xs font-bold text-lilac-200 ring-1 ring-lilac-400/30">
                        {initials(comment.authorName)}
                      </span>
                    )}
                    <div>
                      <Link
                        to={`/lista/${comment.userId}`}
                        className="text-sm font-semibold text-zinc-100 hover:text-lilac-300 hover:underline"
                        title="Ver animes assistidos por esta pessoa"
                      >
                        {comment.authorName}
                      </Link>
                      <p className="text-[11px] text-zinc-500">{formatDate(comment.createdAt)}</p>
                    </div>
                  </div>

                  {canDelete ? (
                    <button
                      type="button"
                      onClick={() => void handleDelete(comment.id)}
                      disabled={deletingId === comment.id}
                      aria-label="Apagar comentário"
                      className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-300 disabled:opacity-50"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                <p className="mt-2.5 text-sm leading-relaxed whitespace-pre-line text-zinc-200">
                  {comment.body}
                </p>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
