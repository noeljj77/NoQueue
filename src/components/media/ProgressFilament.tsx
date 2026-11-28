import { episodePosition, progressFraction } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { EpisodeProgress } from '@/types/media'

interface ProgressFilamentProps {
  progress: EpisodeProgress
  className?: string
  /** Hide the text line (when the position is shown elsewhere). */
  bare?: boolean
}

/**
 * Amber filament for episode progress. With an unknown total (ongoing series)
 * it shows a count, never an invented percentage.
 */
export function ProgressFilament({ progress, className, bare }: ProgressFilamentProps) {
  const fraction = progressFraction(progress)
  const position = episodePosition(progress)
  const countLabel =
    progress.total != null
      ? `${progress.watched} of ${progress.total} episodes`
      : `${progress.watched} episodes watched`

  return (
    <div className={cn('space-y-1.5', className)}>
      {!bare && (
        <div className="text-muted-foreground flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs tabular-nums">
          <span className="text-foreground shrink-0 font-medium whitespace-nowrap">
            {position ?? 'Not started'}
          </span>
          <span className="whitespace-nowrap">{countLabel}</span>
        </div>
      )}
      {fraction != null ? (
        <div
          role="progressbar"
          aria-label={countLabel}
          aria-valuemin={0}
          aria-valuemax={progress.total ?? undefined}
          aria-valuenow={progress.watched}
          className="bg-foreground/10 h-1 overflow-hidden rounded-full"
        >
          <div
            className="bg-primary ease-out-expo h-full rounded-full transition-[width] duration-500"
            style={{ width: `${fraction * 100}%` }}
          />
        </div>
      ) : (
        <div aria-hidden className="bg-foreground/10 h-1 rounded-full" />
      )}
    </div>
  )
}
