import { parseCatalogKey } from '@catalog/contract'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Library, PencilLine, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { UserAvatar } from '@/components/layout/UserMenu'
import { Poster } from '@/components/media/Poster'
import { PosterCard } from '@/components/media/PosterCard'
import { ProgressFilament } from '@/components/media/ProgressFilament'
import { TitlePair } from '@/components/media/TitlePair'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useIdentity } from '@/features/account/useIdentity'
import { loadCatalogDetails } from '@/features/catalog/api'
import { ManualAddDialog } from '@/features/catalog/ManualAddDialog'
import {
  catalogKeys,
  toMediaSummary,
  useCatalogDetails,
  useCatalogSearch,
  useRecommended,
} from '@/features/catalog/queries'
import { RelatedCard } from '@/features/catalog/title/RelatedTitles'
import { today } from '@/features/library/entry'
import { airingLine, upcoming } from '@/features/watch/airing'
import { useMyLibrary, type LibraryEntry } from '@/features/library/queries'
import { becauseLine, notYetAdded } from '@/features/recommended/recommended'
import { ShowcaseInvite } from '@/features/showcase/ShowcaseInvite'
import { useMyStats } from '@/features/stats/queries'
import { watchTime } from '@/features/stats/scale'
import { countEpisodesWatched, useLogEpisodes, useUndoLog } from '@/features/watch/queries'
import { useStatusSuggestion } from '@/features/watch/useStatusSuggestion'
import { kindLabel, languageName } from '@/lib/format'
import type { MediaSummary } from '@/types/media'
import { greeting } from './greeting'
import { nextEpisode } from './nextEpisode'
import { ShelfLoader, Spines } from '@/components/feedback/ShelfLoader'

// Whole cards only: the row count follows the width, nothing is cut off.
const ROW =
  'grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-6 [&>li:nth-child(n+5)]:hidden sm:[&>li:nth-child(n+5)]:block'

export function LiveDashboard() {
  const identity = useIdentity()
  const library = useMyLibrary()
  const [adding, setAdding] = useState(false)
  // A fresh form each time the dialog opens.
  const [opening, setOpening] = useState(0)

  function addManually() {
    setOpening((n) => n + 1)
    setAdding(true)
  }

  return (
    // On a phone, what's being watched comes straight after the greeting.
    <div className="flex flex-col gap-9 sm:gap-14">
      <header className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div className="flex items-center gap-3 sm:gap-4">
          {identity && (
            <Link to={`/profile/${identity.username}`} className="rounded-full">
              <UserAvatar
                name={identity.displayName}
                src={identity.avatarUrl}
                className="size-11 sm:size-16"
              />
              <span className="sr-only">Your profile</span>
            </Link>
          )}
          <h1 className="font-display min-w-0 text-2xl leading-tight [overflow-wrap:anywhere] sm:text-5xl">
            {greeting()}
            {identity ? <>, {identity.displayName.split(' ')[0]}</> : null}.
          </h1>
        </div>
        {/* On a phone the tab bar and the search page already offer these. */}
        <div className="flex flex-wrap gap-2 max-sm:hidden">
          <Button asChild>
            <Link to="/search">
              <Search data-icon="inline-start" aria-hidden />
              Find a title
            </Link>
          </Button>
          <Button variant="outline" onClick={addManually}>
            <PencilLine data-icon="inline-start" aria-hidden />
            Add manually
          </Button>
          <Button asChild variant="outline">
            <Link to="/library?status=watching">
              <Library data-icon="inline-start" aria-hidden />
              Update progress
            </Link>
          </Button>
        </div>
      </header>

      {library.isPending ? (
        <ShelfLoader label="Getting your shelf…" />
      ) : library.isError ? (
        <ErrorState message={library.error.message} onRetry={() => void library.refetch()} />
      ) : library.data.length === 0 ? (
        <EmptyState
          icon={Library}
          title="Start your library"
          action={
            <Button asChild>
              <Link to="/search">
                <Search data-icon="inline-start" aria-hidden />
                Find your first title
              </Link>
            </Button>
          }
        >
          Search for anything you’ve watched or want to, and add it. It’s then here whenever you
          wonder if you’ve seen it. Everything starts out private.
        </EmptyState>
      ) : (
        <>
          <div className="max-sm:order-1">
            <Glance />
          </div>
          <div className="empty:hidden max-sm:order-1">
            <ShowcaseInvite
              finished={library.data.filter((e) => e.status === 'completed').length}
            />
          </div>
          <ContinueWatching entries={library.data.filter((e) => e.status === 'watching')} />
          <div className="max-sm:order-2">
            <RecentlyAdded entries={library.data} />
          </div>
          <div className="empty:hidden max-sm:order-2">
            <WatchNext library={library.data} />
          </div>
        </>
      )}

      <div className="empty:hidden max-sm:order-2">
        <Popular library={library.data ?? []} />
      </div>
      <ManualAddDialog key={opening} open={adding} onOpenChange={setAdding} />
    </div>
  )
}

