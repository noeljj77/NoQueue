import { Search, Sparkles } from 'lucide-react'
import { Link } from 'react-router'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ShelfLoader } from '@/components/feedback/ShelfLoader'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthProvider'
import { useRecommended } from '@/features/catalog/queries'
import { RelatedCard } from '@/features/catalog/title/RelatedTitles'
import { useMyLibrary } from '@/features/library/queries'
import { ShowOthers } from '@/features/recommended/ShowOthers'
import { becauseLine, notYetAdded } from '@/features/recommended/recommended'

export function WatchNextPage() {
  const { configured } = useAuth()
  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-display text-4xl sm:text-5xl">What to watch next</h1>
        <p className="text-muted-foreground mt-2 max-w-xl text-sm">
          What people who liked your favourite and finished titles also liked.
        </p>
      </header>
      {configured ? (
        <LiveWatchNext />
      ) : (
        <EmptyState icon={Sparkles} title="Suggestions need an account">
          Sign in, add what you’ve watched, and this fills up.
        </EmptyState>
      )}
    </div>
  )
}

function LiveWatchNext() {
  const recommended = useRecommended()
  const library = useMyLibrary()
  if (recommended.isPending || library.isPending)
    return <ShelfLoader label="Looking through your library…" />
  if (recommended.isError)
    return (
      <ErrorState message={recommended.error.message} onRetry={() => void recommended.refetch()} />
    )
  const list = notYetAdded(recommended.data.recommendations, library.data ?? [])
  if (list.length === 0)
    return (
      <EmptyState
        icon={Sparkles}
        title={recommended.data.basedOn === 0 ? 'Nothing to go on yet' : 'You’re all caught up'}
        action={
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Button asChild>
              <Link to="/search">
                <Search data-icon="inline-start" aria-hidden />
                Find a title
              </Link>
            </Button>
            {recommended.data.basedOn > 0 && <ShowOthers />}
          </div>
        }
      >
        {recommended.data.basedOn === 0
          ? 'Mark a few films or series as finished, or favourite them, and suggestions appear here.'
          : 'Everything suggested is already in your library. Finish or favourite more for new ones.'}
      </EmptyState>
    )
  return (
    <div className="space-y-4">
      <ShowOthers />
      <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {list.map(({ item, because }) => (
          <li key={item.key}>
            <RelatedCard
              item={item}
              entry={undefined}
              canAdd={library.isSuccess}
              note={becauseLine(because)}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}
