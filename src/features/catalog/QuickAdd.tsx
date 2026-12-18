import type { CatalogItem } from '@catalog/contract'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Spines } from '@/components/feedback/ShelfLoader'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthProvider'
import { addTitleWithId } from '@/features/landing/addTitle'
import { usePreferences } from '@/features/preferences/usePreferences'
import type { LibraryStatus, Visibility } from '@/types/media'

const WHO_SEES: Record<Visibility, string> = {
  private: 'Only you can see it.',
  followers: 'Your followers can see it.',
  public: 'Anyone who can see your profile can see it.',
}

/**
 * One tap from a search result into the library: "Seen it" for Completed with every
 * episode counted, or the plus for the watchlist, which needs no episode list at all.
 */
export function QuickAdd({
  item,
  addTo,
}: {
  item: Pick<CatalogItem, 'provider' | 'providerMediaType' | 'providerId' | 'title'>
  /** Somewhere to put the title too once it's in the library, e.g. a collection. */
  addTo?: { name: string; add: (mediaItemId: string) => Promise<unknown> }
}) {
  const { user } = useAuth()
  const [preferences, , { loading }] = usePreferences()
  const queryClient = useQueryClient()
  const add = useMutation({
    mutationFn: async ({ userId, status }: { userId: string; status: LibraryStatus }) => {
      const { mediaItemId } = await addTitleWithId(
        userId,
        {
          provider: item.provider,
          providerMediaType: item.providerMediaType,
          providerId: item.providerId,
        },
        {
          status,
          visibility: preferences.defaultEntryVisibility,
          soFar: { type: status === 'completed' ? 'all' : 'none' },
        },
      )
      if (addTo) await addTo.add(mediaItemId)
    },
    onSuccess: (_, { status }) =>
      toast.success(
        `${item.title} · ${status === 'completed' ? 'Seen' : 'Watchlist'}${addTo ? ` · in “${addTo.name}”` : ''}`,
        { description: WHO_SEES[preferences.defaultEntryVisibility] },
      ),
    onError: (error) => toast.error(`Couldn’t add ${item.title}`, { description: error.message }),
    onSettled: () =>
      Promise.all(
        [['library'], ['stats'], ['media-item'], ['social'], ['showcase'], ['collections']].map(
          (queryKey) => queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  })

  if (!user) return null
  const busy = (status: LibraryStatus) => add.isPending && add.variables.status === status
  return (
    // Above the card's link, which covers the whole card.
    <div className="relative z-10 mt-1.5 flex gap-1.5">
      <Button
        variant="outline"
        size="sm"
        disabled={loading || add.isPending}
        onClick={() => add.mutate({ userId: user.id, status: 'completed' })}
      >
        {busy('completed') ? <Spines /> : <Check data-icon="inline-start" aria-hidden />}
        Seen it<span className="sr-only">: {item.title}</span>
      </Button>
      <Button
        variant="outline"
        size="icon-sm"
        title="Add to watchlist"
        disabled={loading || add.isPending}
        onClick={() => add.mutate({ userId: user.id, status: 'planned' })}
      >
        {busy('planned') ? <Spines /> : <Plus aria-hidden />}
        <span className="sr-only">Add to watchlist: {item.title}</span>
      </Button>
    </div>
  )
}
