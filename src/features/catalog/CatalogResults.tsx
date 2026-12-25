import type {
  CatalogItem,
  KindFilter,
  Person,
  ProviderStatus,
  SearchResponse,
} from '@catalog/contract'
import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { CircleAlert, PenLine, SearchX } from 'lucide-react'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { PosterCard } from '@/components/media/PosterCard'
import { Button } from '@/components/ui/button'
import { useMyLibrary } from '@/features/library/queries'
import { statusMeta } from '@/lib/status'
import { cn } from '@/lib/utils'
import { PeopleRow } from './PeopleRow'
import { toMediaSummary } from './queries'
import { PROVIDER_NAMES } from './searchFilters'
import { QuickAdd } from './QuickAdd'
import { ShelfLoader, Spines } from '@/components/feedback/ShelfLoader'

interface CatalogResultsProps {
  search: UseInfiniteQueryResult<InfiniteData<SearchResponse>>
  query: string
  heading: string
  /** A line under the heading, e.g. a way back from a person's work. */
  aside?: ReactNode
  kind: KindFilter
  onPerson: (person: Person) => void
  hasFilters: boolean
  onClearFilters: () => void
  onManualAdd: () => void
}

const GRID = 'grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5'

function uniqueResults(pages: SearchResponse[]): CatalogItem[] {
  const seen = new Set<string>()
  return pages.flatMap((page) =>
    page.results.filter((item) => (seen.has(item.key) ? false : (seen.add(item.key), true))),
  )
}

function listWords(words: string[]) {
  if (words.length < 2) return words.join('')
  return `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`
}

function ProviderNotes({ statuses, kind }: { statuses: ProviderStatus[]; kind: KindFilter }) {
  const working = statuses.filter((s) => s.status === 'ok').map((s) => PROVIDER_NAMES[s.provider])
  const notes = statuses.flatMap((s) => {
    const name = PROVIDER_NAMES[s.provider]
    if (s.status === 'error' || s.status === 'rate_limited') {
      const rest = working.length ? `, so these are ${listWords(working)} results only` : ''
      return [
        `${name} ${s.status === 'rate_limited' ? 'is busy right now' : 'didn’t respond'}${rest}.`,
      ]
    }
    if (s.status === 'not_configured' && s.provider === 'tmdb')
      return ['The TMDB catalogue isn’t connected yet, so only anime results can appear.']
    // Skips only matter where that provider leads.
    if (s.status === 'skipped' && kind === 'anime' && s.message) return [s.message]
    return []
  })
  if (notes.length === 0) return null
  return (
    <ul className="space-y-1">
      {notes.map((note) => (
        <li key={note} className="text-muted-foreground flex items-start gap-2 text-sm">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {note}
        </li>
      ))}
    </ul>
  )
}

function SourceNote({ item }: { item: CatalogItem }) {
  return (
    <p className="text-muted-foreground truncate text-xs">
      {PROVIDER_NAMES[item.provider]}
      {item.possibleDuplicateOf.length > 0 && ' · may match another result'}
    </p>
  )
}

