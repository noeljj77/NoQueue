import { Heart } from 'lucide-react'
import { Link } from 'react-router'
import { Poster } from '@/components/media/Poster'
import { ProgressFilament } from '@/components/media/ProgressFilament'
import { StatusBadge } from '@/components/media/StatusBadge'
import { TitlePair } from '@/components/media/TitlePair'
import { episodePosition, kindLabel, languageName } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { LibraryEntrySummary } from '@/types/media'

interface MediaRowProps {
  entry: LibraryEntrySummary
  showRating?: boolean
  className?: string
}

/** Compact list row for library and history lists. */
export function MediaRow({ entry, showRating = true, className }: MediaRowProps) {
  const { media } = entry
  const meta = [media.releaseYear, kindLabel(media), languageName(media.originalLanguage)]
    .filter(Boolean)
    .join(' · ')

  return (
    <article
      className={cn(
        'group/row hover:bg-accent/60 focus-within:bg-accent/60 relative grid grid-cols-[3rem_1fr_auto] items-center gap-4 rounded-xl px-3 py-2.5 transition-colors',
        className,
      )}
    >
      <Poster media={media} fallbackTitle={false} className="rounded-md shadow-none" />
      <div className="min-w-0 space-y-1">
        <Link
          to={`/title/${media.id}`}
          className="block rounded-sm after:absolute after:inset-0 after:content-['']"
        >
          <TitlePair media={media} size="sm" as="h3" truncate />
        </Link>
        <p className="text-muted-foreground truncate text-xs">{meta}</p>
        {entry.progress &&
          entry.status === 'watching' &&
          (entry.progress.watched > 0 ? (
            <ProgressFilament progress={entry.progress} className="max-w-xs pt-0.5" />
          ) : (
            <p className="text-foreground text-xs font-medium tabular-nums">
              {episodePosition(entry.progress)}
            </p>
          ))}
      </div>
      <div className="flex flex-col items-end gap-1.5">
        <StatusBadge status={entry.status} />
        <div className="text-muted-foreground flex items-center gap-2 text-xs tabular-nums">
          {showRating && entry.rating != null && (
            <span>
              <span className="text-foreground font-medium">{entry.rating}</span>/10
            </span>
          )}
          {entry.isFavorite && (
            <>
              <Heart aria-hidden className="text-favorite size-3.5 fill-current" />
              <span className="sr-only">Favourite</span>
            </>
          )}
        </div>
      </div>
    </article>
  )
}
