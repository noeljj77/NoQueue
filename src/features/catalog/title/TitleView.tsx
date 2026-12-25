import type { ReactNode } from 'react'
import { useTitleBand } from '@/components/layout/useTitleBand'
import { Facts } from '@/components/media/Facts'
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

/** Shared layout for a title: a band in its colour, credit pair, overview, then detail sections. */
export function TitleView({
  media,
  facts,
  tagline,
  action,
  aside,
  children,
  footer,
}: TitleViewProps) {
  const band = useTitleBand<HTMLElement>(media.title)
  return (
    <div className="space-y-12">
      <section
        ref={band}
        aria-label="Title"
        className="grid grid-cols-[7.5rem_1fr] items-end gap-5 pt-4 sm:grid-cols-[11rem_1fr] sm:gap-8 lg:pt-2"
      >
        <Poster media={media} priority fallbackTitle={false} />
        <div className="min-w-0 space-y-4 pb-1">
          <TitlePair media={media} size="xl" as="h1" />
          <Facts className="text-muted-foreground text-sm" items={facts} />
          {action}
        </div>
      </section>

      <div className="grid gap-10 lg:grid-cols-[1fr_18rem]">
        <div className="min-w-0 space-y-8">
          <div className="space-y-5">
            {tagline && <p className="text-muted-foreground text-xl">{tagline}</p>}
            {media.overview ? (
              <p className="max-w-[65ch] text-lg leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">
                {media.overview}
              </p>
            ) : (
              <p className="text-muted-foreground">No description yet.</p>
            )}
            {media.genres && media.genres.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Genres">
                {media.genres.map((genre) => (
                  <li
                    key={genre}
                    className="bg-card text-muted-foreground rounded-full px-3 py-1 text-sm"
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
