import { ArrowDown, ArrowUp, BookMarked, Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/AuthProvider'
import { CollectionCard } from '@/features/collections/CollectionCover'
import { CollectionDialog } from '@/features/collections/CollectionDialog'
import { useMyCollections, useReorderCollections } from '@/features/collections/queries'
import { usePreferences } from '@/features/preferences/usePreferences'
import { moveItem } from '@/features/social/layout'

export function CollectionsPage() {
  const { configured } = useAuth()
  if (!configured) {
    return (
      <div className="space-y-8">
        <h1 className="font-display text-4xl sm:text-5xl">Collections</h1>
        <EmptyState icon={BookMarked} title="Collections need an account">
          Sign in to group titles your way and choose who sees each collection.
        </EmptyState>
      </div>
    )
  }
  return <LiveCollections />
}

function LiveCollections() {
  const collections = useMyCollections()
  const reorder = useReorderCollections()
  const [creating, setCreating] = useState(false)
  const [arranging, setArranging] = useState(false)
  const [preferences] = usePreferences()
  const navigate = useNavigate()

  const create = (
    <Button onClick={() => setCreating(true)}>
      <Plus data-icon="inline-start" aria-hidden />
      New collection
    </Button>
  )

  function move(index: number, step: -1 | 1) {
    const ids = moveItem(
      (collections.data ?? []).map((c) => c.id),
      index,
      step,
    )
    reorder.mutate(ids, {
      onError: (e) => toast.error('Couldn’t reorder', { description: e.message }),
    })
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl">Collections</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Your own shelves. Each one is Private, Followers or Public.
          </p>
        </div>
        {(collections.data?.length ?? 0) > 0 && (
          <div className="flex gap-2">
            {(collections.data?.length ?? 0) > 1 && (
              <Button
                variant="outline"
                onClick={() => setArranging((a) => !a)}
                aria-pressed={arranging}
              >
                {arranging ? 'Done' : 'Reorder'}
              </Button>
            )}
            {create}
          </div>
        )}
      </header>

      {collections.isPending ? (
        <div
          className="grid grid-cols-1 gap-6 min-[420px]:grid-cols-2 lg:grid-cols-3"
          role="status"
          aria-label="Loading collections"
        >
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="aspect-[3/2] rounded-xl" />
          ))}
        </div>
      ) : collections.isError ? (
        <ErrorState
          message={collections.error.message}
          onRetry={() => void collections.refetch()}
        />
      ) : collections.data.length === 0 ? (
        <EmptyState icon={BookMarked} title="No collections yet" action={create}>
          Group titles your way: “Comfort anime”, “Malayalam classics”, “Holiday watchlist”. A title
          can be in as many collections as you like.
        </EmptyState>
      ) : (
        <>
          <h2 className="sr-only">Your collections</h2>
          <ul className="grid grid-cols-1 gap-x-6 gap-y-8 min-[420px]:grid-cols-2 lg:grid-cols-3">
            {collections.data.map((c, index) => (
              <li key={c.id} className="relative">
                <CollectionCard collection={c} showVisibility />
                {arranging && (
                  <div className="bg-background/85 absolute top-2 right-2 z-10 flex rounded-lg border backdrop-blur-sm">
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={index === 0 || reorder.isPending}
                      onClick={() => move(index, -1)}
                      aria-label={`Move ${c.name} earlier`}
                    >
                      <ArrowUp aria-hidden className="min-[420px]:-rotate-90" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={index === collections.data.length - 1 || reorder.isPending}
                      onClick={() => move(index, 1)}
                      aria-label={`Move ${c.name} later`}
                    >
                      <ArrowDown aria-hidden className="min-[420px]:-rotate-90" />
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {creating && (
        <CollectionDialog
          open
          onOpenChange={(o) => !o && setCreating(false)}
          defaultVisibility={preferences.defaultEntryVisibility}
          onSaved={(id) => void navigate(`/collections/${id}`)}
        />
      )}
    </div>
  )
}
