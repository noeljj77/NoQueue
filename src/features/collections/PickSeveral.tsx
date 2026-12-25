import { Check, Search, X } from 'lucide-react'
import { useState } from 'react'
import { Spines } from '@/components/feedback/ShelfLoader'
import { Poster } from '@/components/media/Poster'
import { TitlePair } from '@/components/media/TitlePair'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/responsive-dialog'
import { titleMatches } from '@/features/library/libraryFilters'
import type { LibraryEntry } from '@/features/library/queries'
import { kindLabel } from '@/lib/format'
import { cn } from '@/lib/utils'

/**
 * Every library title that fits a collection, as a list to tick through, added
 * together in one go. Ticks stay while the list is filtered.
 */
export function PickSeveral({
  collectionName,
  entries,
  busy,
  onAdd,
  onClose,
}: {
  collectionName: string
  entries: LibraryEntry[]
  busy: boolean
  onAdd: (picked: LibraryEntry[]) => void
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const shown = entries.filter((e) => titleMatches(e.media, q))
  const allShownPicked = shown.length > 0 && shown.every((e) => picked.has(e.id))

  function toggle(id: string) {
    const next = new Set(picked)
    if (!next.delete(id)) next.add(id)
    setPicked(next)
  }

  function toggleShown() {
    const next = new Set(picked)
    for (const e of shown) {
      if (allShownPicked) next.delete(e.id)
      else next.add(e.id)
    }
    setPicked(next)
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      {/* A column: only the list scrolls, between the filter and the footer. */}
      <DialogContent className="flex max-h-[min(88dvh,46rem)] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>From your library</DialogTitle>
          <DialogDescription>
            {entries.length === 1
              ? `1 title fits “${collectionName}”.`
              : `${entries.length} titles fit “${collectionName}”.`}{' '}
            Tick the ones to add.
          </DialogDescription>
        </DialogHeader>

        <div className="flex shrink-0 items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              aria-hidden
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            />
            <Input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filter"
              aria-label="Filter these titles"
              className="pl-9"
            />
            {q && (
              <button
                type="button"
                onClick={() => setQ('')}
                aria-label="Clear filter"
                className="text-muted-foreground absolute top-1/2 right-2 -translate-y-1/2 rounded p-1"
              >
                <X aria-hidden className="size-4" />
              </button>
            )}
          </div>
          <Button variant="ghost" size="sm" disabled={shown.length === 0} onClick={toggleShown}>
            {allShownPicked ? 'Clear' : 'Select all'}
          </Button>
        </div>

        <ul
          aria-label="Titles to add"
          // On phones the sheet scrolls its middle itself; on laptops only the list scrolls.
          className="-mx-1 px-1 sm:min-h-0 sm:flex-1 sm:overflow-y-auto sm:overscroll-contain"
        >
          {shown.length === 0 ? (
            <li className="text-muted-foreground py-8 text-center text-sm">No titles match.</li>
          ) : (
            shown.map((entry) => {
              const on = picked.has(entry.id)
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggle(entry.id)}
                    className={cn(
                      'hover:bg-secondary flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors',
                      on && 'bg-secondary/60',
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'grid size-5 shrink-0 place-items-center rounded-full border transition-colors',
                        on
                          ? 'bg-primary border-primary text-primary-foreground'
                          : 'border-muted-foreground/50',
                      )}
                    >
                      {on && <Check className="size-3.5" strokeWidth={3} />}
                    </span>
                    <Poster
                      media={entry.media}
                      fallbackTitle={false}
                      className="w-9 shrink-0 rounded-md"
                    />
                    <span className="min-w-0 flex-1">
                      <TitlePair media={entry.media} size="sm" truncate />
                      <span className="text-muted-foreground block text-xs">
                        {[entry.media.releaseYear, kindLabel(entry.media)]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })
          )}
        </ul>

        <DialogFooter className="static shrink-0">
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={picked.size === 0 || busy}
            // In the list's order, so the collection keeps it.
            onClick={() => onAdd(entries.filter((e) => picked.has(e.id)))}
          >
            {busy && <Spines />}
            {picked.size > 0 ? `Add ${picked.size}` : 'Add'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
