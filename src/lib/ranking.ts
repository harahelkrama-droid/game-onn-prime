import type { AnimeListItem } from '../data'

/** Top da galera: só entram animes com pelo menos um voto, ordenados pela média. */
export function topByCrowd(items: AnimeListItem[], limit = 10): AnimeListItem[] {
  return items
    .filter((item) => item.stats.ratingCount > 0 && item.stats.ratingAvg !== null)
    .sort(
      (a, b) =>
        (b.stats.ratingAvg ?? 0) - (a.stats.ratingAvg ?? 0) ||
        b.stats.ratingCount - a.stats.ratingCount ||
        (b.ownerRating ?? -1) - (a.ownerRating ?? -1) ||
        a.title.localeCompare(b.title),
    )
    .slice(0, limit)
}

/** Animes mais pedidos para o próximo vídeo. */
export function topByRequests(items: AnimeListItem[], limit = 5): AnimeListItem[] {
  return items
    .filter((item) => item.stats.requestCount > 0)
    .sort(
      (a, b) =>
        b.stats.requestCount - a.stats.requestCount ||
        (b.stats.ratingAvg ?? 0) - (a.stats.ratingAvg ?? 0) ||
        a.title.localeCompare(b.title),
    )
    .slice(0, limit)
}
