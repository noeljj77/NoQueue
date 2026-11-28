import { SearchX } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { KindFilter } from '@catalog/contract'
import { EmptyState } from '@/components/feedback/EmptyState'
import { SampleDataNote } from '@/components/feedback/SampleDataNote'
import { PosterCard } from '@/components/media/PosterCard'
import { sampleMedia } from '@/dev/fixtures'
import { LiveSearch } from '@/features/catalog/LiveSearch'
import { KindToggle, SearchBox } from '@/features/catalog/SearchControls'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { isSupabaseConfigured } from '@/lib/config'
import type { MediaSummary } from '@/types/media'

export function SearchPage() {
  return isSupabaseConfigured ? <LiveSearch /> : <SampleSearch />
}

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

/** Preview mode (no Supabase configured): filters the bundled sample titles. */
function SampleSearch() {
  const [params, setParams] = useSearchParams()
  const [input, setInput] = useState(params.get('q') ?? '')
  const kind = (params.get('kind') as KindFilter | null) ?? 'all'
  const query = useDebouncedValue(input.trim(), 300)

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
        <SearchBox value={input} onChange={setInput} />
        <KindToggle value={kind} onChange={setKind} />
      </header>

      <SampleDataNote what="Sample catalogue — live TMDB and anime search connect once Supabase is set up." />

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
