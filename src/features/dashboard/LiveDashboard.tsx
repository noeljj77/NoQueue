import { parseCatalogKey } from '@catalog/contract'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Library, PencilLine, Plus, Search } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { useTitleBand } from '@/components/layout/useTitleBand'
import { Poster } from '@/components/media/Poster'
import { PosterCard } from '@/components/media/PosterCard'
import { TitlePair } from '@/components/media/TitlePair'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { useIdentity } from '@/features/account/useIdentity'
import { loadCatalogDetails } from '@/features/catalog/api'
import { ManualAddDialog } from '@/features/catalog/ManualAddDialog'
import {
  catalogKeys,
  toMediaSummary,
  useCatalogDetails,
  useCatalogMeta,
  useCatalogSearch,
  useRecommended,
} from '@/features/catalog/queries'
import { COMMON_LANGUAGES } from '@/features/catalog/searchFilters'
import { RelatedCard } from '@/features/catalog/title/RelatedTitles'
import { today } from '@/features/library/entry'
import { airingLine, upcoming } from '@/features/watch/airing'
import { useMyLibrary, type LibraryEntry } from '@/features/library/queries'
import { becauseLine, notYetAdded } from '@/features/recommended/recommended'
import { ShowcaseInvite } from '@/features/showcase/ShowcaseInvite'
import { countEpisodesWatched, useLogEpisodes, useUndoLog } from '@/features/watch/queries'
import { useStatusSuggestion } from '@/features/watch/useStatusSuggestion'
import { episodePosition, kindLabel, languageName } from '@/lib/format'
import type { MediaSummary } from '@/types/media'
import { greeting } from './greeting'
import { nextEpisode } from './nextEpisode'
import { ShelfLoader, Spines } from '@/components/feedback/ShelfLoader'

// Phones: a rail that runs off the edge. Wider: whole rows of cards.
const ROW =
  'grid gap-x-3 gap-y-8 max-sm:rail max-sm:-mx-4 max-sm:auto-cols-[7.75rem] max-sm:pb-1 max-sm:[--rail-pad:1rem] sm:grid-cols-3 sm:gap-x-4.5 lg:grid-cols-6'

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

  const entries = library.data ?? []
  // What was touched last comes first.
  const watching = entries
    .filter((e) => e.status === 'watching')
    .sort((a, b) => b.row.updated_at.localeCompare(a.row.updated_at))
  const [current, ...alsoWatching] = watching
  const hello = (
    <>
      {greeting()}
      {identity ? <>, {identity.displayName.split(' ')[0]}</> : null}
    </>
  )

  return (
    <div className="flex flex-col gap-10 sm:gap-14">
      {current ? (
        <NowWatching entry={current} hello={hello} counts={<Counts entries={entries} />} />
      ) : (
        <header className="flex flex-col gap-3 pt-2">
          <h1 className="font-display text-3xl leading-tight [overflow-wrap:anywhere] sm:text-5xl">
            {hello}.
          </h1>
          {entries.length > 0 && (
            <p className="text-muted-foreground">
              <Counts entries={entries} />
            </p>
          )}
        </header>
      )}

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
          <div className="empty:hidden">
            <ShowcaseInvite
              finished={library.data.filter((e) => e.status === 'completed').length}
            />
          </div>
          <AlsoWatching entries={alsoWatching} />
          <div className="empty:hidden">
            <WatchNext library={library.data} />
          </div>
        </>
      )}

      <div className="empty:hidden">
        <Popular library={library.data ?? []} />
      </div>
      {/* On a phone the search page offers this. */}
      <p className="text-muted-foreground flex items-center gap-1 text-sm max-sm:hidden">
        Not in the catalogue?
        <Button variant="ghost" size="sm" onClick={addManually}>
          <PencilLine data-icon="inline-start" aria-hidden />
          Add manually
        </Button>
      </p>
      <ManualAddDialog key={opening} open={adding} onOpenChange={setAdding} />
    </div>
  )
}

