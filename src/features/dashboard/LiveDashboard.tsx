import { parseCatalogKey } from '@catalog/contract'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Library,
  PencilLine,
  Plus,
  Search,
  RefreshCw,
} from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { useTitleBand } from '@/components/layout/useTitleBand'
import { Facts } from '@/components/media/Facts'
import { Poster } from '@/components/media/Poster'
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
  useRefreshRecommended,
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
import { cn } from '@/lib/utils'
import type { MediaSummary } from '@/types/media'
import { greeting } from './greeting'
import { nextEpisode } from './nextEpisode'
import { ShelfLoader, Spines } from '@/components/feedback/ShelfLoader'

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
  const hello = (
    <>
      {greeting()}
      {identity ? <>, {identity.displayName.split(' ')[0]}</> : null}
    </>
  )

  return (
    <div className="flex flex-col gap-9 sm:gap-14">
      {watching.length > 0 ? (
        <NowWatching entries={watching} greeting={<Greeting hello={hello} entries={entries} />} />
      ) : (
        <Greeting hello={<>{hello}.</>} entries={entries} big />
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

/**
 * The page's heading: a greeting by name, and beneath it what there is in a
 * line ("248 completed · 3 watching · 15 on the watchlist"), the counts lit.
 * Above a title being watched it stays a step below that title's size.
 */
function Greeting({
  hello,
  entries,
  big = false,
}: {
  hello: ReactNode
  entries: LibraryEntry[]
  big?: boolean
}) {
  const count = (status: LibraryEntry['status']) =>
    entries.filter((e) => e.status === status).length
  const parts = [
    [count('completed'), 'completed'],
    [count('watching'), 'watching'],
    [count('planned'), 'on the watchlist'],
  ] as const
  return (
    <header className={cn('flex flex-col', big ? 'gap-3 pt-2' : 'gap-1.5')}>
      <h1
        className={cn(
          'font-display leading-tight [overflow-wrap:anywhere]',
          big ? 'text-3xl sm:text-5xl' : 'text-[1.375rem] sm:text-2xl',
        )}
      >
        {hello}
      </h1>
      <Facts
        className={cn('text-muted-foreground', !big && 'text-sm sm:text-[0.9375rem]')}
        items={parts
          .filter(([n]) => n > 0)
          .map(([n, label]) => (
            <>
              <span className="text-foreground font-medium tabular-nums">
                {n.toLocaleString('en-GB')}
              </span>{' '}
              {label}
            </>
          ))}
      />
    </header>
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

/** How many titles the band takes turns showing; the rest are a link away. */
const IN_BAND = 8

/**
 * Keeps the order the titles were first shown in while the page is open, so
 * logging an episode (which makes that title the latest) doesn't swap the
 * slide out from under you. New ones join at the end; gone ones drop out.
 */
function useSteadyOrder(entries: LibraryEntry[]) {
  const ids = entries.map((e) => e.id)
  const [order, setOrder] = useState(ids)
  const next = [
    ...order.filter((id) => ids.includes(id)),
    ...ids.filter((id) => !order.includes(id)),
  ]
  if (next.join() !== order.join()) setOrder(next)
  return next.flatMap((id) => entries.filter((e) => e.id === id))
}

/** How long a poster takes to glide between the band and the shelf. */
const GLIDE = { duration: 560, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }

const stillMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * The page's top: a greeting, then the title being watched on a band in its
 * colour, with the rest waiting on a shelf beside it. Stepping on, the next
 * one glides off the shelf into place and the one before goes to the back.
 */
function NowWatching({ entries, greeting }: { entries: LibraryEntry[]; greeting: ReactNode }) {
  const ordered = useSteadyOrder(entries)
  const shown = ordered.slice(0, IN_BAND)
  const [activeId, setActiveId] = useState<string>()
  const [moved, setMoved] = useState<1 | -1 | 0>(0)
  const at = Math.max(
    0,
    shown.findIndex((e) => e.id === activeId),
  )
  const current = shown[at]
  // Round and round: after the last comes the first again.
  const queue = [...shown.slice(at + 1), ...shown.slice(0, at)]
  const band = useTitleBand<HTMLElement>(current?.media.title)
  const stage = useRef<HTMLDivElement>(null)
  const shelf = useRef<HTMLUListElement>(null)
  // Where each poster was before a step, relative to the stage.
  const places = useRef(new Map<string, DOMRect>())
  const [fit, setFit] = useState(4)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const many = shown.length > 1

  function where(el: HTMLElement) {
    const r = el.getBoundingClientRect()
    const o = stage.current?.getBoundingClientRect()
    return new DOMRect(r.left - (o?.left ?? 0), r.top - (o?.top ?? 0), r.width, r.height)
  }

  function go(index: number, direction: 1 | -1) {
    const target = shown[(index + shown.length) % shown.length]
    if (!target || target.id === current?.id) return
    // Going on, the ones passed go to the back of the shelf: they fade in there
    // rather than fly across it.
    const steps = (shown.indexOf(target) - at + shown.length) % shown.length
    const toBack = new Set(
      direction === 1 ? [current, ...queue.slice(0, steps - 1)].map((e) => e?.id) : [],
    )
    places.current = new Map()
    for (const el of stage.current?.querySelectorAll<HTMLElement>('[data-flip]') ?? []) {
      const id = el.dataset.flip
      if (id && !toBack.has(id) && el.offsetWidth > 0) places.current.set(id, where(el))
    }
    setMoved(direction)
    setActiveId(target.id)
  }

  // Each poster starts where it was and glides to where it is now.
  useLayoutEffect(() => {
    if (!moved || !stage.current) return
    const still = stillMotion()
    for (const el of stage.current.querySelectorAll<HTMLElement>('[data-flip]')) {
      if (el.offsetWidth === 0) continue
      for (const running of el.getAnimations()) running.cancel()
      if (still) continue
      const now = where(el)
      const was = el.dataset.flip ? places.current.get(el.dataset.flip) : undefined
      if (!was) {
        el.animate(
          [
            { opacity: 0, transform: `translateX(${moved * 24}px)` },
            { opacity: 1, transform: 'none' },
          ],
          { ...GLIDE, fill: 'backwards' },
        )
        continue
      }
      const dx = was.x - now.x
      const dy = was.y - now.y
      const scale = was.width / now.width
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(scale - 1) < 0.01) continue
      el.animate(
        [{ transform: `translate(${dx}px, ${dy}px) scale(${scale})` }, { transform: 'none' }],
        GLIDE,
      )
    }
    places.current = new Map()
  }, [current?.id, moved])

  // As many as the shelf has room for; the rest come round in turn.
  useEffect(() => {
    const ul = shelf.current
    if (!ul) return
    const measure = () => {
      const item = ul.querySelector('li')
      if (!item || item.offsetWidth === 0) return
      const gap = parseFloat(getComputedStyle(ul).columnGap) || 0
      setFit(Math.max(1, Math.floor((ul.clientWidth + gap) / (item.offsetWidth + gap))))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(ul)
    return () => observer.disconnect()
  }, [many])

  if (!current) return null
  return (
    <section
      ref={band}
      aria-label="Watching"
      aria-roledescription={many ? 'carousel' : undefined}
      className="mb-8 flex min-w-0 flex-col gap-5 pt-2 outline-none sm:gap-6"
      // mb-8 clears the 32px the band's colour runs on below this section, so what follows
      // sits the usual section gap from the colour's edge, not inside it.
      // With focus anywhere in the band, the arrow keys step through the shows.
      onKeyDown={(e) => {
        if (!many || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
        if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return
        e.preventDefault()
        const section = e.currentTarget
        if (e.key === 'ArrowRight') go(at + 1, 1)
        else go(at - 1, -1)
        // A focused button in the slide that left goes with it: keep focus in the band.
        requestAnimationFrame(() => {
          if (!section.contains(document.activeElement)) section.focus({ preventScroll: true })
        })
      }}
      tabIndex={-1}
    >
      {greeting}
      <div
        ref={stage}
        className="grid touch-pan-y grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-4 sm:grid-cols-[fit-content(34rem)_minmax(0,1fr)] sm:items-end sm:gap-x-10 sm:gap-y-5"
        onTouchStart={(e) => {
          const t = e.touches[0]
          touch.current = t ? { x: t.clientX, y: t.clientY } : null
        }}
        onTouchEnd={(e) => {
          const start = touch.current
          const t = e.changedTouches[0]
          touch.current = null
          if (!many || !start || !t) return
          const dx = t.clientX - start.x
          if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(t.clientY - start.y)) return
          if (dx < 0) go(at + 1, 1)
          else go(at - 1, -1)
        }}
      >
        <div className="col-span-2 sm:col-span-1">
          {/* Every title, unseen in the same spot, so the band is always as tall
              and wide as the largest of them and doesn't jump when stepping on. */}
          <div className="grid">
            {shown.map((entry) =>
              entry.id === current.id ? null : (
                <div key={entry.id} aria-hidden inert className="invisible [grid-area:1/1]">
                  <WatchingSlide entry={entry} moved={0} ghost />
                </div>
              ),
            )}
            <div className="grid [grid-area:1/1]">
              <WatchingSlide key={current.id} entry={current} moved={moved} />
            </div>
          </div>
        </div>
        {many && (
          <div className="flex items-center gap-4 sm:hidden">
            <Dots shown={shown} at={at} go={go} />
          </div>
        )}
        {many && (
          <ul
            ref={shelf}
            aria-label="Up next"
            className="flex justify-end gap-2 sm:justify-start sm:gap-3 sm:pb-1"
          >
            {queue.slice(0, fit).map((entry, i) => (
              <li
                key={entry.id}
                className="w-8 shrink-0 sm:w-[5.25rem] max-sm:[&:nth-child(n+4)]:hidden"
              >
                <button
                  type="button"
                  onClick={() => go(shown.indexOf(entry), 1)}
                  aria-label={`Show ${entry.media.title}`}
                  className="block w-full rounded-[14px] transition-opacity duration-300 hover:opacity-100 focus-visible:opacity-100"
                  style={{ opacity: Math.max(0.3, 0.75 - i * 0.14) }}
                >
                  <div data-flip={entry.id} className="origin-top-left">
                    <Poster
                      media={entry.media}
                      fallbackTitle={false}
                      className="max-sm:rounded-md max-sm:shadow-none"
                    />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
        {many && (
          <div className="col-span-2 flex items-center justify-between gap-4 max-sm:hidden">
            <div className="flex items-center">
              <Dots shown={shown} at={at} go={go} />
              {ordered.length > IN_BAND && (
                <span className="ml-2">
                  <SeeAll to="/library?status=watching">{`All ${ordered.length}`}</SeeAll>
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                size="icon"
                variant="glass"
                aria-label="Previous"
                onClick={() => go(at - 1, -1)}
              >
                <ChevronLeft aria-hidden />
              </Button>
              <Button size="icon" variant="glass" aria-label="Next" onClick={() => go(at + 1, 1)}>
                <ChevronRight aria-hidden />
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

/** Which of the titles being watched is in the band, and a way to jump to any. */
function Dots({
  shown,
  at,
  go,
}: {
  shown: LibraryEntry[]
  at: number
  go: (index: number, direction: 1 | -1) => void
}) {
  return (
    <div className="flex items-center">
      {shown.map((entry, i) => (
        <button
          key={entry.id}
          type="button"
          onClick={() => go(i, i > at ? 1 : -1)}
          aria-label={`Show ${entry.media.title}`}
          aria-current={i === at ? 'true' : undefined}
          className="group flex h-8 items-center px-1"
        >
          <span className="bg-foreground/25 group-hover:bg-foreground/50 group-aria-current:bg-foreground block h-1.5 w-1.5 rounded-full transition-all group-aria-current:w-5" />
        </button>
      ))}
    </div>
  )
}

/** One title being watched: its poster, where you're up to, and a button to log the next episode. */
function WatchingSlide({
  entry,
  moved,
  ghost = false,
}: {
  entry: LibraryEntry
  moved: 1 | -1 | 0
  /** Laid out only to hold the band's size: no poster, nothing to find or focus. */
  ghost?: boolean
}) {
  const queryClient = useQueryClient()
  const log = useLogEpisodes()
  const undo = useUndoLog()
  const suggest = useStatusSuggestion()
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

  const titleId = ghost ? undefined : `now-${entry.id}`
  return (
    <div className="relative grid grid-cols-[6.25rem_1fr] content-end items-end gap-x-4 gap-y-4.5 sm:grid-cols-[7.5rem_1fr] sm:grid-rows-[1fr_auto] sm:gap-x-6.5 sm:gap-y-2">
      {ghost ? (
        <div className="aspect-[2/3] sm:row-span-2" />
      ) : (
        <div data-flip={entry.id} className="origin-top-left sm:row-span-2">
          <Poster media={media} priority fallbackTitle={false} className="shadow-poster-lift" />
        </div>
      )}
      <div
        className={cn(
          'flex min-w-0 flex-col gap-1.5 pb-0.5 sm:gap-2',
          moved !== 0 && 'animate-in fade-in-0 duration-500 ease-out motion-reduce:animate-none',
          moved === 1 && 'slide-in-from-right-6',
          moved === -1 && 'slide-in-from-left-6',
        )}
      >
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
  )
}

/** A row of what people who liked the same titles went on to. Quiet until it has some. */
function WatchNext({ library }: { library: LibraryEntry[] }) {
  const recommended = useRecommended()
  const refresh = useRefreshRecommended()
  const list = notYetAdded(recommended.data?.recommendations ?? [], library).slice(0, 10)
  if (list.length === 0) return null
  return (
    <section aria-labelledby="next-heading" className="min-w-0">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 id="next-heading" className="section-label">
          What to watch next
        </h2>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => refresh.mutate()}
            disabled={refresh.isPending}
            className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-1.5 text-sm transition-colors disabled:opacity-60"
          >
            <RefreshCw
              aria-hidden
              className={cn(
                'size-3.5',
                refresh.isPending && 'animate-spin motion-reduce:animate-none',
              )}
            />
            {refresh.isPending ? 'Finding others…' : 'Show others'}
          </button>
          <SeeAll to="/next">See all</SeeAll>
        </div>
      </div>
      {/* Sized and snapped like the poster rails on profiles (DESIGN.md, Layout). */}
      <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-5 overflow-x-auto overscroll-x-contain px-4 pb-3 sm:mx-0 sm:scroll-px-0 sm:px-0">
        {list.map(({ item, because }) => (
          <li key={item.key} className="w-[clamp(8.5rem,28vw,10.5rem)] shrink-0 snap-start">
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
