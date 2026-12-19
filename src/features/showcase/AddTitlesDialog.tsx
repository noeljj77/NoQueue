import { fitsTopic, readTopic } from '@catalog/vibes'
import { Check, Search } from 'lucide-react'
import { useState } from 'react'
import { Poster } from '@/components/media/Poster'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useCatalogMeta } from '@/features/catalog/queries'
import { titleMatches } from '@/features/library/libraryFilters'
import type { LibraryEntry } from '@/features/library/queries'
import { cn } from '@/lib/utils'
import { spineFrom } from './fill'
import type { Spine } from './showcase'

/** Whether a library entry fits what a shelf's name is about. */
const fits = (entry: LibraryEntry, topic: NonNullable<ReturnType<typeof readTopic>>) =>
  fitsTopic(
    {
      kind: entry.media.kind,
      category: entry.media.category,
      originalLanguage: entry.media.originalLanguage ?? null,
      releaseYear: entry.media.releaseYear ?? null,
      genres: entry.media.genres ?? [],
    },
    topic,
  )

/** Finished titles that aren't on a shelf yet; those that fit the shelf's name first. */
export function AddTitlesDialog({
  entries,
  shelfName,
  room,
  onAdd,
  onClose,
}: {
  entries: LibraryEntry[]
  shelfName?: string
  room: number
  onAdd: (spines: Spine[]) => void
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const meta = useCatalogMeta()
  const topic = readTopic([shelfName], meta.data?.languages ?? [])
  const shown = entries.filter(({ media }) => titleMatches(media, q))
  const fitting = topic ? shown.filter((e) => fits(e, topic)) : []
  const rest = fitting.length > 0 ? shown.filter((e) => !fitting.includes(e)) : shown

  function toggle(id: string) {
    const next = new Set(picked)
    if (!next.delete(id)) next.add(id)
    if (next.size <= room) setPicked(next)
  }

  const grid = (list: LibraryEntry[]) => (
    <ul role="list" className="grid grid-cols-3 gap-3 sm:grid-cols-5">
      {list.slice(0, 200).map(({ id, media }) => {
        const on = picked.has(id)
        return (
          <li key={id}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => toggle(id)}
              className="block w-full rounded-lg text-left"
            >
              <span
                className={cn(
                  'relative block overflow-hidden rounded-lg',
                  on && 'ring-primary ring-3',
                )}
              >
                <Poster media={media} />
                {on && (
                  <span
                    aria-hidden
                    className="bg-primary text-primary-foreground absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full"
                  >
                    <Check className="size-4" strokeWidth={3} />
                  </span>
                )}
              </span>
              <span className="mt-1.5 block truncate text-sm">{media.title}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      {/* A column: only the titles scroll, between the search and the footer. */}
      <DialogContent className="flex max-h-[min(92dvh,52rem)] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add titles</DialogTitle>
          <DialogDescription>
            {entries.length === 0
              ? 'Everything you’ve finished is already on a shelf.'
              : `Finished titles that aren’t on a shelf. Room for ${room}.`}
          </DialogDescription>
        </DialogHeader>
        {entries.length > 0 && (
          <>
            <div className="relative shrink-0">
              <Search
                aria-hidden
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              />
              <Input
                type="search"
                aria-label="Search your finished titles"
                placeholder="Search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="-mx-1 min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-1">
              {fitting.length > 0 && (
                <section aria-labelledby="fitting-heading" className="space-y-2">
                  <h3 id="fitting-heading" className="text-muted-foreground text-sm">
                    Fits “{shelfName}”
                  </h3>
                  {grid(fitting)}
                </section>
              )}
              {fitting.length > 0 && rest.length > 0 ? (
                <section aria-labelledby="rest-heading" className="space-y-2">
                  <h3 id="rest-heading" className="text-muted-foreground text-sm">
                    Everything else
                  </h3>
                  {grid(rest)}
                </section>
              ) : (
                rest.length > 0 && grid(rest)
              )}
            </div>
          </>
        )}
        <DialogFooter className="static shrink-0">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={picked.size === 0}
            onClick={() => onAdd(entries.filter((e) => picked.has(e.id)).map(spineFrom))}
          >
            {picked.size > 0 ? `Add ${picked.size}` : 'Add'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
