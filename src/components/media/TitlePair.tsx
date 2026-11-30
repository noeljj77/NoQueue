import { cn } from '@/lib/utils'
import type { MediaSummary } from '@/types/media'

type Size = 'sm' | 'md' | 'lg' | 'xl'

const titleSize: Record<Size, string> = {
  sm: 'text-[0.9375rem] leading-snug',
  md: 'text-lg leading-snug',
  lg: 'text-2xl leading-tight sm:text-3xl',
  xl: 'text-3xl leading-[1.05] sm:text-5xl lg:text-6xl',
}

const originalSize: Record<Size, string> = {
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-base',
  xl: 'text-lg sm:text-xl',
}

interface TitlePairProps {
  media: Pick<MediaSummary, 'title' | 'originalTitle' | 'originalLanguage'>
  size?: Size
  as?: 'h1' | 'h2' | 'h3' | 'p'
  className?: string
  /** Truncate both lines (cards). */
  truncate?: boolean
}

/**
 * The "credit pair": the title in the display face, its original-script title
 * beneath in UI type — every language set as an equal.
 */
export function TitlePair({
  media,
  size = 'md',
  as: Heading = 'h3',
  className,
  truncate,
}: TitlePairProps) {
  const showOriginal =
    media.originalTitle != null &&
    media.originalTitle.trim() !== '' &&
    media.originalTitle.trim() !== media.title.trim()

  return (
    <div className={cn('min-w-0', className)}>
      <Heading
        className={cn(
          'font-display text-foreground',
          titleSize[size],
          // Long single words ("Thondimuthalum") wrap instead of overflowing.
          truncate ? 'truncate' : '[overflow-wrap:anywhere] hyphens-auto',
        )}
      >
        {media.title}
      </Heading>
      {showOriginal && (
        <p
          lang={media.originalLanguage ?? undefined}
          className={cn(
            'text-muted-foreground mt-0.5',
            originalSize[size],
            truncate ? 'truncate' : '[overflow-wrap:anywhere]',
          )}
        >
          {media.originalTitle}
        </p>
      )}
    </div>
  )
}
