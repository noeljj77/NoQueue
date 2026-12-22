import type { CatalogDetails, CatalogEpisode } from '@catalog/contract'
import { Check, ChevronDown, Ellipsis, RotateCcw, Undo2, type LucideIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/responsive-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { today, type EntryRow } from '@/features/library/entry'
import {
  episodeKey,
  useEpisodeProgress,
  useLogEpisodes,
  useUnmarkEpisodes,
  type EpisodeRef,
  type ProgressRow,
} from '@/features/watch/queries'
import { aired } from '@/features/watch/soFar'
import { useStatusSuggestion } from '@/features/watch/useStatusSuggestion'
import { useIsPhone } from '@/hooks/useIsPhone'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useCatalogEpisodes, type CatalogRef } from '../queries'
import { Spines } from '@/components/feedback/ShelfLoader'

type Season = CatalogDetails['seasons'][number]
type Progress = Map<string, Pick<ProgressRow, 'times_watched'>>

interface Confirmation {
  title: string
  description: string
  confirmLabel: string
  onConfirm: () => void
}

/** Shared by every season row: the entry, its progress, and the write actions. */
interface Tracking {
  entry: EntryRow
  totalEpisodes: number | null
  progress: Progress
  log: (episodes: EpisodeRef[], message: string) => void
  unmark: (season: number, episode?: number) => void
  confirm: (c: Confirmation) => void
  busy: boolean
}

interface EpisodeAction {
  icon: LucideIcon
  label: string
  run: () => void
}

