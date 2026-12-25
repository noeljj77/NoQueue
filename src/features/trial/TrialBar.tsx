import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { ShelfLoader, Spines } from '@/components/feedback/ShelfLoader'
import { Button } from '@/components/ui/button'
import { askToEndTrial, keepTrial, useEndTrial, useTrialStage } from './useEndTrial'

/** A quiet line above every page of a trial: what it is, and the way out. */
export function TrialBar() {
  const pending = useTrialStage() === 'ending'
  return (
    <div
      role="note"
      aria-label="Trial"
      className="text-muted-foreground flex items-center justify-between gap-3 px-4 py-1.5 text-[0.8125rem] sm:px-6 lg:px-10"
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
        onClick={askToEndTrial}
      >
        {pending && <Spines />}
        {pending ? 'Ending…' : 'End now'}
      </Button>
    </div>
  )
}

/** Asks before a trial is deleted, then covers the app meanwhile, from wherever it was ended. */
export function TrialEnding() {
  const stage = useTrialStage()
  const end = useEndTrial()
  if (stage !== 'ending')
    return (
      <ConfirmDialog
        open={stage === 'asking'}
        onOpenChange={(open) => !open && keepTrial()}
        title="End the trial?"
        description="Everything in it is deleted now. It can’t be undone."
        confirmLabel="End trial"
        onConfirm={() => void end()}
      />
    )
  return (
    <div className="bg-background/90 fixed inset-0 z-50 grid place-items-center backdrop-blur-sm">
      <ShelfLoader label="Clearing the shelf…" />
    </div>
  )
}
