import { ChartColumn, Search } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { PosterCard } from '@/components/media/PosterCard'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthProvider'
import { titleRouteId } from '@/features/library/queries'
import { usePreferences } from '@/features/preferences/usePreferences'
import { BarList } from '@/features/stats/charts'
import { useMyStats, type Stats } from '@/features/stats/queries'
import { foldTail, watchTime } from '@/features/stats/scale'
import { languageName } from '@/lib/format'
import { ShelfLoader } from '@/components/feedback/ShelfLoader'

export function StatsPage() {
  const { configured } = useAuth()
  return (
    <div className="space-y-12">
      <header>
        <h1 className="font-display text-4xl sm:text-5xl">Statistics</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Only you see this page. Your profile shares numbers only if you turn that on.
        </p>
      </header>
      {configured ? (
        <LiveStats />
      ) : (
        <EmptyState icon={ChartColumn} title="Statistics need an account">
          Sign in to see what your watching adds up to.
        </EmptyState>
      )}
    </div>
  )
}

function LiveStats() {
  const stats = useMyStats()

  if (stats.isPending) {
    return <ShelfLoader label="Counting it all up…" />
  }
  if (stats.isError)
    return <ErrorState message={stats.error.message} onRetry={() => void stats.refetch()} />
  if (stats.data.titles === 0) {
    return (
      <EmptyState
        icon={ChartColumn}
        title="Nothing to count yet"
        action={
          <Button asChild>
            <Link to="/search">
              <Search data-icon="inline-start" aria-hidden />
              Find a title
            </Link>
          </Button>
        }
      >
        Add what you’ve watched and your totals build up from there.
      </EmptyState>
    )
  }
  return <StatsView stats={stats.data} />
}

function StatsView({ stats }: { stats: Stats }) {
  const [preferences] = usePreferences()
  const time = watchTime(stats.minutes)
  const untimed = stats.watches - stats.timedWatches
  const languages = foldTail(
    stats.languages.map((l) => ({ label: languageName(l.code) ?? l.code, count: l.count })),
    7,
  )

  return (
    <>
      {/* The totals as prose, the way Home and the library give them: no grid of cards. */}
      <section aria-label="Totals" className="space-y-2.5">
        <p className="text-4xl leading-tight font-medium tabular-nums">
          {time.value} {time.unit} watched
        </p>
        <Totals stats={stats} />
        <p className="text-muted-foreground max-w-xl pt-1 text-sm">
          An estimate, from the length of each film completed and episode watched.
          {untimed > 0 &&
            ` ${untimed === 1 ? '1 of them has' : `${untimed} of them have`} no known length and ${untimed === 1 ? 'isn’t' : 'aren’t'} counted.`}
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {stats.genres.length > 0 && (
          <Panel title="Top genres" note="Titles you’ve started, by genre">
            <BarList
              label="Titles per genre"
              rows={stats.genres.map((g) => ({ label: g.name, count: g.count }))}
            />
          </Panel>
        )}
        {languages.length > 0 && (
          <Panel title="Languages" note="Titles you’ve started, by original language">
            <BarList label="Titles per language" rows={languages} />
          </Panel>
        )}
      </div>

      {preferences.ratingsEnabled && stats.topRated.length > 0 && (
        <section aria-labelledby="top-rated">
          <h2 id="top-rated" className="section-label mb-3">
            Highest rated
          </h2>
          <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
            {stats.topRated.map((t) => (
              <li key={t.id}>
                <PosterCard
                  rating={t.rating}
                  media={{
                    id: titleRouteId(t),
                    title: t.title,
                    originalTitle: t.original_title,
                    originalLanguage: t.original_language,
                    kind: t.kind,
                    category: t.category,
                    releaseYear: t.release_year,
                    posterUrl: t.poster_url,
                  }}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

/** A count, lit against its muted label. */
function Count({ n }: { n: number }) {
  return <span className="text-foreground font-medium">{n.toLocaleString('en-GB')}</span>
}

/**
 * "4 films and 3 anime completed · 44 episodes watched": what's behind the hours. Two facts,
 * so on a phone they stack as two lines rather than wrap with a stray dot.
 */
function Totals({ stats }: { stats: Stats }) {
  const done = (
    [
      [stats.filmsCompleted, 'film', 'films'],
      [stats.seriesCompleted, 'series', 'series'],
      [stats.animeCompleted, 'anime', 'anime'],
    ] as const
  ).filter(([n]) => n > 0)
  const completed =
    done.length === 0 ? (
      'Nothing completed yet'
    ) : (
      <>
        {done.map(([n, one, many], i) => (
          <Fragment key={one}>
            {i > 0 && (i === done.length - 1 ? ' and ' : ', ')}
            <Count n={n} /> {n === 1 ? one : many}
          </Fragment>
        ))}{' '}
        completed
      </>
    )
  const episodes = stats.uniqueEpisodes > 0 && (
    <>
      <Count n={stats.uniqueEpisodes} /> {stats.uniqueEpisodes === 1 ? 'episode' : 'episodes'}{' '}
      watched
    </>
  )
  return (
    <p className="text-muted-foreground sm:text-lg">
      <span className="max-sm:block">{completed}</span>
      {episodes && (
        <>
          <span className="max-sm:hidden"> · </span>
          <span className="max-sm:block">{episodes}</span>
        </>
      )}
    </p>
  )
}

function Panel({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  const id = `stats-${title.toLowerCase().replace(/[^a-z]+/g, '-')}`
  return (
    <section aria-labelledby={id} className="bg-card min-w-0 rounded-2xl p-5 sm:p-6">
      <h2 id={id} className="section-label">
        {title}
      </h2>
      <p className="text-muted-foreground mt-1 mb-5 text-sm">{note}</p>
      {children}
    </section>
  )
}
