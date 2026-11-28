import { Eye } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { EntryRow } from '@/features/library/entry'
import { formatDate } from '@/lib/format'

/** The signed-in user's own dates and notes for this title. Spoiler notes stay hidden until revealed. */
export function YourEntry({ entry }: { entry: EntryRow }) {
  const [revealed, setRevealed] = useState(false)
  const started = formatDate(entry.started_at)
  const finished = formatDate(entry.completed_at)
  const position =
    entry.current_episode_number != null
      ? [
          entry.current_season_number != null ? `Season ${entry.current_season_number}` : null,
          `Episode ${entry.current_episode_number}`,
        ]
          .filter(Boolean)
          .join(', ')
      : null
  const facts = [
    started && `Started ${started}`,
    finished && `Finished ${finished}`,
    position && `Up to ${position}`,
  ].filter(Boolean)

  if (facts.length === 0 && !entry.review) return null

  return (
    <section aria-labelledby="your-entry-heading" className="space-y-3">
      <h2 id="your-entry-heading" className="font-display text-2xl">
        Your notes
      </h2>
      {facts.length > 0 && (
        <p className="text-muted-foreground text-sm tabular-nums">{facts.join(' · ')}</p>
      )}
      {entry.review &&
        (entry.review_has_spoilers && !revealed ? (
          <Button variant="outline" onClick={() => setRevealed(true)}>
            <Eye data-icon="inline-start" aria-hidden />
            Show notes (contains spoilers)
          </Button>
        ) : (
          <p className="max-w-[65ch] leading-relaxed whitespace-pre-line">{entry.review}</p>
        ))}
    </section>
  )
}
