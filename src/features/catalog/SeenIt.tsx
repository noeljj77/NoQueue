import type { CatalogItem } from '@catalog/contract'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { toast } from 'sonner'
import { Spines } from '@/components/feedback/ShelfLoader'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthProvider'
import { addTitle } from '@/features/landing/addTitle'
import { usePreferences } from '@/features/preferences/usePreferences'
import type { Visibility } from '@/types/media'

const WHO_SEES: Record<Visibility, string> = {
  private: 'Only you can see it.',
  followers: 'Your followers can see it.',
  public: 'Anyone who can see your profile can see it.',
}

/** One tap from a search result to Completed, every episode counted. */
export function SeenIt({ item }: { item: CatalogItem }) {
  const { user } = useAuth()
  const [preferences, , { loading }] = usePreferences()
  const queryClient = useQueryClient()
  const add = useMutation({
    mutationFn: (userId: string) =>
      addTitle(
        userId,
        {
          provider: item.provider,
          providerMediaType: item.providerMediaType,
          providerId: item.providerId,
        },
        {
          status: 'completed',
          visibility: preferences.defaultEntryVisibility,
          soFar: { type: 'all' },
        },
      ),
    onSuccess: () =>
      toast.success(`${item.title} · Seen`, {
        description: WHO_SEES[preferences.defaultEntryVisibility],
      }),
    onError: (error) => toast.error(`Couldn’t add ${item.title}`, { description: error.message }),
    onSettled: () =>
      Promise.all(
        [['library'], ['stats'], ['media-item'], ['social'], ['showcase']].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  })

  if (!user) return null
  return (
    <Button
      variant="outline"
      size="sm"
      // Above the card's link, which covers the whole card.
      className="relative z-10 mt-1.5"
      disabled={loading || add.isPending}
      onClick={() => add.mutate(user.id)}
    >
      {add.isPending ? <Spines /> : <Check data-icon="inline-start" aria-hidden />}
      Seen it<span className="sr-only">: {item.title}</span>
    </Button>
  )
}
