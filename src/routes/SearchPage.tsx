import { SearchX, Search as SearchIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { EmptyState } from '@/components/feedback/EmptyState'
import { SampleDataNote } from '@/components/feedback/SampleDataNote'
import { PosterCard } from '@/components/media/PosterCard'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { sampleMedia } from '@/dev/fixtures'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import type { MediaSummary } from '@/types/media'

type KindFilter = 'all' | 'movie' | 'series' | 'anime'

const kindOptions: { value: KindFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'movie', label: 'Films' },
  { value: 'series', label: 'Series' },
  { value: 'anime', label: 'Anime' },
]

function matchesKind(media: MediaSummary, kind: KindFilter) {
  if (kind === 'all') return true
  if (kind === 'anime') return media.category === 'anime'
  return media.kind === kind && media.category !== 'anime'
}

function matchesQuery(media: MediaSummary, query: string) {
  const q = query.toLocaleLowerCase()
  return (
    media.title.toLocaleLowerCase().includes(q) ||
    (media.originalTitle?.toLocaleLowerCase().includes(q) ?? false)
  )
}

const catalogue = Object.values(sampleMedia) as MediaSummary[]

export function SearchPage() {
  const [params, setParams] = useSearchParams()
  const [input, setInput] = useState(params.get('q') ?? '')
  const kind = (params.get('kind') as KindFilter | null) ?? 'all'
  const query = useDebouncedValue(input.trim(), 300)

  // Keep the URL in sync so searches are shareable and survive refresh.
  useEffect(() => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (query) next.set('q', query)
        else next.delete('q')
        return next
      },
      { replace: true },
    )
  }, [query, setParams])

  const results = useMemo(
    () => catalogue.filter((m) => matchesKind(m, kind) && (!query || matchesQuery(m, query))),
    [kind, query],
  )

  function setKind(value: KindFilter) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value === 'all') next.delete('kind')
        else next.set('kind', value)
        return next
      },
      { replace: true },
    )
  }

  return (
    <div className="space-y-8">
      <header className="space-y-5">
        <h1 className="font-display text-4xl sm:text-5xl">Search</h1>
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
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Try “Premam”, “விக்ரம்” or “Frieren”"
            autoComplete="off"
            className="border-input bg-card placeholder:text-muted-foreground focus:border-ring focus:ring-ring/25 h-14 w-full rounded-2xl border pr-4 pl-12 text-lg focus:ring-3 focus:outline-none focus-visible:outline-none"
          />
        </div>
        <ToggleGroup
          type="single"
          aria-label="Type"
          value={kind}
          onValueChange={(value) => value && setKind(value as KindFilter)}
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
      </header>

      <SampleDataNote what="Sample catalogue — live TMDB and anime search connect once API keys are set." />

      <section aria-labelledby="results-heading" aria-live="polite">
        <h2 id="results-heading" className="text-muted-foreground mb-5 text-sm">
          {query ? (
            <>
              <span className="text-foreground tabular-nums">{results.length}</span>{' '}
              {results.length === 1 ? 'result' : 'results'} for “{query}”
            </>
          ) : (
            'Browse'
          )}
        </h2>
        {results.length > 0 ? (
          <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            {results.map((media, index) => (
              <li key={media.id}>
                <PosterCard media={media} priority={index < 5} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={SearchX} title="No matches">
            Nothing found for “{query}”. Try the original title, a different spelling, or another
            type filter.
          </EmptyState>
        )}
      </section>
    </div>
  )
}
