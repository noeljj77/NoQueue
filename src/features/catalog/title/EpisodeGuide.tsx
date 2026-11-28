import type { CatalogDetails } from '@catalog/contract'
import { ChevronDown, LoaderCircle } from 'lucide-react'
import { useId, useState } from 'react'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useCatalogEpisodes, type CatalogRef } from '../queries'

type Season = CatalogDetails['seasons'][number]

function SeasonRow({
  catalogRef,
  season,
  defaultOpen,
}: {
  catalogRef: CatalogRef
  season: Season
  defaultOpen: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  const panelId = useId()
  const episodes = useCatalogEpisodes(catalogRef, season.number, open)
  const list = episodes.data?.pages.flatMap((p) => p.episodes) ?? []
  const year = season.airDate?.slice(0, 4)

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
            {[season.episodeCount != null ? `${season.episodeCount} episodes` : null, year]
              .filter(Boolean)
              .join(' · ')}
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
        <div id={panelId} className="px-4 pb-4">
          {episodes.isPending ? (
            <div className="space-y-2" aria-label="Loading episodes">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : episodes.isError && list.length === 0 ? (
            <ErrorState message={episodes.error.message} onRetry={() => void episodes.refetch()} />
          ) : list.length === 0 ? (
            <p className="text-muted-foreground text-sm">No episode list from the catalogue yet.</p>
          ) : (
            <>
              <ol className="divide-y">
                {list.map((ep) => (
                  <li
                    key={ep.number}
                    className="grid grid-cols-[2.5rem_1fr] gap-x-3 py-2.5 text-sm"
                  >
                    <span className="text-muted-foreground tabular-nums">{ep.number}</span>
                    <div className="min-w-0">
                      <p className="truncate">
                        {ep.title ?? `Episode ${ep.number}`}
                        {ep.filler && <span className="text-muted-foreground"> · filler</span>}
                        {ep.recap && <span className="text-muted-foreground"> · recap</span>}
                      </p>
                      <p className="text-muted-foreground text-xs tabular-nums">
                        {[
                          formatDate(ep.airDate),
                          ep.runtimeMinutes ? `${ep.runtimeMinutes} min` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </li>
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
                  {episodes.isFetchingNextPage && (
                    <LoaderCircle data-icon="inline-start" aria-hidden className="animate-spin" />
                  )}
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

/** Seasons as expandable rows; episodes load when a season opens. */
export function EpisodeGuide({
  catalogRef,
  seasons,
}: {
  catalogRef: CatalogRef
  seasons: Season[]
}) {
  // Specials last, like the shelf they live on.
  const ordered = [...seasons.filter((s) => s.number > 0), ...seasons.filter((s) => s.number === 0)]
  return (
    <section aria-labelledby="episodes-heading" className="space-y-4">
      <h2 id="episodes-heading" className="font-display text-2xl">
        Episodes
      </h2>
      <ul className="divide-y overflow-hidden rounded-2xl border">
        {ordered.map((season) => (
          <SeasonRow
            key={season.number}
            catalogRef={catalogRef}
            season={season}
            defaultOpen={ordered.length === 1}
          />
        ))}
      </ul>
    </section>
  )
}
