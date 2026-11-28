import { LoaderCircle, Plus } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { StatusBadge } from '@/components/media/StatusBadge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { LibraryStatus } from '@/types/media'
import { useAddToLibrary } from '../queries'

type AddRequest = Parameters<ReturnType<typeof useAddToLibrary>['mutateAsync']>[0]

interface LibraryActionProps {
  title: string
  entry: { status: LibraryStatus } | null | undefined
  loading: boolean
  request: AddRequest
}

/** "Add to library" until the title is in it; then its status. Editing arrives with the library. */
export function LibraryAction({ title, entry, loading, request }: LibraryActionProps) {
  const add = useAddToLibrary()

  if (loading) return <Skeleton className="h-11 w-44 rounded-xl" />

  if (entry) {
    return (
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <StatusBadge status={entry.status} className="text-sm" />
        <span className="text-muted-foreground">
          In your{' '}
          <Link to="/library" className="text-foreground underline underline-offset-4">
            library
          </Link>
        </span>
      </p>
    )
  }

  async function onAdd() {
    try {
      await add.mutateAsync(request)
      toast.success('Added to your library', { description: `${title} · Planned` })
    } catch (error) {
      toast.error('Couldn’t add that title', {
        description: error instanceof Error ? error.message : String(error),
      })
    }
  }

  return (
    <Button size="lg" onClick={() => void onAdd()} disabled={add.isPending}>
      {add.isPending ? (
        <LoaderCircle data-icon="inline-start" aria-hidden className="animate-spin" />
      ) : (
        <Plus data-icon="inline-start" aria-hidden />
      )}
      Add to library
    </Button>
  )
}
