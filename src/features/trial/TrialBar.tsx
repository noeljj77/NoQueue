import { Button } from '@/components/ui/button'
import { useEndTrial } from './useEndTrial'

/** A quiet line above every page of a trial: what it is, and the way out. */
export function TrialBar() {
  const { end, pending } = useEndTrial()
  return (
    <div
      role="note"
      aria-label="Trial"
      className="text-muted-foreground flex items-center justify-between gap-3 border-b px-4 py-1.5 text-[0.8125rem] sm:px-6 lg:px-10"
    >
      <p>
        <span className="text-foreground font-medium">Trial.</span> Nobody else can see it, and it’s
        deleted within a day.
      </p>
      <Button
        variant="ghost"
        size="sm"
        className="shrink-0"
        disabled={pending}
        onClick={() => void end()}
      >
        End now
      </Button>
    </div>
  )
}
