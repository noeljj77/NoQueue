import { Ellipsis, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import type { EntryRow } from '@/features/library/entry'
import { useDeleteWatch, useEntryWatches, type WatchRow } from '@/features/watch/queries'
import { useStatusSuggestion } from '@/features/watch/useStatusSuggestion'
import { WatchDialog, type WatchDialogMode } from '@/features/watch/WatchDialog'
import { formatDateTime } from '@/lib/format'

/** A film's viewings, newest first: log another, edit a date or note, delete one. */
export function FilmWatches({ entry, title }: { entry: EntryRow; title?: string }) {
  const watches = useEntryWatches(entry.id)
  const remove = useDeleteWatch()
  const suggest = useStatusSuggestion()
  const [dialog, setDialog] = useState<{ key: number; mode: WatchDialogMode } | null>(null)
  const [toDelete, setToDelete] = useState<WatchRow | null>(null)
  const name = title ?? 'this film'

  const openLog = () =>
    setDialog({
      key: Date.now(),
      mode: {
        type: 'log-film',
        entryId: entry.id,
        onLogged: () => suggest(entry, 'movie', 'Watch logged'),
      },
    })

  const list = watches.data ?? []

  return (
    <section aria-labelledby="watches-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="watches-heading" className="font-display text-2xl">
          Watches
        </h2>
        <Button variant="outline" onClick={openLog}>
          <Plus data-icon="inline-start" aria-hidden />
          {list.length > 0 ? 'Log a rewatch' : 'Log a watch'}
        </Button>
      </div>

      {watches.isPending ? (
        <Skeleton className="h-14 w-full rounded-xl" />
      ) : watches.isError ? (
        <p className="text-destructive text-sm">{watches.error.message}</p>
      ) : list.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Log each time you watch it — rewatches are kept, never counted twice.
        </p>
      ) : (
        <ol className="divide-y rounded-2xl border">
          {list.map((w) => (
            <li key={w.id} className="flex items-center gap-3 py-2 pr-1 pl-4">
              <div className="min-w-0 flex-1 py-1">
                <p className="text-sm tabular-nums">
                  {formatDateTime(w.watched_at)}
                  {w.is_rewatch && (
                    <span className="text-muted-foreground ml-2 inline-flex items-center gap-1 text-xs">
                      <RotateCcw aria-hidden className="size-3" />
                      Rewatch
                    </span>
                  )}
                </p>
                {w.note && <p className="text-muted-foreground truncate text-xs">{w.note}</p>}
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={`More for the watch on ${formatDateTime(w.watched_at)}`}
                  className="hover:bg-muted grid size-11 place-items-center rounded-full"
                >
                  <Ellipsis aria-hidden className="text-muted-foreground size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onSelect={() =>
                      setDialog({
                        key: Date.now(),
                        mode: {
                          type: 'edit',
                          id: w.id,
                          watchedAt: w.watched_at,
                          note: w.note,
                          label: 'Film',
                        },
                      })
                    }
                  >
                    <Pencil aria-hidden />
                    Edit date or note
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onSelect={() => setToDelete(w)}>
                    <Trash2 aria-hidden />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ol>
      )}

      {dialog && (
        <WatchDialog
          key={dialog.key}
          open
          onOpenChange={(open) => !open && setDialog(null)}
          title={name}
          mode={dialog.mode}
        />
      )}
      {toDelete && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setToDelete(null)}
          title="Delete this watch?"
          description={`The viewing on ${formatDateTime(toDelete.watched_at)} will be removed from your diary. This can’t be undone.`}
          confirmLabel="Delete watch"
          onConfirm={() =>
            remove.mutate(toDelete.id, {
              onSuccess: () => toast.success('Watch deleted'),
              onError: (error) => toast.error('Couldn’t delete it', { description: error.message }),
            })
          }
        />
      )}
    </section>
  )
}
