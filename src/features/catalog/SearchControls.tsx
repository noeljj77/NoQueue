import { QUERY_LIMIT } from './searchFilters'
import type { KindFilter } from '@catalog/contract'
import { Search as SearchIcon } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

const WIDE = '(min-width: 640px)'
const watchWidth = (change: () => void) => {
  const query = window.matchMedia(WIDE)
  query.addEventListener('change', change)
  return () => query.removeEventListener('change', change)
}

export function SearchBox({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  // A phone has room for two examples; three would be cut off mid-word.
  const wide = useSyncExternalStore(watchWidth, () => window.matchMedia(WIDE).matches)
  return (
    <div role="search" className="relative">
      <label htmlFor="search-page-input" className="sr-only">
        Search by title, in English or the original language
      </label>
      <SearchIcon
        aria-hidden
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2"
      />
      <input
        id="search-page-input"
        type="search"
        autoFocus
        maxLength={QUERY_LIMIT}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={wide ? 'Try “Premam”, “விக்ரம்” or “Frieren”' : 'Try “விக்ரம்” or “Frieren”'}
        autoComplete="off"
        enterKeyHint="search"
        className="border-input bg-card placeholder:text-muted-foreground focus:border-ring focus:ring-ring/25 h-14 w-full rounded-2xl border pr-4 pl-12 text-lg focus:ring-3 focus:outline-none focus-visible:outline-none"
      />
    </div>
  )
}

const kindOptions: { value: KindFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'movie', label: 'Films' },
  { value: 'series', label: 'Series' },
  { value: 'anime', label: 'Anime' },
]

export function KindToggle({
  value,
  onChange,
}: {
  value: KindFilter
  onChange: (value: KindFilter) => void
}) {
  return (
    <ToggleGroup
      type="single"
      aria-label="Type"
      value={value}
      onValueChange={(next) => next && onChange(next as KindFilter)}
      className="bg-secondary inline-flex rounded-xl p-1"
    >
      {kindOptions.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          className="data-[state=on]:bg-background data-[state=on]:text-foreground h-9 rounded-lg px-4 text-sm data-[state=on]:shadow-sm"
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
