import { problem } from '@/lib/problem'
import { Check, X } from 'lucide-react'
import { useEffect, useEffectEvent } from 'react'
import { toast } from 'sonner'
import { Spines } from '@/components/feedback/ShelfLoader'
import { Poster } from '@/components/media/Poster'
import { TitlePair } from '@/components/media/TitlePair'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { Visibility } from '@/types/media'
import { useSetVisibility, type LibraryEntry } from './queries'
import { changedMessage, groupByVisibility, VISIBILITY } from './selection'

function Tick({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors',
        on
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-foreground/70 bg-background/70 backdrop-blur-sm',
      )}
    >
      {on && <Check className="size-3.5" strokeWidth={3} />}
    </span>
  )
}

function VisibilityMark({ visibility, className }: { visibility: Visibility; className?: string }) {
  const { label, icon: Icon } = VISIBILITY[visibility]
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs', className)}>
      <Icon aria-hidden className="size-3" />
      {label}
    </span>
  )
}

/** The library while choosing: each title is a checkbox, with who can see it. */
export function SelectableEntries({
  entries,
  view,
  grid,
  selected,
  onToggle,
}: {
  entries: LibraryEntry[]
  view: 'grid' | 'list'
  grid: string
  selected: ReadonlySet<string>
  onToggle: (id: string) => void
}) {
  if (view === 'list') {
    return (
      <ul className="divide-border/60 -mx-3 divide-y">
        {entries.map((entry) => {
          const on = selected.has(entry.id)
          return (
            <li key={entry.id}>
              <label
                className={cn(
                  'has-[input:focus-visible]:ring-ring/60 grid cursor-pointer scroll-mb-52 grid-cols-[auto_3rem_1fr_auto] items-center gap-4 rounded-xl px-3 py-2.5 transition-colors has-[input:focus-visible]:ring-3',
                  on ? 'bg-accent' : 'hover:bg-accent/60',
                )}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={on}
                  onChange={() => onToggle(entry.id)}
                />
                <Tick on={on} />
                <Poster
                  media={entry.media}
                  fallbackTitle={false}
                  className="rounded-md shadow-none"
                />
                <TitlePair media={entry.media} size="sm" as="p" truncate />
                <VisibilityMark visibility={entry.visibility} className="text-muted-foreground" />
              </label>
            </li>
          )
        })}
      </ul>
    )
  }
  return (
    <ul className={grid}>
      {entries.map((entry, index) => {
        const on = selected.has(entry.id)
        return (
          <li key={entry.id}>
            <label className="group/pick block cursor-pointer scroll-mb-52">
              <input
                type="checkbox"
                className="peer sr-only"
                checked={on}
                onChange={() => onToggle(entry.id)}
              />
              <div
                className={cn(
                  'ease-out-expo peer-focus-visible:ring-ring/70 relative rounded-lg transition-transform duration-200 peer-focus-visible:ring-3',
                  on && 'ring-primary ring-offset-background scale-[0.96] ring-2 ring-offset-2',
                )}
              >
                <Poster media={entry.media} priority={index < 5} fallbackTitle={false} />
                <span className="absolute top-2 left-2">
                  <Tick on={on} />
                </span>
                <VisibilityMark
                  visibility={entry.visibility}
                  className="bg-background/80 absolute bottom-2 left-2 rounded-full px-2 py-0.5 backdrop-blur-sm"
                />
              </div>
              <div className="mt-3">
                <TitlePair media={entry.media} size="sm" as="p" truncate />
              </div>
            </label>
          </li>
        )
      })}
    </ul>
  )
}

/** What to do with the chosen titles. Stays at the bottom of the screen, above the phone's tab bar. */
export function SelectionBar({
  selected,
  shown,
  entries,
  onSelectAll,
  onClear,
  onDone,
}: {
  selected: ReadonlySet<string>
  /** The titles the current tab and filters show. */
  shown: LibraryEntry[]
  entries: LibraryEntry[]
  onSelectAll: () => void
  onClear: () => void
  onDone: () => void
}) {
  const setVisibility = useSetVisibility()
  const allShown = shown.length > 0 && shown.every((e) => selected.has(e.id))
  const count = selected.size

  const onEscape = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === 'Escape') onDone()
  })
  useEffect(() => {
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [])

  function apply(visibility: Visibility) {
    const chosen = entries.filter((e) => selected.has(e.id))
    const before = groupByVisibility(chosen)
    setVisibility.mutate(
      { ids: chosen.map((e) => e.id), visibility },
      {
        onSuccess: (changed) => {
          onDone()
          toast.success(changedMessage(changed, visibility), {
            action:
              changed > 0
                ? {
                    label: 'Undo',
                    onClick: () =>
                      void Promise.all(
                        Object.entries(before).map(([v, ids]) =>
                          setVisibility.mutateAsync({ ids, visibility: v as Visibility }),
                        ),
                      ).catch((e: Error) =>
                        toast.error('Couldn’t undo that', { description: problem(e) }),
                      ),
                  }
                : undefined,
          })
        },
        onError: (e) => toast.error('Couldn’t change who sees them', { description: problem(e) }),
      },
    )
  }

  return (
    <div
      role="region"
      aria-label="Selected titles"
      className="bg-card/95 sticky bottom-[calc(var(--tab-bar-top)+0.75rem)] z-30 -mx-1 rounded-2xl border p-3 shadow-[0_-8px_32px_rgb(0_0_0/0.35)] backdrop-blur-md lg:bottom-6"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
        <p className="text-sm font-medium tabular-nums" aria-live="polite">
          {count === 0 ? 'Choose titles' : `${count} selected`}
        </p>
        <Button
          variant="ghost"
          size="sm"
          onClick={allShown ? onClear : onSelectAll}
          disabled={shown.length === 0}
        >
          {allShown ? 'Clear' : `Select all ${shown.length}`}
        </Button>
        <Button variant="ghost" size="icon" className="ml-auto" onClick={onDone}>
          <X aria-hidden />
          <span className="sr-only">Stop selecting</span>
        </Button>
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-2" role="group" aria-label="Who can see them">
        {(Object.keys(VISIBILITY) as Visibility[]).map((v) => {
          const { label, icon: Icon } = VISIBILITY[v]
          return (
            <Button
              key={v}
              variant="outline"
              disabled={count === 0 || setVisibility.isPending}
              onClick={() => apply(v)}
              className="h-11"
            >
              {setVisibility.isPending && setVisibility.variables.visibility === v ? (
                <Spines />
              ) : (
                <Icon data-icon="inline-start" aria-hidden />
              )}
              {label}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
