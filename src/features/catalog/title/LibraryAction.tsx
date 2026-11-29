import { Heart, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { StatusBadge } from '@/components/media/StatusBadge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AddToCollection } from '@/features/collections/AddToCollection'
import type { EntryRow } from '@/features/library/entry'
import { EntryDialog } from '@/features/library/EntryDialog'
import type { EntryTarget } from '@/features/library/queries'
import { usePreferences } from '@/features/preferences/usePreferences'
import type { EpisodeSource } from '@/features/watch/soFar'
import type { MediaKind } from '@/types/media'

interface LibraryActionProps {
  media: { title: string; kind: MediaKind }
  entry: EntryRow | null | undefined
  loading: boolean
  target: EntryTarget
  source?: EpisodeSource
}

/** "Add to library" until the title is in it; then its status, rating and an edit button. */
export function LibraryAction({ media, entry, loading, target, source }: LibraryActionProps) {
  const [open, setOpen] = useState(false)
  // A fresh form each time the dialog opens.
  const [opening, setOpening] = useState(0)
  const [preferences] = usePreferences()

  if (loading) return <Skeleton className="h-11 w-44 rounded-xl" />

  function show() {
    setOpening((n) => n + 1)
    setOpen(true)
  }

  return (
    <>
      {entry ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="flex items-center gap-3 text-sm">
            <StatusBadge status={entry.status} className="text-sm" />
            {preferences.ratingsEnabled && entry.rating != null && (
              <span className="text-muted-foreground tabular-nums">
                <span className="text-foreground font-medium">{entry.rating}</span>/10
              </span>
            )}
            {entry.is_favorite && (
              <>
                <Heart aria-hidden className="text-favorite size-4 fill-current" />
                <span className="sr-only">Favourite</span>
              </>
            )}
          </p>
          <Button variant="outline" onClick={show}>
            <Pencil data-icon="inline-start" aria-hidden />
            Edit entry
          </Button>
          <AddToCollection mediaItemId={entry.media_item_id} title={media.title} />
        </div>
      ) : (
        <Button size="lg" onClick={show}>
          <Plus data-icon="inline-start" aria-hidden />
          Add to library
        </Button>
      )}
      <EntryDialog
        key={opening}
        open={open}
        onOpenChange={setOpen}
        media={media}
        target={target}
        source={source}
        entry={entry ?? null}
      />
    </>
  )
}
