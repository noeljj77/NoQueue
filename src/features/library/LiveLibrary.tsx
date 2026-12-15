import { LayoutGrid, Library as LibraryIcon, List, ListChecks, Search, SearchX } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { FilterBar, FilterField, type FilterChip } from '@/components/filters/FilterBar'
import { MediaRow } from '@/components/media/MediaRow'
import { PosterCard } from '@/components/media/PosterCard'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { usePreferences } from '@/features/preferences/usePreferences'
import { languageName } from '@/lib/format'
import { nothingIn, statusMeta } from '@/lib/status'
import { LIBRARY_STATUSES } from '@/types/media'
import {
  applyLibraryFilters,
  completedFacts,
  filterOptions,
  readLibraryFilters,
  SORT_LABELS,
  type LibraryFilters,
  type LibraryPatch,
  type LibraryTab,
} from './libraryFilters'
import { useMyLibrary, type LibraryEntry } from './queries'
import { SelectableEntries, SelectionBar } from './Selecting'
import { ShelfLoader } from '@/components/feedback/ShelfLoader'
import { Facts } from '@/components/media/Facts'

type View = 'grid' | 'list'
const VIEW_KEY = 'noqueue-library-view'
const GRID = 'grid grid-cols-3 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 md:grid-cols-4 xl:grid-cols-5'
const KIND_LABELS = { all: 'All types', movie: 'Films', series: 'Series', anime: 'Anime' }