/** An episode's other actions: a menu on laptops, a short sheet on phones. */
function EpisodeActions({
  episode,
  title,
  actions,
}: {
  episode: number
  title: string
  actions: EpisodeAction[]
}) {
  const phone = useIsPhone()
  const [open, setOpen] = useState(false)
  const label = `More for episode ${episode}`
  const trigger = 'hover:bg-muted grid size-11 place-items-center rounded-full'
  const dots = <Ellipsis aria-hidden className="text-muted-foreground size-4" />

  if (!phone)
    return (
      <DropdownMenu>
        <DropdownMenuTrigger aria-label={label} className={trigger}>
          {dots}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {actions.map(({ icon: Icon, label, run }) => (
            <DropdownMenuItem key={label} onSelect={run}>
              <Icon aria-hidden />
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    )

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger aria-label={label} className={trigger}>
        {dots}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Episode {episode}</DialogTitle>
          <DialogDescription>{title}</DialogDescription>
        </DialogHeader>
        <ul className="-mx-2 grid gap-1">
          {actions.map(({ icon: Icon, label, run }) => (
            <li key={label}>
              <Button
                variant="ghost"
                className="h-12 w-full justify-start gap-3 rounded-xl px-3 text-[0.9375rem]"
                onClick={() => {
                  setOpen(false)
                  run()
                }}
              >
                <Icon aria-hidden className="text-muted-foreground" />
                {label}
              </Button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}

function EpisodeRow({
  episode: ep,
  season,
  tracking,
  onMarkUpTo,
}: {
  episode: CatalogEpisode
  season: number
  tracking: Tracking | null
  /** Absent for an episode that isn't out yet. */
  onMarkUpTo?: (episode: number) => void
}) {
  const watched = tracking?.progress.get(episodeKey(season, ep.number))
  const facts = [formatDate(ep.airDate), ep.runtimeMinutes ? `${ep.runtimeMinutes} min` : null]
  const title = ep.title ?? `Episode ${ep.number}`

  function toggle() {
    if (!tracking) return
    if (!watched) {
      tracking.log([{ season, episode: ep.number }], `Episode ${ep.number} watched`)
    } else if (watched.times_watched > 1) {
      tracking.confirm({
        title: `Unmark episode ${ep.number}?`,
        description: `This removes all ${watched.times_watched} viewings of “${title}”.`,
        confirmLabel: 'Unmark episode',
        onConfirm: () => tracking.unmark(season, ep.number),
      })
    } else {
      tracking.unmark(season, ep.number)
    }
  }

  return (
    <li
      className={cn(
        'grid items-center gap-x-3 py-1.5 text-sm',
        tracking ? 'grid-cols-[2.75rem_2rem_1fr_2.75rem]' : 'grid-cols-[2.5rem_1fr]',
      )}
    >
      {tracking && (
        <button
          type="button"
          aria-pressed={!!watched}
          aria-label={`Episode ${ep.number} watched`}
          onClick={toggle}
          disabled={tracking.busy}
          className="group/check grid size-11 place-items-center rounded-full disabled:opacity-60"
        >
          <span
            className={cn(
              'grid size-6 place-items-center rounded-full border-2 transition-colors',
              watched
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-foreground/25 group-hover/check:border-primary',
            )}
          >
            {watched && <Check aria-hidden className="size-3.5" strokeWidth={3} />}
          </span>
        </button>
      )}
      <span className="text-muted-foreground tabular-nums">{ep.number}</span>
      <div className="min-w-0 py-1">
        <p className="truncate">
          {title}
          {ep.filler && <span className="text-muted-foreground"> · filler</span>}
          {ep.recap && <span className="text-muted-foreground"> · recap</span>}
        </p>
        <p className="text-muted-foreground text-xs tabular-nums">
          {[
            ...facts,
            watched && watched.times_watched > 1 && `watched ${watched.times_watched} times`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      {tracking && (
        <EpisodeActions
          episode={ep.number}
          title={title}
          actions={
            watched
              ? [
                  {
                    icon: RotateCcw,
                    label: 'Log a rewatch',
                    run: () =>
                      tracking.log(
                        [{ season, episode: ep.number }],
                        `Rewatch of episode ${ep.number} logged`,
                      ),
                  },
                  { icon: Undo2, label: 'Unmark', run: toggle },
                ]
              : [
                  { icon: Check, label: 'Mark watched', run: toggle },
                  ...(onMarkUpTo
                    ? [
                        {
                          icon: Check,
                          label: 'Mark all up to here',
                          run: () => onMarkUpTo(ep.number),
                        },
                      ]
                    : []),
                ]
          }
        />
      )}
    </li>
  )
}

function SeasonRow({
  catalogRef,
  season,
  defaultOpen,
  tracking,
}: {
  catalogRef: CatalogRef
  season: Season
  defaultOpen: boolean
  tracking: Tracking | null
}) {
  const [open, setOpen] = useState(defaultOpen)
  const panelId = useId()
  const episodes = useCatalogEpisodes(catalogRef, season.number, open)
  const list = episodes.data?.pages.flatMap((p) => p.episodes) ?? []
  const year = season.airDate?.slice(0, 4)
  const isWatched = (n: number) => !!tracking?.progress.get(episodeKey(season.number, n))
  const watchedCount = tracking
    ? [...tracking.progress.keys()].filter((k) => k.startsWith(`${season.number}:`)).length
    : 0
  // Marked together, episodes that aren't out yet are left alone.
  const out = aired(list, today())
  const unwatched = out.filter((ep) => !isWatched(ep.number))
  const markLabel = episodes.hasNextPage
    ? `Mark these ${unwatched.length} watched`
    : unwatched.length === out.length
      ? 'Mark season watched'
      : `Mark remaining ${unwatched.length} watched`

  function markUpTo(episode: number) {
    const todo = unwatched.filter((ep) => ep.number <= episode)
    tracking?.log(
      todo.map((ep) => ({ season: season.number, episode: ep.number })),
      `${todo.length} ${todo.length === 1 ? 'episode' : 'episodes'} marked watched`,
    )
  }

  const summary = tracking
    ? `${watchedCount}${season.episodeCount != null ? ` / ${season.episodeCount}` : ''} watched`
    : season.episodeCount != null
      ? `${season.episodeCount} episodes`
      : null

  return (
    <li>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className="hover:bg-muted/50 flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition-colors"
        >
          <span className="flex-1 font-medium">{season.name}</span>
          <span className="text-muted-foreground text-sm tabular-nums">
            {[summary, year].filter(Boolean).join(' · ')}
          </span>
          <ChevronDown
            aria-hidden
            className={cn(
              'text-muted-foreground size-4 transition-transform',
              open && 'rotate-180',
            )}
          />
        </button>
      </h3>
      {open && (
        <div id={panelId} className="px-2 pb-4 sm:px-4">
          {episodes.isPending ? (
            <div className="space-y-2" aria-label="Loading episodes">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : episodes.isError && list.length === 0 ? (
            <ErrorState message={episodes.error.message} onRetry={() => void episodes.refetch()} />
          ) : list.length === 0 ? (
            <p className="text-muted-foreground px-2 text-sm">
              No episode list from the catalogue yet. Use Edit entry to note where you are.
            </p>
          ) : (
            <>
              {tracking && (
                <div className="flex flex-wrap gap-2 px-2 pb-2">
                  {unwatched.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={tracking.busy}
                      onClick={() => markUpTo(Number.POSITIVE_INFINITY)}
                    >
                      <Check data-icon="inline-start" aria-hidden />
                      {markLabel}
                    </Button>
                  )}
                  {watchedCount > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={tracking.busy}
                      onClick={() =>
                        tracking.confirm({
                          title: `Unmark ${season.name}?`,
                          description: `This removes every logged viewing of its ${watchedCount} watched ${watchedCount === 1 ? 'episode' : 'episodes'}.`,
                          confirmLabel: 'Unmark season',
                          onConfirm: () => tracking.unmark(season.number),
                        })
                      }
                    >
                      <Undo2 data-icon="inline-start" aria-hidden />
                      Unmark season
                    </Button>
                  )}
                </div>
              )}
              <ol className="divide-y">
                {list.map((ep) => (
                  <EpisodeRow
                    key={ep.number}
                    episode={ep}
                    season={season.number}
                    tracking={tracking}
                    onMarkUpTo={out.some((e) => e.number === ep.number) ? markUpTo : undefined}
                  />
                ))}
              </ol>
              {episodes.hasNextPage && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2"
                  onClick={() => void episodes.fetchNextPage()}
                  disabled={episodes.isFetchingNextPage}
                >
                  {episodes.isFetchingNextPage && <Spines />}
                  More episodes
                </Button>
              )}
            </>
          )}
        </div>
      )}
    </li>
  )
}

interface EpisodeGuideProps {
  catalogRef: CatalogRef
  seasons: Season[]
  /** The user's entry for this series; without one the guide is read-only. */
  entry: EntryRow | null
  totalEpisodes: number | null
}

/** Seasons as expandable rows; episodes load when a season opens and can be ticked off. */
export function EpisodeGuide({ catalogRef, seasons, entry, totalEpisodes }: EpisodeGuideProps) {
  const progress = useEpisodeProgress(entry?.id ?? null)
  const logEpisodes = useLogEpisodes()
  const unmarkEpisodes = useUnmarkEpisodes()
  const suggest = useStatusSuggestion()
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)

  // Specials last, like the shelf they live on.
  const ordered = [...seasons.filter((s) => s.number > 0), ...seasons.filter((s) => s.number === 0)]

  const fail = (what: string) => (error: Error) =>
    toast.error(`Couldn’t ${what}`, { description: error.message })

  const tracking: Tracking | null =
    entry && progress.data
      ? {
          entry,
          totalEpisodes,
          progress: progress.data,
          busy: logEpisodes.isPending || unmarkEpisodes.isPending,
          confirm: setConfirmation,
          log: (episodes, message) => {
            if (episodes.length === 0) return
            const map = progress.data
            const newUnique = episodes.filter(
              (e) => e.season > 0 && !map.has(episodeKey(e.season, e.episode)),
            ).length
            const unique = [...map.keys()].filter((k) => !k.startsWith('0:')).length + newUnique
            logEpisodes.mutate(
              {
                entryId: entry.id,
                episodes,
                position: {
                  season: entry.current_season_number,
                  episode: entry.current_episode_number,
                },
              },
              {
                onSuccess: () => suggest(entry, 'series', message, unique, totalEpisodes),
                onError: fail('log that'),
              },
            )
          },
          unmark: (season, episode) =>
            unmarkEpisodes.mutate(
              { entryId: entry.id, season, episode },
              {
                onSuccess: () =>
                  toast.success(
                    episode === undefined ? 'Season unmarked' : `Episode ${episode} unmarked`,
                  ),
                onError: fail('unmark that'),
              },
            ),
        }
      : null

  return (
    <section aria-labelledby="episodes-heading" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="episodes-heading" className="section-label">
          Episodes
        </h2>
        {!entry && (
          <p className="text-muted-foreground text-sm">
            Add it to your library to tick off episodes.
          </p>
        )}
      </div>
      <ul className="bg-card divide-border/60 divide-y overflow-hidden rounded-2xl">
        {ordered.map((season) => (
          <SeasonRow
            key={season.number}
            catalogRef={catalogRef}
            season={season}
            defaultOpen={ordered.length === 1}
            tracking={tracking}
          />
        ))}
      </ul>
      {confirmation && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setConfirmation(null)}
          title={confirmation.title}
          description={confirmation.description}
          confirmLabel={confirmation.confirmLabel}
          onConfirm={confirmation.onConfirm}
        />
      )}
    </section>
  )
}
