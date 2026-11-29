import { ChartColumn, Search } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { PosterCard } from '@/components/media/PosterCard'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/AuthProvider'
import { titleRouteId } from '@/features/library/queries'
import { usePreferences } from '@/features/preferences/usePreferences'
import { ActivityChart, BarList } from '@/features/stats/charts'
import { useMyStats, type Stats } from '@/features/stats/queries'
import { foldTail, watchTime } from '@/features/stats/scale'
import { languageName } from '@/lib/format'
import { cn } from '@/lib/utils'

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
  const [year, setYear] = useState<number>()
  const stats = useMyStats(year)

  if (stats.isPending) {
    return (
      <div role="status" aria-label="Loading statistics" className="space-y-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    )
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
        Add a title and log what you watch. Your totals and charts build up from there.
      </EmptyState>
    )
  }
  return (
    <StatsView
      stats={stats.data}
      updating={stats.isPlaceholderData}
      year={year ?? stats.data.year}
      onYear={setYear}
    />
  )
}

function StatsView({
  stats,
  updating,
  year,
  onYear,
}: {
  stats: Stats
  updating: boolean
  year: number
  onYear: (year: number) => void
}) {
  const [preferences] = usePreferences()
  const time = watchTime(stats.minutes)
  const untimed = stats.watches - stats.timedWatches
  const thisYear = new Date().getFullYear()
  const years = [...new Set([thisYear, year, ...stats.years.map((y) => y.year)])].sort(
    (a, b) => b - a,
  )
  const languages = foldTail(
    stats.languages.map((l) => ({ label: languageName(l.code) ?? l.code, count: l.count })),
    7,
  )
  const inYear = stats.months.reduce((sum, m) => sum + m.films + m.episodes, 0)

  return (
    <>
      <section aria-label="Totals" className="space-y-8">
        <div>
          <p className="text-muted-foreground text-sm">Time watched (estimate)</p>
          <p className="mt-1 text-5xl font-semibold sm:text-6xl">
            {time.value} <span className="text-muted-foreground text-2xl">{time.unit}</span>
          </p>
          <p className="text-muted-foreground mt-2 max-w-xl text-sm">
            From the runtimes of viewings you logged, rewatches included.
            {untimed > 0 &&
              ` ${untimed === 1 ? '1 viewing has' : `${untimed} viewings have`} no known runtime and ${untimed === 1 ? 'isn’t' : 'aren’t'} counted.`}
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Tile label="Films finished" value={stats.filmsCompleted} />
          <Tile label="Series finished" value={stats.seriesCompleted} />
          <Tile
            label="Anime finished"
            value={stats.animeCompleted}
            note="Films and series together"
          />
          <Tile label="Watching now" value={stats.watching} />
          <Tile
            label="Episodes watched"
            value={stats.uniqueEpisodes}
            note="Each counted once; specials excluded"
          />
          <Tile
            label="Episode viewings"
            value={stats.episodeWatches}
            note="Rewatches included; specials excluded"
          />
          <Tile label="Film viewings" value={stats.filmWatches} />
          <Tile label="Rewatches" value={stats.rewatches} />
        </dl>
      </section>

      <Panel
        title="Watch activity"
        action={
          <NativeSelect
            aria-label="Year"
            value={year}
            onChange={(e) => onYear(Number(e.target.value))}
            className="w-28"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </NativeSelect>
        }
      >
        <div
          className={cn('transition-opacity', updating && 'opacity-50')}
          aria-busy={updating || undefined}
        >
          {inYear > 0 ? (
            <ActivityChart months={stats.months} year={stats.year} />
          ) : (
            <p className="text-muted-foreground py-10 text-center text-sm">
              Nothing logged in {stats.year}.
            </p>
          )}
        </div>
      </Panel>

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
        {stats.years.length > 1 && (
          <Panel title="By year" note="Viewings logged each year">
            <BarList
              label="Viewings per year"
              rows={[...stats.years]
                .reverse()
                .map((y) => ({ label: String(y.year), count: y.watches }))}
            />
          </Panel>
        )}
      </div>

      {preferences.ratingsEnabled && stats.topRated.length > 0 && (
        <section aria-labelledby="top-rated">
          <h2 id="top-rated" className="font-display mb-5 text-2xl">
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

function Tile({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="bg-card rounded-2xl border p-4">
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="mt-1">
        <span className="text-3xl font-semibold">{value.toLocaleString('en-GB')}</span>
        {note && <span className="text-muted-foreground mt-1 block text-xs">{note}</span>}
      </dd>
    </div>
  )
}

function Panel({
  title,
  note,
  action,
  children,
}: {
  title: string
  note?: string
  action?: ReactNode
  children: ReactNode
}) {
  const id = `stats-${title.toLowerCase().replace(/[^a-z]+/g, '-')}`
  return (
    <section aria-labelledby={id} className="bg-card min-w-0 rounded-2xl border p-5 sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 id={id} className="font-display text-2xl">
            {title}
          </h2>
          {note && <p className="text-muted-foreground mt-1 text-sm">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}
