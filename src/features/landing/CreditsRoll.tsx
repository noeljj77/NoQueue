import { Pause, Play } from 'lucide-react'
import { useState } from 'react'
import { sampleLibrary } from '@/dev/fixtures'
import { episodePosition } from '@/lib/format'
import { statusMeta } from '@/lib/status'
import { cn } from '@/lib/utils'
import type { LibraryEntrySummary } from '@/types/media'

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })

/**
 * A watch diary set as film end credits: role column (status, date) right-
 * aligned against a centre gutter, names (credit pairs) left-aligned. Rolls
 * slowly upward; pausable, and static under reduced motion.
 */
export function CreditsRoll() {
  const [paused, setPaused] = useState(false)
  const entries = sampleLibrary

  return (
    <div className="relative">
      <div
        className="relative h-[21rem] overflow-hidden sm:h-[26rem]"
        style={{
          maskImage: 'linear-gradient(to bottom, transparent, black 18%, black 78%, transparent)',
        }}
      >
        <div
          className={cn(
            'credits-track motion-reduce:animate-none',
            paused && '[animation-play-state:paused]',
          )}
        >
          {/* Two copies make the loop seamless; the second is hidden from AT. */}
          <CreditsList entries={entries} />
          <CreditsList entries={entries} hidden />
        </div>
      </div>

      <div className="text-muted-foreground mt-4 flex items-center justify-center gap-3 text-xs">
        <span>A sample diary</span>
        <span aria-hidden className="motion-reduce:hidden">
          ·
        </span>
        <button
          type="button"
          onClick={() => setPaused((value) => !value)}
          className="hover:bg-accent hover:text-foreground inline-flex h-9 items-center gap-1.5 rounded-full px-3 motion-reduce:hidden"
        >
          {paused ? (
            <Play aria-hidden className="size-3.5" />
          ) : (
            <Pause aria-hidden className="size-3.5" />
          )}
          {paused ? 'Roll credits' : 'Pause credits'}
        </button>
      </div>
    </div>
  )
}

function CreditsList({ entries, hidden }: { entries: LibraryEntrySummary[]; hidden?: boolean }) {
  return (
    <ol aria-hidden={hidden || undefined} aria-label={hidden ? undefined : 'Sample watch diary'}>
      {entries.map((entry) => {
        const { label, tone } = statusMeta[entry.status]
        const position = entry.status === 'watching' ? episodePosition(entry.progress) : null
        const { media } = entry
        const showOriginal = media.originalTitle && media.originalTitle !== media.title
        return (
          <li
            key={entry.id}
            className="grid grid-cols-[1fr_1.5rem_1.5fr] items-baseline py-5 sm:grid-cols-[1fr_3rem_1fr] sm:py-6"
          >
            <div className="pt-1 text-right">
              <p className={cn('text-xs font-semibold tracking-[0.14em] uppercase', tone)}>
                {label}
              </p>
              <p className="text-muted-foreground mt-1 text-xs tabular-nums">
                {position ?? dateFormat.format(new Date(entry.updatedAt))}
              </p>
            </div>
            <span aria-hidden className="text-muted-foreground/50 justify-self-center">
              ·
            </span>
            <div className="min-w-0 text-left">
              <p className="font-display text-xl leading-tight sm:text-2xl">{media.title}</p>
              {showOriginal && (
                <p
                  lang={media.originalLanguage ?? undefined}
                  className="text-muted-foreground mt-0.5 text-sm"
                >
                  {media.originalTitle}
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
