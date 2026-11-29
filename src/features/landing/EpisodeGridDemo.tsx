import { useState } from 'react'
import { TitlePair } from '@/components/media/TitlePair'
import { demoMedia } from './demoContent'
import { cn } from '@/lib/utils'

const TOTAL = 28
/** times watched per episode (index = episode - 1) */
const initialTimes: number[] = Array.from({ length: TOTAL }, (_, i) =>
  i < 17 ? (i === 4 || i === 9 ? 2 : 1) : 0,
)

/**
 * Interactive sample: tap an episode to cycle unwatched → watched → rewatched.
 * Unique episodes and total watches are counted separately.
 */
export function EpisodeGridDemo() {
  const [times, setTimes] = useState(initialTimes)
  const unique = times.filter((t) => t > 0).length
  const watches = times.reduce((sum, t) => sum + t, 0)

  function cycle(index: number) {
    setTimes((current) => current.map((t, i) => (i === index ? (t + 1) % 3 : t)))
  }

  return (
    <div className="bg-card rounded-2xl border p-5 shadow-[0_24px_48px_-28px_oklch(0.05_0.02_50/0.8)] sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <TitlePair media={demoMedia.frieren} size="md" as="p" />
        <span className="bg-secondary text-muted-foreground shrink-0 rounded-full px-2.5 py-1 text-xs">
          Season 1
        </span>
      </div>

      <ol aria-label="Season 1 episodes" className="mt-5 grid grid-cols-7 gap-1.5 sm:gap-2">
        {times.map((t, i) => {
          const state = t === 0 ? 'not watched' : t === 1 ? 'watched' : `watched ${t} times`
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => cycle(i)}
                // Starts with what is printed on the button, so voice control can target it.
                aria-label={`Episode ${i + 1}${t > 1 ? `×${t}` : ''}, ${state}`}
                className={cn(
                  'relative grid aspect-square w-full place-items-center rounded-lg text-xs font-medium tabular-nums transition-colors duration-200',
                  t === 0 &&
                    'text-muted-foreground hover:text-foreground border border-dashed hover:border-solid',
                  t > 0 &&
                    'border-primary/45 bg-primary/16 dark:text-primary hover:bg-primary/24 border',
                )}
              >
                {i + 1}
                {t > 1 && (
                  <span
                    aria-hidden
                    className="bg-primary text-primary-foreground absolute -top-1.5 -right-1.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[0.625rem] font-semibold"
                  >
                    ×{t}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ol>

      <dl className="mt-5 grid grid-cols-2 gap-4 border-t pt-4 text-sm" aria-live="polite">
        <div>
          <dt className="text-muted-foreground">Unique episodes</dt>
          <dd className="mt-0.5 font-medium tabular-nums">
            {unique} of {TOTAL}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Total watches</dt>
          <dd className="mt-0.5 font-medium tabular-nums">{watches}</dd>
        </div>
      </dl>
      <p className="text-muted-foreground mt-3 text-xs">Sample — tap an episode to try it.</p>
    </div>
  )
}
