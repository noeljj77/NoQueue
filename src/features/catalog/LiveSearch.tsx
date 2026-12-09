import type { KindFilter, Person } from '@catalog/contract'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { CatalogFilterPanel, type FilterPatch } from './CatalogFilterPanel'
import { CatalogResults } from './CatalogResults'
import { ManualAddDialog } from './ManualAddDialog'
import { useCatalogMeta, useCatalogSearch } from './queries'
import { KindToggle, SearchBox } from './SearchControls'
import { Button } from '@/components/ui/button'
import {
  browseHeading,
  COMMON_LANGUAGES,
  languageLookup,
  readFilters,
  toRequest,
  type Lookup,
} from './searchFilters'

/** Universal search over TMDB and Tenrai through the catalogue Edge Functions. */
export function LiveSearch() {
  const [params, setParams] = useSearchParams()
  const [input, setInput] = useState(params.get('q') ?? '')
  const [manualOpen, setManualOpen] = useState(false)
  // 300 ms debounce; a new key cancels the stale request through its AbortSignal.
  const query = useDebouncedValue(input.trim(), 300)
  const filters = readFilters(params)
  const meta = useCatalogMeta()
  const personId = params.get('person')
  // A name opens that person's work; a language on its own browses it, unless the
  // words themselves were asked for.
  const lookup: Lookup | null =
    personId && /^\d+$/.test(personId)
      ? { type: 'person', id: personId, name: params.get('pname') ?? 'this person' }
      : query && !filters.language && params.get('words') !== '1'
        ? languageLookup(query, meta.data?.languages ?? COMMON_LANGUAGES)
        : null
  const search = useCatalogSearch(toRequest(query, filters, lookup))

  useEffect(() => {
    // Coming back to a search already in the address leaves the history entry alone,
    // so the place in the results it remembers still applies.
    if ((new URLSearchParams(window.location.search).get('q') ?? '') === query) return
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (query) next.set('q', query)
        else next.delete('q')
        // A new search leaves the person or the plain-words choice behind.
        for (const key of ['person', 'pname', 'words']) next.delete(key)
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }, [query, setParams])

  // Its own history entry, so Back returns to the results it came from.
  function openPerson(person: Person) {
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.set('person', person.id)
      next.set('pname', person.name)
      return next
    })
  }

  function searchWords() {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set('words', '1')
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }

  const heading =
    lookup?.type === 'person'
      ? `With ${lookup.name}`
      : lookup?.type === 'language'
        ? `${browseHeading({ ...filters, kind: lookup.kind ?? filters.kind })} in ${lookup.name}`
        : query
          ? `Results for “${query}”`
          : browseHeading(filters)

  function patch(changes: FilterPatch) {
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

  const setKind = (kind: KindFilter) =>
    patch({ kind: kind === 'all' ? undefined : kind, genre: undefined })
  const clearFilters = () =>
    patch({
      lang: undefined,
      year: undefined,
      genre: undefined,
      country: undefined,
      sort: undefined,
    })
  const hasFilters = Boolean(
    filters.language ||
    filters.year ||
    filters.genre ||
    (!query && (filters.country || filters.sort !== 'popularity')),
  )

  return (
    <div className="space-y-8">
      <header className="space-y-5">
        <h1 className="font-display text-4xl sm:text-5xl">Search</h1>
        <SearchBox value={input} onChange={setInput} />
        <KindToggle value={filters.kind} onChange={setKind} />
        <CatalogFilterPanel
          filters={filters}
          browsing={!query}
          onChange={patch}
          onClear={clearFilters}
        />
      </header>

      <CatalogResults
        search={search}
        query={query}
        heading={heading}
        aside={
          lookup?.type === 'language' && (
            <p className="text-muted-foreground text-sm">
              Looking for a title with that name?{' '}
              <Button variant="link" className="h-auto p-0" onClick={searchWords}>
                Search the words instead
              </Button>
            </p>
          )
        }
        kind={filters.kind}
        onPerson={openPerson}
        hasFilters={hasFilters}
        onClearFilters={clearFilters}
        onManualAdd={() => setManualOpen(true)}
      />

      <ManualAddDialog
        // Remount when the search changes so the title starts from it.
        key={query}
        open={manualOpen}
        onOpenChange={setManualOpen}
        initialTitle={query}
      />
    </div>
  )
}
