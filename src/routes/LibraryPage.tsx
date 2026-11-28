import { LayoutGrid, Library as LibraryIcon, List, Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { EmptyState } from '@/components/feedback/EmptyState'
import { SampleDataNote } from '@/components/feedback/SampleDataNote'
import { MediaRow } from '@/components/media/MediaRow'
import { PosterCard } from '@/components/media/PosterCard'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { sampleLibrary } from '@/dev/fixtures'
import { LiveLibrary } from '@/features/library/LiveLibrary'
import { usePreferences } from '@/features/preferences/usePreferences'
import { isSupabaseConfigured } from '@/lib/config'
import { statusMeta } from '@/lib/status'
import { LIBRARY_STATUSES, type LibraryStatus } from '@/types/media'

type Tab = 'all' | LibraryStatus
type View = 'grid' | 'list'
const VIEW_KEY = 'noqueue-library-view'

function isTab(value: string | null): value is Tab {
  return value === 'all' || LIBRARY_STATUSES.includes(value as LibraryStatus)
}

export function LibraryPage() {
  return isSupabaseConfigured ? <LiveLibrary /> : <SampleLibrary />
}

/** Preview mode (no Supabase configured): the bundled sample library. */
function SampleLibrary() {
  const [params, setParams] = useSearchParams()
  const [preferences] = usePreferences()
  const statusParam = params.get('status')
  const tab: Tab = isTab(statusParam) ? statusParam : 'all'
  const [view, setView] = useState<View>(() =>
    localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid',
  )

  const entries = sampleLibrary
    .filter((entry) => tab === 'all' || entry.status === tab)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  function changeTab(value: string) {
    setParams(value === 'all' ? {} : { status: value }, { replace: true })
  }

  function changeView(value: string) {
    if (value !== 'grid' && value !== 'list') return
    setView(value)
    localStorage.setItem(VIEW_KEY, value)
  }

  const countFor = (t: Tab) =>
    t === 'all' ? sampleLibrary.length : sampleLibrary.filter((e) => e.status === t).length

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-4xl sm:text-5xl">Library</h1>
        <ToggleGroup
          type="single"
          aria-label="Layout"
          value={view}
          onValueChange={changeView}
          className="bg-secondary rounded-xl p-1"
        >
          <ToggleGroupItem
            value="grid"
            aria-label="Poster grid"
            className="data-[state=on]:bg-background size-9 rounded-lg data-[state=on]:shadow-sm"
          >
            <LayoutGrid aria-hidden className="size-4" />
          </ToggleGroupItem>
          <ToggleGroupItem
            value="list"
            aria-label="List"
            className="data-[state=on]:bg-background size-9 rounded-lg data-[state=on]:shadow-sm"
          >
            <List aria-hidden className="size-4" />
          </ToggleGroupItem>
        </ToggleGroup>
      </header>

      <Tabs value={tab} onValueChange={changeTab}>
        <div className="-mx-4 [scrollbar-width:none] overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <TabsList className="h-11 w-max">
            {(['all', ...LIBRARY_STATUSES] as Tab[]).map((t) => (
              <TabsTrigger key={t} value={t} className="h-9 gap-2 px-3.5">
                {t === 'all' ? 'All' : statusMeta[t].label}
                <span className="text-muted-foreground text-xs tabular-nums">{countFor(t)}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </Tabs>

      <SampleDataNote />

      {entries.length === 0 ? (
        <EmptyState
          icon={LibraryIcon}
          title={
            tab === 'all'
              ? 'Your library is empty'
              : `Nothing ${statusMeta[tab].label.toLowerCase()}`
          }
          action={
            <Button asChild>
              <Link to="/search">
                <Search data-icon="inline-start" aria-hidden />
                Find a title
              </Link>
            </Button>
          }
        >
          Search for a film, series or anime and add it to start your library.
        </EmptyState>
      ) : view === 'grid' ? (
        <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {entries.map((entry) => (
            <li key={entry.id}>
              <PosterCard
                media={entry.media}
                status={tab === 'all' ? entry.status : undefined}
                isFavorite={entry.isFavorite}
                progress={entry.status === 'watching' ? entry.progress : null}
              />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="divide-border/60 -mx-3 divide-y">
          {entries.map((entry) => (
            <li key={entry.id}>
              <MediaRow entry={entry} showRating={preferences.ratingsEnabled} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
