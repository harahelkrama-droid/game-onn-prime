import { useEffect, useState } from 'react'
import { cn } from '../../lib/cn'

interface CoverImageProps {
  src: string | null | undefined
  alt: string
  className?: string
  /** use true nos primeiros cards visíveis ou na capa em destaque para puxar imediatamente */
  priority?: boolean
}

/** Capa do anime com shimmer enquanto baixa e substituto elegante quando falha. */
export function CoverImage({ src, alt, className, priority = false }: CoverImageProps) {
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    setFailed(false)
    setLoaded(false)
  }, [src])

  if (!src || failed) {
    const initials = alt
      .replace(/^capa d[eo]\s+/i, '')
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0] ?? '')
      .join('')
      .toUpperCase()

    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          'flex items-center justify-center bg-gradient-to-br from-lilac-600/40 via-night-800 to-sakura-600/30',
          className,
        )}
      >
        <span className="font-display text-3xl font-bold text-white/35">{initials}</span>
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={cn(
        !loaded && 'bg-night-800 animate-pulse',
        className,
      )}
    />
  )
}