/** "6 completed, 1 watching, 2 on the watchlist": what there is, in a line. */
function Counts({ entries }: { entries: LibraryEntry[] }) {
  const count = (status: LibraryEntry['status']) =>
    entries.filter((e) => e.status === status).length
  const parts = [
    [count('completed'), 'completed'],
    [count('watching'), 'watching'],
    [count('planned'), 'on the watchlist'],
  ] as const
  return parts
    .filter(([n]) => n > 0)
    .map(([n, label]) => `${n.toLocaleString('en-GB')} ${label}`)
    .join(', ')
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

/** The page's top: a greeting, then the title being watched, on a band in its colour. */
function NowWatching({
  entry,
  hello,
  counts,
}: {
  entry: LibraryEntry
  hello: ReactNode
  counts: ReactNode
}) {
  const queryClient = useQueryClient()
  const log = useLogEpisodes()
  const undo = useUndoLog()
  const suggest = useStatusSuggestion()
  const band = useTitleBand<HTMLElement>(entry.media.title)
  const [busy, setBusy] = useState(false)
  const { media, progress, row } = entry
  const isSeries = media.kind === 'series'
  const position = { season: row.current_season_number, episode: row.current_episode_number }
  const finished =
    progress?.total != null && progress.total > 0 && progress.watched >= progress.total
  // Shows only: what's up next, and when it comes out if it isn't out yet.
  const details = useCatalogDetails(isSeries ? parseCatalogKey(media.id) : null)
  const now = today()
  const coming = details.data ? upcoming(details.data, now) : null
  const toLog = details.data ? nextEpisode(details.data.seasons, position) : null
  const waiting =
    !!coming &&
    coming.airDate > now &&
    (!toLog ||
      toLog.season > coming.season ||
      (toLog.season === coming.season && toLog.episode >= coming.episode))
  const seasonLength = toLog
    ? details.data?.seasons.find((s) => s.number === toLog.season)?.episodeCount
    : null
  const original =
    media.originalTitle && media.originalTitle.trim() !== media.title.trim()
      ? media.originalTitle
      : null

  const line = !isSeries
    ? [media.releaseYear, kindLabel(media)].filter(Boolean).join(' · ')
    : finished
      ? 'All caught up'
      : waiting
        ? airingLine(coming, now)
        : toLog
          ? `Season ${toLog.season} · Episode ${toLog.episode}${seasonLength ? ` of ${seasonLength}` : ''}`
          : episodePosition(progress)
            ? `Watched up to ${episodePosition(progress)}`
            : kindLabel(media)

  const markLabel = finished
    ? 'All caught up'
    : waiting
      ? 'Caught up'
      : toLog
        ? toLog.season !== position.season && position.episode != null
          ? `Mark S${toLog.season} E${toLog.episode} watched`
          : `Mark episode ${toLog.episode} watched`
        : 'Mark next episode watched'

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

  const titleId = `now-${entry.id}`
  return (
    <section ref={band} aria-labelledby={titleId} className="flex flex-col gap-5 pt-2 sm:gap-6">
      <div className="text-[0.8125rem] sm:text-[0.9375rem]">
        <h1 className="inline">{hello}</h1>
        <span className="text-muted-foreground"> · {counts}</span>
      </div>
      <div className="relative grid grid-cols-[6.25rem_1fr] items-end gap-x-4 gap-y-4.5 sm:grid-cols-[7.5rem_1fr] sm:grid-rows-[1fr_auto] sm:gap-x-6.5 sm:gap-y-2">
        <Poster
          media={media}
          priority
          fallbackTitle={false}
          className="shadow-poster-lift sm:row-span-2"
        />
        <div className="flex min-w-0 flex-col gap-1.5 pb-0.5 sm:gap-2">
          <p className="text-muted-foreground text-[0.8125rem] sm:text-sm">Continue watching</p>
          <h2
            id={titleId}
            className="font-display text-[1.6875rem] leading-[1.05] [overflow-wrap:anywhere] sm:text-[2.5rem]"
          >
            <Link
              to={`/title/${media.id}`}
              className="rounded-sm after:absolute after:inset-0 after:content-['']"
            >
              {media.title}
            </Link>
          </h2>
          {original && (
            <p lang={media.originalLanguage ?? undefined} className="text-muted-foreground text-sm">
              {original}
            </p>
          )}
          <p className="text-muted-foreground text-[0.8125rem] tabular-nums sm:text-[0.9375rem]">
            {line}
          </p>
        </div>
        <div className="relative z-10 col-span-2 flex gap-2.5 sm:col-span-1 sm:col-start-2 sm:mt-2">
          {isSeries ? (
            <Button
              size="lg"
              onClick={() => void logNext()}
              disabled={busy || finished || waiting}
              aria-describedby={titleId}
              className="max-sm:h-12 max-sm:flex-1"
            >
              {busy ? (
                <Spines />
              ) : (
                !waiting && !finished && <Plus data-icon="inline-start" aria-hidden />
              )}
              {markLabel}
            </Button>
          ) : (
            <Button asChild size="lg" className="max-sm:h-12 max-sm:flex-1">
              <Link to={`/title/${media.id}`} aria-describedby={titleId}>
                Open
              </Link>
            </Button>
          )}
          {isSeries && (
            <Button asChild size="lg" variant="glass" className="max-sm:hidden">
              <Link to={`/title/${media.id}`} aria-describedby={titleId}>
                Open
              </Link>
            </Button>
          )}
        </div>
      </div>
    </section>
  )
}

/** Everything else in progress, after the one at the top. */
function AlsoWatching({ entries }: { entries: LibraryEntry[] }) {
  if (entries.length === 0) return null
  return (
    <section aria-labelledby="also-heading" className="min-w-0">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 id="also-heading" className="section-label">
          Also watching
        </h2>
        {entries.length > 6 && (
          <SeeAll to="/library?status=watching">{`All ${entries.length}`}</SeeAll>
        )}
      </div>
      <ul className={ROW}>
        {entries.slice(0, 6).map((entry) => (
          <li key={entry.id}>
            <PosterCard
              media={entry.media}
              isFavorite={entry.isFavorite}
              progress={entry.progress}
            />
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
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 id="next-heading" className="section-label">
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

const POPULAR_LANGUAGE_KEY = 'noqueue-popular-language'
const POPULAR_GENRE_KEY = 'noqueue-popular-genre'

/** A choice kept from an earlier visit, if it still looks like one. */
function kept(key: string, shape: RegExp) {
  const value = localStorage.getItem(key) ?? ''
  return shape.test(value) ? value : ''
}

/** A quiet strip of what's popular in the catalogue, minus what's already tracked. */
function Popular({ library }: { library: LibraryEntry[] }) {
  // Remembered on this device, so Home opens on the same language and genre.
  const [language, setLanguage] = useState(() => kept(POPULAR_LANGUAGE_KEY, /^[a-z]{2,3}$/))
  const [genre, setGenre] = useState(() => kept(POPULAR_GENRE_KEY, /^\d{1,7}$/))
  function choose(key: string, value: string, set: (value: string) => void) {
    set(value)
    if (value) localStorage.setItem(key, value)
    else localStorage.removeItem(key)
  }
  const meta = useCatalogMeta()
  const popular = useCatalogSearch({
    mode: 'browse',
    kind: 'all',
    sort: 'popularity',
    language: language || undefined,
    genre: genre ? Number(genre) : undefined,
  })
  const mine = new Set(library.map((e) => e.media.id))
  const items = (popular.data?.pages[0]?.results ?? []).filter((i) => !mine.has(i.key)).slice(0, 6)
  const narrowed = !!language || !!genre
  if (!narrowed && !popular.isPending && !popular.isError && items.length === 0) return null

  // Films and series share most genre ids; the few they don't still find one or the other.
  const genres = [
    ...new Map(
      [...(meta.data?.genres.movie ?? []), ...(meta.data?.genres.series ?? [])].map((g) => [
        g.id,
        g,
      ]),
    ).values(),
  ].sort((a, b) => a.name.localeCompare(b.name))
  const common = new Set(COMMON_LANGUAGES.map((l) => l.code))
  const otherLanguages = (meta.data?.languages ?? []).filter((l) => !common.has(l.code))
  const genreName = genres.find((g) => String(g.id) === genre)?.name

  return (
    <section aria-labelledby="popular-heading">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id="popular-heading" className="section-label">
          Popular now
        </h2>
        <div className="flex gap-2 max-sm:w-full">
          <NativeSelect
            aria-label="Language"
            className="w-40 max-sm:flex-1"
            value={language}
            onChange={(e) => choose(POPULAR_LANGUAGE_KEY, e.target.value, setLanguage)}
          >
            <option value="">Any language</option>
            <optgroup label="Common">
              {COMMON_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </optgroup>
            {otherLanguages.length > 0 && (
              <optgroup label="All languages">
                {otherLanguages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </optgroup>
            )}
          </NativeSelect>
          <NativeSelect
            aria-label="Genre"
            className="w-40 max-sm:flex-1"
            value={genre}
            onChange={(e) => choose(POPULAR_GENRE_KEY, e.target.value, setGenre)}
          >
            <option value="">Any genre</option>
            {genres.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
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
      ) : items.length === 0 ? (
        <p className="text-muted-foreground px-2 py-4 text-sm">
          {`Nothing popular${genreName ? ` in ${genreName.toLowerCase()}` : ''}${language ? ` in ${languageName(language) ?? language}` : ''} that isn’t already in your library.`}
        </p>
      ) : (
        <ul
          aria-busy={popular.isPlaceholderData}
          className="grid gap-x-8 transition-opacity aria-busy:opacity-50 sm:grid-cols-2"
        >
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
