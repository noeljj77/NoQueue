import { problem } from '@/lib/problem'
import { BookMarked, Check, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/responsive-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { usePreferences } from '@/features/preferences/usePreferences'
import { cn } from '@/lib/utils'
import { CollectionDialog } from './CollectionDialog'
import { VisibilityTag } from './CollectionCover'
import { useMyCollections, useToggleCollectionItem } from './queries'

/** "Collections" button on a title page: tick the collections this title belongs in. */
export function AddToCollection({ mediaItemId, title }: { mediaItemId: string; title: string }) {
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const collections = useMyCollections()
  const toggle = useToggleCollectionItem()
  const [preferences] = usePreferences()
  const inCount = (collections.data ?? []).filter((c) =>
    c.items.some((i) => i.mediaItemId === mediaItemId),
  ).length

  function flip(collectionId: string, name: string, add: boolean) {
    toggle.mutate(
      { collectionId, mediaItemId, add },
      {
        onSuccess: () => toast.success(add ? `Added to “${name}”` : `Removed from “${name}”`),
        onError: (e) => toast.error('Couldn’t update the collection', { description: problem(e) }),
      },
    )
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <BookMarked data-icon="inline-start" aria-hidden />
        {inCount > 0
          ? `In ${inCount} ${inCount === 1 ? 'collection' : 'collections'}`
          : 'Add to collection'}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Collections</DialogTitle>
            <DialogDescription>Choose where “{title}” belongs.</DialogDescription>
          </DialogHeader>
          {collections.isPending ? (
            <div className="space-y-2" role="status" aria-label="Loading collections">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : collections.isError ? (
            <p className="text-destructive text-sm">{problem(collections.error)}</p>
          ) : (
            <ul className="-mx-1 max-h-[50vh] space-y-1 overflow-y-auto px-1">
              {collections.data.length === 0 && (
                <li className="text-muted-foreground py-4 text-center text-sm">
                  No collections yet. Make your first one.
                </li>
              )}
              {collections.data.map((c) => {
                const inIt = c.items.some((i) => i.mediaItemId === mediaItemId)
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={inIt}
                      disabled={toggle.isPending}
                      onClick={() => flip(c.id, c.name, !inIt)}
                      className="hover:bg-secondary flex w-full items-center gap-3 rounded-xl p-2.5 text-left"
                    >
                      <span
                        aria-hidden
                        className={cn(
                          'grid size-5 shrink-0 place-items-center rounded-md border',
                          inIt && 'border-primary bg-primary text-primary-foreground',
                        )}
                      >
                        {inIt && <Check className="size-3.5" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {c.emoji && <span className="mr-1.5">{c.emoji}</span>}
                          {c.name}
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="text-muted-foreground text-xs tabular-nums">
                            {c.items.length} {c.items.length === 1 ? 'title' : 'titles'}
                          </span>
                          <VisibilityTag visibility={c.visibility} />
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          <Button variant="outline" onClick={() => setCreating(true)}>
            <Plus data-icon="inline-start" aria-hidden />
            New collection
          </Button>
        </DialogContent>
      </Dialog>
      {creating && (
        <CollectionDialog
          open
          onOpenChange={(o) => !o && setCreating(false)}
          defaultVisibility={preferences.defaultEntryVisibility}
          onSaved={(id, name) => flip(id, name, true)}
        />
      )}
    </>
  )
}