function Glance() {
  const stats = useMyStats()
  if (stats.isPending) return <Skeleton className="h-12 w-full max-w-md" />
  if (stats.isError)
    return <ErrorState message={stats.error.message} onRetry={() => void stats.refetch()} />
  const { data } = stats
  const time = watchTime(data.minutes)
  const figures = [
    { value: String(data.watching), label: 'in progress' },
    {
      value: String(data.filmsCompleted + data.seriesCompleted + data.animeCompleted),
      label: 'completed',
    },
    { value: String(data.planned), label: 'on the watchlist' },
    { value: data.uniqueEpisodes.toLocaleString('en-GB'), label: 'episodes' },
    { value: `~${time.value}`, label: `${time.unit} watched` },
  ]
  return (
    <section aria-label="At a glance" className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <p className="text-muted-foreground flex flex-wrap gap-x-5 gap-y-1">
        {figures.map((f) => (
          <span key={f.label}>
            <span className="text-foreground font-medium tabular-nums">{f.value}</span> {f.label}
          </span>
        ))}
      </p>
      <SeeAll to="/stats">Statistics</SeeAll>
    </section>
  )
}

function SeeAll({ to, children }: { to: string; children: string }) {
  return (
    <Link
      to={to}
      className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-1 text-sm"
    >
      {children} <ArrowRight aria-hidden className="size-3.5" />
    </Link>
  )
}

