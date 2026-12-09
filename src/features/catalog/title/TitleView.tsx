import type { ReactNode } from 'react'
import { BackdropHero } from '@/components/media/BackdropHero'
import { Poster } from '@/components/media/Poster'
import { TitlePair } from '@/components/media/TitlePair'
import type { MediaSummary } from '@/types/media'
import { ShelfLoader } from '@/components/feedback/ShelfLoader'

interface TitleViewProps {
  media: MediaSummary
  facts: (string | number | null | undefined)[]
  tagline?: string | null
  /** Library action under the title. */
  action?: ReactNode
  /** Credits, source link, attribution. */
  aside?: ReactNode
  /** Below the overview, e.g. the episode guide. */
  children?: ReactNode
  /** Full width under everything, e.g. related titles. */
  footer?: ReactNode
}

/** Shared layout for a title: backdrop hero, credit pair, overview, then detail sections. */
export function TitleView({
  media,
  facts,
  tagline,
  action,
  aside,
  children,
  footer,
}: TitleViewProps) {
  return (
    <div className="space-y-10">
      <BackdropHero
        seed={media.title}
        backdropUrl={media.backdropUrl}
        className="-mx-4 -mt-3 sm:mx-0 sm:mt-0"
      >
        <div className="grid min-h-[22rem] grid-cols-[7.5rem_1fr] items-end gap-5 p-5 sm:grid-cols-[11rem_1fr] sm:gap-8 sm:p-8 lg:min-h-[26rem]">
          <Poster media={media} priority fallbackTitle={false} />
          <div className="min-w-0 space-y-4 pb-1">
            <TitlePair media={media} size="xl" as="h1" />
            <p className="text-muted-foreground text-sm">{facts.filter(Boolean).join(' · ')}</p>
            {action}
          </div>
        </div>
      </BackdropHero>

      <div className="grid gap-10 lg:grid-cols-[1fr_18rem]">
        <div className="min-w-0 space-y-8">
          <div className="space-y-5">
            {tagline && <p className="font-display text-muted-foreground text-xl">{tagline}</p>}
            {media.overview ? (
              <p className="max-w-[65ch] text-lg leading-relaxed">{media.overview}</p>
            ) : (
              <p className="text-muted-foreground">No description yet.</p>
            )}
            {media.genres && media.genres.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Genres">
                {media.genres.map((genre) => (
                  <li
                    key={genre}
                    className="text-muted-foreground rounded-full border px-3 py-1 text-sm"
                  >
                    {genre}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {children}
        </div>
        {aside && <aside className="space-y-6 self-start">{aside}</aside>}
      </div>
      {footer}
    </div>
  )
}

export function TitleSkeleton() {
  return <ShelfLoader label="Finding the title…" className="min-h-[50dvh]" />
}
