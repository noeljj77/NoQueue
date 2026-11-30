import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'
import type { MediaSummary } from '@/types/media'
import type { ProfileEntry } from './audience'
import { SECTION_LABELS } from './layout'
import { buildShelf, SHELF_KINDS, type ShelfKind } from './shelf'

const FIRST = 24

/** Everything completed that this viewer may see, browsable by type and language. */
export function LibraryShelf({
  entries,
  wall,
  renderTitle,
}: {
  entries: ProfileEntry[]
  wall: boolean
  renderTitle: (media: MediaSummary) => ReactNode
}) {
  const [kind, setKind] = useState<ShelfKind>('all')
  const [language, setLanguage] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)
  const shelf = buildShelf(entries, kind, language)
  if (shelf.languages.length === 0 && shelf.counts.all === 0) return null
  const shown = expanded ? shelf.entries : shelf.entries.slice(0, FIRST)

  return (
    <section aria-labelledby="sec-library" className="space-y-5">
      <h2 id="sec-library" className="font-display text-2xl">
        {SECTION_LABELS.recently_completed}
      </h2>
      <div className="flex flex-wrap items-center gap-3">
        <ToggleGroup
          type="single"
          aria-label="Type"
          value={kind}
          onValueChange={(next) => next && setKind(next as ShelfKind)}
          className="bg-secondary flex-wrap rounded-xl p-1"
        >
          {SHELF_KINDS.map(({ value, label }) => (
            <ToggleGroupItem
              key={value}
              value={value}
              className="data-[state=on]:bg-background data-[state=on]:text-foreground h-9 gap-1.5 rounded-lg px-3 text-sm data-[state=on]:shadow-sm"
            >
              {label}
              <span className="tabular-nums opacity-80">{shelf.counts[value]}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {shelf.languages.length > 1 && (
          <NativeSelect
            aria-label="Language"
            value={language ?? ''}
            onChange={(e) => setLanguage(e.target.value || null)}
            className="w-44"
          >
            <option value="">All languages</option>
            {shelf.languages.map((l) => (
              <option key={l.code} value={l.code}>
                {`${l.name} (${l.count})`}
              </option>
            ))}
          </NativeSelect>
        )}
      </div>
      {shown.length === 0 ? (
        <p className="text-muted-foreground py-6 text-sm">Nothing here with these filters.</p>
      ) : (
        <ul
          className={cn(
            'grid',
            wall
              ? 'grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8'
              : 'grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-4 lg:grid-cols-6',
          )}
        >
          {shown.map((entry) => (
            <li key={entry.id}>{renderTitle(entry.media)}</li>
          ))}
        </ul>
      )}
      {shelf.entries.length > shown.length && (
        <Button variant="outline" onClick={() => setExpanded(true)}>
          Show all {shelf.entries.length}
        </Button>
      )}
    </section>
  )
}
