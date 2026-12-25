import { problem } from '@/lib/problem'
import { RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { useRefreshRecommended } from '@/features/catalog/queries'
import { cn } from '@/lib/utils'

/** Swaps the suggestions for ones from a different mix of liked titles. */
export function ShowOthers() {
  const refresh = useRefreshRecommended()
  return (
    <button
      type="button"
      onClick={() =>
        refresh.mutate(undefined, {
          onError: (error) => toast.error('Couldn’t find others', { description: problem(error) }),
        })
      }
      disabled={refresh.isPending}
      className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-1.5 text-sm transition-colors disabled:opacity-60"
    >
      <RefreshCw
        aria-hidden
        className={cn('size-3.5', refresh.isPending && 'animate-spin motion-reduce:animate-none')}
      />
      {refresh.isPending ? 'Finding others…' : 'Show others'}
    </button>
  )
}