export function CatalogResults({
  search,
  query,
  heading,
  aside,
  kind,
  onPerson,
  hasFilters,
  onClearFilters,
  onManualAdd,
}: CatalogResultsProps) {
  const pages = search.data?.pages ?? []
  const library = useMyLibrary()
  const mine = new Map((library.data ?? []).map((entry) => [entry.media.id, entry]))
  const items = uniqueResults(pages)
  const statuses = pages[0]?.providers ?? []
  const localFilters = [...new Set(pages.flatMap((p) => p.localFilters))]
  const everyProviderFailed =
    statuses.length > 0 && statuses.every((s) => s.status !== 'ok' && s.status !== 'skipped')

  let body
  if (search.isPending) {
    body = <ShelfLoader label="Looking through both catalogues…" />
  } else if ((search.isError && items.length === 0) || everyProviderFailed) {
    body = (
      <ErrorState
        title="The catalogue didn’t answer"
        message={
          search.error?.message ??
          'TMDB and MyAnimeList are both unreachable right now. Your library is unaffected.'
        }
        onRetry={() => void search.refetch()}
      />
    )
  } else if (items.length === 0) {
    body = (
      <EmptyState
        icon={SearchX}
        title={query ? 'No matches' : 'Nothing matches these filters'}
        action={
          <div className="flex flex-wrap justify-center gap-3">
            {hasFilters && (
              <Button variant="outline" onClick={onClearFilters}>
                Clear filters
              </Button>
            )}
            <Button onClick={onManualAdd}>
              <PenLine data-icon="inline-start" aria-hidden />
              Add it by hand
            </Button>
          </div>
        }
      >
        {query
          ? `Nothing came back for “${query}”. Try the original title or another spelling. Catalogues are never complete, so you can also add it yourself.`
          : 'Try fewer filters, or add the title yourself if no catalogue has it.'}
      </EmptyState>
    )
  } else {
    body = (
      <>
        <ul className={cn(GRID, search.isPlaceholderData && 'opacity-60 transition-opacity')}>
          {items.map((item, index) => {
            const entry = mine.get(item.key)
            // The other catalogue's listing of a title that's already in the library.
            const twin = entry
              ? undefined
              : item.possibleDuplicateOf.map((key) => mine.get(key)).find(Boolean)
            return (
              <li key={item.key}>
                <PosterCard
                  media={toMediaSummary(item)}
                  priority={index < 5}
                  status={entry?.status}
                  progress={entry?.progress}
                  note={
                    <>
                      <SourceNote item={item} />
                      {twin && (
                        <p className="text-muted-foreground text-xs">
                          Looks like one you have: {statusMeta[twin.status].label}
                        </p>
                      )}
                      {!entry && !twin && library.isSuccess && <QuickAdd item={item} />}
                    </>
                  }
                />
              </li>
            )
          })}
        </ul>
        {search.hasNextPage && (
          <div className="mt-10 flex justify-center">
            <Button
              variant="outline"
              size="lg"
              onClick={() => void search.fetchNextPage()}
              disabled={search.isFetchingNextPage}
            >
              {search.isFetchingNextPage && <Spines />}
              {search.isFetchingNextPage ? 'Loading' : 'Load more'}
            </Button>
          </div>
        )}
        {search.isFetchNextPageError && (
          <p role="alert" className="text-destructive mt-4 text-center text-sm">
            {search.error?.message ?? 'The next page didn’t load.'}
          </p>
        )}
      </>
    )
  }

  return (
    <section aria-labelledby="results-heading" aria-busy={search.isFetching} className="space-y-5">
      <div className="space-y-2">
        <h2
          id="results-heading"
          aria-live="polite"
          className="text-muted-foreground text-sm [overflow-wrap:anywhere]"
        >
          {heading}
        </h2>
        {aside}
        <ProviderNotes statuses={statuses} kind={kind} />
        {localFilters.length > 0 && items.length > 0 && (
          <p className="text-muted-foreground flex items-start gap-2 text-sm">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {`${listWords(localFilters.map((f) => ({ year: 'Year', language: 'Language', genre: 'Genre' })[f]))} filtered here, because catalogue search can’t apply ${localFilters.length > 1 ? 'them' : 'it'}${search.hasNextPage ? ', so later pages may add matches' : ''}.`}
          </p>
        )}
      </div>
      <PeopleRow people={pages[0]?.people ?? []} onOpen={onPerson} />
      {body}
      <footer className="text-muted-foreground flex flex-col gap-3 pt-6 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p>Film and TV data from TMDB. Anime data from MyAnimeList, via Tenrai.</p>
        <Button variant="ghost" size="sm" onClick={onManualAdd}>
          <PenLine data-icon="inline-start" aria-hidden />
          Can’t find it? Add it by hand
        </Button>
      </footer>
    </section>
  )
}
