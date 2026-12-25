import { Eye } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { EntryRow } from '@/features/library/entry'

/** The signed-in user's own notes for this title. Spoiler notes stay hidden until revealed. */
export function YourEntry({ entry }: { entry: EntryRow }) {
  const [revealed, setRevealed] = useState(false)
  if (!entry.review) return null

  return (
    <section aria-labelledby="your-entry-heading" className="space-y-3">
      <h2 id="your-entry-heading" className="section-label">
        Your notes
      </h2>
      {entry.review_has_spoilers && !revealed ? (
        <Button variant="outline" onClick={() => setRevealed(true)}>
          <Eye data-icon="inline-start" aria-hidden />
          Show notes (contains spoilers)
        </Button>
      ) : (
        <p className="max-w-[65ch] leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">
          {entry.review}
        </p>
      )}
    </section>
  )
}