function LibraryFields({
  filters,
  options,
  ratingsEnabled,
  onChange,
}: {
  filters: LibraryFilters
  options: ReturnType<typeof filterOptions>
  ratingsEnabled: boolean
  onChange: (patch: LibraryPatch) => void
}) {
  const ratings = Array.from({ length: 10 }, (_, i) => i + 1)
  return (
    <>
      <FilterField label="Type">
        {(id) => (
          <NativeSelect
            id={id}
            value={filters.kind}
            onChange={(e) =>
              onChange({ kind: e.target.value === 'all' ? undefined : e.target.value })
            }
          >
            {Object.entries(KIND_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        )}
      </FilterField>
      <FilterField label="Original language">
        {(id) => (
          <NativeSelect
            id={id}
            value={filters.language ?? ''}
            onChange={(e) => onChange({ lang: e.target.value || undefined })}
          >
            <option value="">Any language</option>
            {options.languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </NativeSelect>
        )}
      </FilterField>
      <FilterField label="Year">
        {(id) => (
          <NativeSelect
            id={id}
            value={filters.year ?? ''}
            onChange={(e) => onChange({ year: e.target.value || undefined })}
          >
            <option value="">Any year</option>
            {options.years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </NativeSelect>
        )}
      </FilterField>
      <FilterField label="Genre">
        {(id) => (
          <NativeSelect
            id={id}
            value={filters.genre ?? ''}
            onChange={(e) => onChange({ genre: e.target.value || undefined })}
          >
            <option value="">Any genre</option>
            {options.genres.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </NativeSelect>
        )}
      </FilterField>
      <FilterField label="Favourites">
        {(id) => (
          <NativeSelect
            id={id}
            value={filters.favorites ? '1' : ''}
            onChange={(e) => onChange({ fav: e.target.value || undefined })}
          >
            <option value="">All titles</option>
            <option value="1">Favourites only</option>
          </NativeSelect>
        )}
      </FilterField>
      {ratingsEnabled && (
        <>
          <FilterField label="Rated at least">
            {(id) => (
              <NativeSelect
                id={id}
                value={filters.minRating ?? ''}
                onChange={(e) => onChange({ rmin: e.target.value || undefined })}
              >
                <option value="">Any rating</option>
                {ratings.map((r) => (
                  <option key={r} value={r}>
                    {r}/10
                  </option>
                ))}
              </NativeSelect>
            )}
          </FilterField>
          <FilterField label="Rated at most">
            {(id) => (
              <NativeSelect
                id={id}
                value={filters.maxRating ?? ''}
                onChange={(e) => onChange({ rmax: e.target.value || undefined })}
              >
                <option value="">Any rating</option>
                {ratings.map((r) => (
                  <option key={r} value={r}>
                    {r}/10
                  </option>
                ))}
              </NativeSelect>
            )}
          </FilterField>
        </>
      )}
      <FilterField label="Sort by">
        {(id) => (
          <NativeSelect
            id={id}
            value={filters.sort}
            onChange={(e) =>
              onChange({ sort: e.target.value === 'updated' ? undefined : e.target.value })
            }
          >
            {Object.entries(SORT_LABELS)
              .filter(([value]) => value !== 'rating' || ratingsEnabled)
              .map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
          </NativeSelect>
        )}
      </FilterField>
    </>
  )
}

function chipsFor(f: LibraryFilters, onChange: (patch: LibraryPatch) => void): FilterChip[] {
  const chips: FilterChip[] = []
  const add = (key: string, label: string, patch: LibraryPatch) =>
    chips.push({ key, label, onRemove: () => onChange(patch) })
  if (f.kind !== 'all') add('kind', KIND_LABELS[f.kind], { kind: undefined })
  if (f.language) add('lang', languageName(f.language) ?? f.language, { lang: undefined })
  if (f.year) add('year', String(f.year), { year: undefined })
  if (f.genre) add('genre', f.genre, { genre: undefined })
  if (f.favorites) add('fav', 'Favourites', { fav: undefined })
  if (f.minRating) add('rmin', `${f.minRating}/10 or more`, { rmin: undefined })
  if (f.maxRating) add('rmax', `${f.maxRating}/10 or less`, { rmax: undefined })
  if (f.sort !== 'updated') add('sort', SORT_LABELS[f.sort], { sort: undefined })
  return chips
}

function Entries({
  entries,
  view,
  tab,
  ratingsEnabled,
}: {
  entries: LibraryEntry[]
  view: View
  tab: LibraryTab
  ratingsEnabled: boolean
}) {
  if (view === 'list') {
    return (
      <ul className="divide-border/60 -mx-3 divide-y">
        {entries.map((entry) => (
          <li key={entry.id}>
            <MediaRow entry={entry} showRating={ratingsEnabled} />
          </li>
        ))}
      </ul>
    )
  }
  return (
    <ul className={GRID}>
      {entries.map((entry, index) => (
        <li key={entry.id}>
          <PosterCard
            media={entry.media}
            priority={index < 5}
            status={tab === 'all' ? entry.status : undefined}
            isFavorite={entry.isFavorite}
            rating={ratingsEnabled ? entry.rating : undefined}
            progress={entry.progress}
          />
        </li>
      ))}
    </ul>
  )
}

/** The signed-in user's library: status tabs, search, filters, sort, grid or list. */
export function LiveLibrary() {
  const [params, setParams] = useSearchParams()
  const [preferences] = usePreferences()
  const library = useMyLibrary()
  const [view, setView] = useState<View>(() =>
    localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid',
  )
  const filters = readLibraryFilters(params, preferences.ratingsEnabled)
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  function stopSelecting() {
    setSelecting(false)
    setSelected(new Set())
  }
  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function patch(changes: LibraryPatch) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }

  const clearFilters = () =>
    patch({
      q: undefined,
      kind: undefined,
      lang: undefined,
      year: undefined,
      genre: undefined,
      fav: undefined,
      rmin: undefined,
      rmax: undefined,
      sort: undefined,
    })

  function changeView(value: string) {
    if (value !== 'grid' && value !== 'list') return
    setView(value)
    localStorage.setItem(VIEW_KEY, value)
  }

  const entries = library.data ?? []
  const { visible, counts } = applyLibraryFilters(entries, filters)
  const chips = chipsFor(filters, patch)
  const filtered = chips.some((c) => c.key !== 'sort') || filters.query.trim() !== ''

  let body
  if (library.isPending) {
    body = <ShelfLoader label="Getting your library…" />
  } else if (library.isError) {
    body = <ErrorState message={library.error.message} onRetry={() => void library.refetch()} />
  } else if (entries.length === 0) {
    body = (
      <EmptyState
        icon={LibraryIcon}
        title="Your library is empty"
        action={
          <Button asChild>
            <Link to="/search">
              <Search data-icon="inline-start" aria-hidden />
              Find a title
            </Link>
          </Button>
        }
      >
        Search for a film, series or anime, open it, and choose Add to library.
      </EmptyState>
    )
  } else if (visible.length === 0) {
    body = (
      <EmptyState
        icon={SearchX}
        title={filtered || filters.tab === 'all' ? 'Nothing matches' : nothingIn(filters.tab)}
        action={
          filtered ? (
            <Button variant="outline" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : undefined
        }
      >
        {filtered
          ? 'No titles in your library match these filters.'
          : 'Change a title’s status from its page to move it here.'}
      </EmptyState>
    )
  } else if (selecting) {
    body = (
      <SelectableEntries
        entries={visible}
        view={view}
        grid={GRID}
        selected={selected}
        onToggle={toggle}
      />
    )
  } else {
    body = (
      <Entries
        entries={visible}
        view={view}
        tab={filters.tab}
        ratingsEnabled={preferences.ratingsEnabled}
      />
    )
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl">Library</h1>
          {library.data && library.data.length > 0 && (
            <Facts className="text-muted-foreground mt-2" items={completedFacts(library.data)} />
          )}
        </div>
        <div className="flex items-center gap-2">
          {entries.length > 0 && (
            <Button
              variant={selecting ? 'secondary' : 'outline'}
              aria-pressed={selecting}
              onClick={() => (selecting ? stopSelecting() : setSelecting(true))}
              className="h-11"
            >
              <ListChecks data-icon="inline-start" aria-hidden />
              Select
            </Button>
          )}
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
        </div>
      </header>

      <Tabs
        value={filters.tab}
        onValueChange={(value) => patch({ status: value === 'all' ? undefined : value })}
        className="gap-8"
      >
        {/* On phones the tabs run off the edge: a fade says there's more, and the
            end padding lets the last one clear the fade once scrolled to. */}
        <div className="-mx-4 [scrollbar-width:none] overflow-x-auto px-4 max-sm:[mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)] max-sm:pr-10 sm:mx-0 sm:px-0">
          <TabsList className="h-11 w-max">
            {(['all', ...LIBRARY_STATUSES] as LibraryTab[]).map((t) => (
              <TabsTrigger key={t} value={t} className="h-9 gap-2 px-3.5">
                {t === 'all' ? 'All' : statusMeta[t].label}
                <span className="text-muted-foreground text-xs tabular-nums">{counts[t]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        {entries.length > 0 && (
          <div>
            <FilterBar
              title="Library filters"
              description="These narrow your own library."
              fields={
                <LibraryFields
                  filters={filters}
                  options={filterOptions(entries)}
                  ratingsEnabled={preferences.ratingsEnabled}
                  onChange={patch}
                />
              }
              chips={chips}
              onClear={clearFilters}
              collapsed
              leading={
                <div role="search" aria-label="Your library" className="relative w-full sm:w-80">
                  <label htmlFor="library-search" className="sr-only">
                    Search your library
                  </label>
                  <Search
                    aria-hidden
                    className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
                  />
                  <input
                    id="library-search"
                    type="search"
                    value={filters.query}
                    onChange={(e) => patch({ q: e.target.value || undefined })}
                    placeholder="Search your library"
                    autoComplete="off"
                    className="border-input bg-card placeholder:text-muted-foreground focus:border-ring focus:ring-ring/25 h-11 w-full rounded-xl border pr-3 pl-10 text-sm focus:ring-3 focus:outline-none"
                  />
                </div>
              }
            />
          </div>
        )}

        <TabsContent value={filters.tab} aria-busy={library.isFetching}>
          <h2 className="sr-only">Titles</h2>
          {body}
        </TabsContent>
      </Tabs>

      {selecting && (
        <SelectionBar
          selected={selected}
          shown={visible}
          entries={entries}
          onSelectAll={() => setSelected(new Set([...selected, ...visible.map((e) => e.id)]))}
          onClear={() => setSelected(new Set())}
          onDone={stopSelecting}
        />
      )}
    </div>
  )
}
