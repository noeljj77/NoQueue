import { Heart } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Poster } from '@/components/media/Poster'
import { ProgressFilament } from '@/components/media/ProgressFilament'
import { StatusBadge } from '@/components/media/StatusBadge'
import { TitlePair } from '@/components/media/TitlePair'
import { episodePosition, kindLabel } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { LibraryStatus, EpisodeProgress, MediaSummary } from '@/types/media'

interface PosterCardProps {
  media: MediaSummary
  status?: LibraryStatus
  isFavorite?: boolean
  progress?: EpisodeProgress | null
  /** Pass only when the viewer has ratings enabled. */
  rating?: number | null
  priority?: boolean
  /** Extra line under the meta, e.g. the catalogue source. */
  note?: ReactNode
  className?: string
}

export function PosterCard({
  media,
  status,
  isFavorite,
  progress,
  rating,
  priority,
  note,
  className,
}: PosterCardProps) {
  const meta = [media.releaseYear, kindLabel(media), rating != null ? `${rating}/10` : null]
    .filter(Boolean)
    .join(' · ')

  return (
    <article className={cn('group/card relative min-w-0', className)}>
      <div className="ease-out-expo relative transition-transform duration-300 group-focus-within/card:-translate-y-1 group-hover/card:-translate-y-1">
        <Poster
          media={media}
          priority={priority}
          fallbackTitle={false}
          className="group-hover/card:shadow-poster-lift transition-shadow duration-300"
        />
        {/* Tungsten lamp: warm light falls on the lit card. */}
        <div
          aria-hidden
          className="lamp pointer-events-none absolute inset-0 rounded-lg opacity-0 transition-opacity duration-300 group-focus-within/card:opacity-100 group-hover/card:opacity-100"
        />
        {isFavorite && (
          <span className="bg-background/80 text-favorite absolute top-2 right-2 grid size-7 place-items-center rounded-full backdrop-blur-sm">
            <Heart aria-hidden className="size-3.5 fill-current" />
            <span className="sr-only">Favourite</span>
          </span>
        )}
      </div>

      <div className="mt-3 space-y-1">
        <Link
          to={`/title/${media.id}`}
          className="block rounded-sm outline-offset-4 after:absolute after:inset-0 after:content-['']"
        >
          <TitlePair media={media} size="sm" as="h3" truncate />
        </Link>
        <p className="text-muted-foreground truncate text-xs">{meta}</p>
        {note}
        {status && <StatusBadge status={status} />}
        {progress &&
          (progress.watched > 0 ? (
            <div className="space-y-1.5 pt-0.5">
              <p aria-hidden className="text-muted-foreground text-xs tabular-nums">
                {progress.total != null
                  ? `${progress.watched} of ${progress.total} episodes`
                  : `${progress.watched} episodes`}
              </p>
              <ProgressFilament progress={progress} bare />
            </div>
          ) : (
            // No episodes logged yet: show where they are, not an empty bar.
            episodePosition(progress) && (
              <p className="text-muted-foreground text-xs tabular-nums">
                {episodePosition(progress)}
              </p>
            )
          ))}
      </div>
    </article>
  )
}
