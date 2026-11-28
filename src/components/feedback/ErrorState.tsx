import { RotateCw, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface ErrorStateProps {
  title?: string
  /** What went wrong, in plain words. */
  message: string
  onRetry?: () => void
  className?: string
}

export function ErrorState({
  title = 'That didn’t load',
  message,
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'border-destructive/30 bg-destructive/8 flex flex-col items-start gap-4 rounded-2xl border p-6 sm:flex-row sm:items-center',
        className,
      )}
    >
      <TriangleAlert aria-hidden className="text-destructive size-5 shrink-0" />
      <div className="flex-1">
        <h2 className="font-medium">{title}</h2>
        <p className="text-muted-foreground mt-1 text-sm">{message}</p>
      </div>
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          <RotateCw data-icon="inline-start" aria-hidden />
          Try again
        </Button>
      )}
    </div>
  )
}
