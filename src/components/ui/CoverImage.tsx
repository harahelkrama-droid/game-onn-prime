import { useEffect, useState } from 'react'
import { cn } from '../../lib/cn'

interface CoverImageProps {
  src: string | null | undefined
  alt: string
  className?: string
}

/** Capa do anime com um substituto elegante quando a imagem falha ou não existe. */
export function CoverImage({ src, alt, className }: CoverImageProps) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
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
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  )
}