function ContinueWatching({ entries }: { entries: LibraryEntry[] }) {
  if (entries.length === 0) return null
  return (
    <section aria-labelledby="continue-heading">
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 id="continue-heading" className="font-display text-2xl">
          Continue watching
        </h2>
        {entries.length > 6 && (
          <SeeAll to="/library?status=watching">{`All ${entries.length}`}</SeeAll>
        )}
      </div>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {entries.slice(0, 6).map((entry) => (
          <li key={entry.id}>
            <ContinueCard entry={entry} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function ContinueCard({ entry }: { entry: LibraryEntry }) {
  const queryClient = useQueryClient()
  const log = useLogEpisodes()
  const undo = useUndoLog()
  const suggest = useStatusSuggestion()
  const [busy, setBusy] = useState(false)
  const { media, progress, row } = entry
  const position = { season: row.current_season_number, episode: row.current_episode_number }
  const finished =
    progress?.total != null && progress.total > 0 && progress.watched >= progress.total
  // Shows only: when the next episode comes out, and whether that's the one up next.
  const details = useCatalogDetails(media.kind === 'series' ? parseCatalogKey(media.id) : null)
  const now = today()
  const coming = details.data ? upcoming(details.data, now) : null
  const toLog = details.data ? nextEpisode(details.data.seasons, position) : null
  const waiting =
    !!coming &&
    coming.airDate > now &&
    (!toLog ||
      toLog.season > coming.season ||
      (toLog.season === coming.season && toLog.episode >= coming.episode))

  async function logNext() {
    setBusy(true)
    try {
      const ref = parseCatalogKey(media.id)
      const seasons = ref
        ? (
            await queryClient.fetchQuery({
              queryKey: catalogKeys.details(ref),
              queryFn: ({ signal }) => loadCatalogDetails(ref, signal),
              staleTime: 30 * 60_000,
            })
          ).seasons
        : []
      const next = nextEpisode(seasons, position)
      if (!next) {
        toast.info('No next episode listed', {
          description: 'Open the title to pick an episode or change its status.',
        })
        return
      }
      const { logged } = await log.mutateAsync({ entryId: entry.id, episodes: [next], position })
      const label = `${media.title} S${next.season} E${next.episode}`
      suggest(
        row,
        'series',
        `Logged ${label}`,
        await countEpisodesWatched(entry.id),
        media.episodeCount ?? null,
        () =>
          undo.mutate(
            { entryId: entry.id, logged, position },
            {
              onSuccess: () => toast.success(`Took back ${label}`),
              onError: (error) =>
                toast.error('Couldn’t take it back', { description: error.message }),
            },
          ),
      )
    } catch (e) {
      toast.error('Couldn’t log the next episode', {
        description: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="bg-card hover:bg-accent/50 relative grid h-full grid-cols-[7rem_1fr] gap-4 rounded-2xl border p-3.5 transition-colors sm:grid-cols-[8.5rem_1fr] sm:gap-5">
      <Poster media={media} fallbackTitle={false} className="rounded-lg" />
      <div className="flex min-w-0 flex-col py-1">
        <Link
          to={`/title/${media.id}`}
          className="rounded-sm after:absolute after:inset-0 after:content-['']"
        >
          <TitlePair media={media} size="md" as="h3" />
        </Link>
        {progress && <ProgressFilament progress={progress} className="mt-auto pt-3" />}
        {coming && <p className="text-muted-foreground mt-2 text-xs">{airingLine(coming, now)}</p>}
        {media.kind === 'series' ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void logNext()}
            disabled={busy || finished || waiting}
            aria-label={
              finished
                ? `${media.title}: all caught up`
                : waiting
                  ? `${media.title}: caught up until ${airingLine(coming, now)}`
                  : `Log next episode of ${media.title}`
            }
            className={
              progress ? 'relative z-10 mt-3 self-start' : 'relative z-10 mt-auto self-start'
            }
          >
            {busy ? <Spines /> : !waiting && <Plus data-icon="inline-start" aria-hidden />}
            {finished ? 'All caught up' : waiting ? 'Caught up' : 'Next episode'}
          </Button>
        ) : (
          <p className="text-muted-foreground mt-auto text-sm">Open to mark it watched</p>
        )}
      </div>
    </article>
  )
}

function RecentlyAdded({ entries }: { entries: LibraryEntry[] }) {
  const added = [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6)
  return (
    <section aria-labelledby="added-heading">
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 id="added-heading" className="font-display text-2xl">
          Recently added
        </h2>
        <SeeAll to="/library">Library</SeeAll>
      </div>
      <ul className={ROW}>
        {added.map((entry) => (
          <li key={entry.id}>
            <PosterCard media={entry.media} status={entry.status} isFavorite={entry.isFavorite} />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** A row of what people who liked the same titles went on to. Quiet until it has some. */
function WatchNext({ library }: { library: LibraryEntry[] }) {
  const recommended = useRecommended()
  const list = notYetAdded(recommended.data?.recommendations ?? [], library).slice(0, 10)
  if (list.length === 0) return null
  return (
    <section aria-labelledby="next-heading" className="min-w-0">
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 id="next-heading" className="font-display text-2xl">
          What to watch next
        </h2>
        <SeeAll to="/next">See all</SeeAll>
      </div>
      <ul className="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:scroll-px-0 sm:px-0">
        {list.map(({ item, because }) => (
          <li key={item.key} className="w-32 shrink-0 snap-start sm:w-36">
            <RelatedCard
              item={item}
              entry={undefined}
              canAdd
              note={becauseLine(because.slice(0, 1))}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** A quiet strip of what's popular in the catalogue, minus what's already tracked. */
function Popular({ library }: { library: LibraryEntry[] }) {
  const popular = useCatalogSearch({ mode: 'browse', kind: 'all', sort: 'popularity' })
  const mine = new Set(library.map((e) => e.media.id))
  const items = (popular.data?.pages[0]?.results ?? []).filter((i) => !mine.has(i.key)).slice(0, 6)
  if (!popular.isPending && !popular.isError && items.length === 0) return null
  return (
    <section aria-labelledby="popular-heading">
      <h2 id="popular-heading" className="font-display mb-3 text-2xl">
        Popular now
      </h2>
      {popular.isPending ? (
        <div
          role="status"
          aria-label="Loading popular titles"
          className="grid gap-3 sm:grid-cols-2"
        >
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : popular.isError ? (
        <ErrorState message={popular.error.message} onRetry={() => void popular.refetch()} />
      ) : (
        <ul className="grid gap-x-8 sm:grid-cols-2">
          {items.map((item) => (
            <li key={item.key}>
              <PopularRow media={toMediaSummary(item)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function PopularRow({ media }: { media: MediaSummary }) {
  return (
    <article className="hover:bg-accent/60 relative grid grid-cols-[2.75rem_1fr] items-center gap-3 rounded-xl px-2 py-2.5 transition-colors">
      <Poster media={media} fallbackTitle={false} className="rounded-md shadow-none" />
      <div className="min-w-0">
        <Link
          to={`/title/${media.id}`}
          className="block rounded-sm after:absolute after:inset-0 after:content-['']"
        >
          <TitlePair media={media} size="sm" as="h3" truncate />
        </Link>
        <p className="text-muted-foreground truncate text-xs">
          {[media.releaseYear, kindLabel(media), languageName(media.originalLanguage)]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
    </article>
  )
}
