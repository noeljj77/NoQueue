import { useState } from 'react'
import { hueFromString } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { MediaSummary } from '@/types/media'

interface PosterProps {
  media: Pick<MediaSummary, 'title' | 'originalTitle' | 'originalLanguage' | 'posterUrl'>
  className?: string
  /** Eager-load posters in the first viewport. */
  priority?: boolean
  sizes?: string
  /**
   * Set the title on the fallback poster. Turn off where the title is already
   * printed next to the poster, so it never appears twice.
   */
  fallbackTitle?: boolean
}

/**
 * 2:3 poster with a stable box (no layout shift), a shimmer while loading and a
 * typeset fallback when there is no image or it fails.
 */
export function Poster({ media, className, priority, sizes, fallbackTitle = true }: PosterProps) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(
    media.posterUrl ? 'loading' : 'error',
  )

  return (
    <div
      className={cn(
        'bg-muted shadow-poster @container relative aspect-[2/3] w-full overflow-hidden rounded-lg',
        className,
      )}
    >
      {status !== 'error' && media.posterUrl && (
        <img
          src={media.posterUrl}
          alt=""
          sizes={sizes}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('error')}
          className={cn(
            'ease-out-expo absolute inset-0 size-full object-cover transition-opacity duration-500',
            status === 'loaded' ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}
      {status === 'loading' && (
        <div aria-hidden className="bg-muted absolute inset-0 animate-pulse" />
      )}
      {status === 'error' && <FallbackPoster media={media} withTitle={fallbackTitle} />}
    </div>
  )
}

function FallbackPoster({ media, withTitle }: { media: PosterProps['media']; withTitle: boolean }) {
  const hue = hueFromString(media.title)
  const original =
    media.originalTitle && media.originalTitle !== media.title ? media.originalTitle : null
  const initial = Array.from(media.title.trim())[0] ?? ''

  return (
    <div
      aria-hidden
      className="absolute inset-0 flex flex-col justify-end p-[9%]"
      style={{
        backgroundColor: `oklch(0.3 0.055 ${hue})`,
        backgroundImage: `radial-gradient(130% 60% at 50% 0%, oklch(from var(--primary) l c h / 0.22), transparent 70%), linear-gradient(to top, oklch(0.14 0.03 ${hue} / 0.85), transparent 65%)`,
      }}
    >
      {/* Narrow posters, or posters whose title is printed beside them: one large initial. */}
      <span
        className={cn(
          'font-display absolute inset-0 grid place-items-center text-[52cqi] leading-none text-[oklch(0.95_0.02_80/0.22)]',
          withTitle && '@[6rem]:hidden',
        )}
      >
        {initial}
      </span>
      {withTitle && (
        <div className="hidden @[6rem]:block">
          <p className="font-display text-[clamp(0.8rem,12cqi,1.75rem)] leading-[1.05] [overflow-wrap:anywhere] text-[oklch(0.95_0.02_80)]">
            {media.title}
          </p>
          {original && (
            <p
              lang={media.originalLanguage ?? undefined}
              className="mt-1.5 hidden text-xs leading-snug text-[oklch(0.86_0.03_80)] @[7.5rem]:block"
            >
              {original}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
