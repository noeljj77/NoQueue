/**
 * Runs a search or browse across providers: partial failure is tolerated,
 * filters the provider couldn't apply are applied locally (and reported as
 * such), and results are merged without ever fusing two works together.
 */
import type {
  AdapterPage,
  BrowseParams,
  CatalogAdapter,
  FilterName,
  PersonFilters,
  SearchParams,
  Skipped,
} from './adapter.ts'
import type {
  CatalogItem,
  KindFilter,
  Person,
  Provider,
  ProviderStatus,
  SearchResponse,
} from './contract.ts'
import { ProviderError } from './http.ts'
import { foldLetters } from './letters.ts'

export type Adapters = Record<Provider, CatalogAdapter | null>

/** Lower-case, accent-free, letters and digits only, so "Shingeki no Kyojin!" ≈ "shingekinokyojin". */
export function normalizeTitle(title: string): string {
  return foldLetters(title).replace(/[^\p{L}\p{N}]/gu, '')
}

function titleSet(item: CatalogItem): Set<string> {
  return new Set(
    [item.title, item.originalTitle, ...item.alternativeTitles]
      .filter((t): t is string => !!t)
      .map(normalizeTitle)
      .filter(Boolean),
  )
}

/**
 * Two results from different providers *might* be the same work when they
 * share a format, a release year (±1) and a normalised title. Only a hint.
 */
export function looksLikeSameWork(a: CatalogItem, b: CatalogItem): boolean {
  if (a.provider === b.provider || a.kind !== b.kind) return false
  if (a.releaseYear == null || b.releaseYear == null) return false
  if (Math.abs(a.releaseYear - b.releaseYear) > 1) return false
  const titles = titleSet(a)
  for (const t of titleSet(b)) if (titles.has(t)) return true
  return false
}

/** Concatenates provider lists in priority order, dropping exact repeats and flagging likely duplicates. */
export function mergeResults(lists: CatalogItem[][]): CatalogItem[] {
  const seen = new Set<string>()
  const merged: CatalogItem[] = []
  for (const list of lists) {
    for (const original of list) {
      if (seen.has(original.key)) continue
      seen.add(original.key)
      const item = { ...original, possibleDuplicateOf: [...original.possibleDuplicateOf] }
      for (const earlier of merged) {
        if (!looksLikeSameWork(earlier, item)) continue
        item.possibleDuplicateOf.push(earlier.key)
        earlier.possibleDuplicateOf.push(item.key)
      }
      merged.push(item)
    }
  }
  return merged
}

interface Wanted {
  year?: number
  language?: string
  genre?: number
}

/** Applies the requested filters the provider didn't; returns which ones it applied. */
export function applyLocalFilters(
  page: AdapterPage,
  wanted: Wanted,
): { items: CatalogItem[]; applied: FilterName[] } {
  const applied: FilterName[] = []
  let items = page.items
  if (wanted.year !== undefined && !page.upstream.includes('year')) {
    items = items.filter((i) => i.releaseYear === wanted.year)
    applied.push('year')
  }
  if (wanted.language && !page.upstream.includes('language')) {
    items = items.filter((i) => i.originalLanguage === wanted.language)
    applied.push('language')
  }
  if (wanted.genre !== undefined && !page.upstream.includes('genre')) {
    items = items.filter((i) => i.genreIds.includes(wanted.genre as number))
    applied.push('genre')
  }
  return { items, applied }
}

function priority(kind: KindFilter): Provider[] {
  // Tenrai leads on the Anime filter; TMDB everywhere else.
  return kind === 'anime' ? ['tenrai', 'tmdb'] : ['tmdb', 'tenrai']
}

function failureStatus(provider: Provider, error: unknown): ProviderStatus {
  if (error instanceof ProviderError) {
    return {
      provider,
      status: error.code === 'rate_limited' ? 'rate_limited' : 'error',
      message: error.message,
    }
  }
  console.error(
    `[catalog] ${provider} unexpected failure:`,
    error instanceof Error ? error.message : error,
  )
  return { provider, status: 'error', message: `${provider} failed unexpectedly` }
}

export async function runCatalogQuery(
  request: ({ mode: 'search' } & SearchParams) | ({ mode: 'browse' } & BrowseParams),
  adapters: Adapters,
): Promise<SearchResponse> {
  const order = priority(request.kind)
  const settled = await Promise.allSettled(
    order.map((provider): Promise<AdapterPage | Skipped | null> => {
      const adapter = adapters[provider]
      if (!adapter) return Promise.resolve(null)
      return request.mode === 'search' ? adapter.search(request) : adapter.browse(request)
    }),
  )

  const providers: ProviderStatus[] = []
  const lists: CatalogItem[][] = []
  const localFilters = new Set<FilterName>()
  const people: Person[] = []
  let hasMore = false

  settled.forEach((outcome, index) => {
    const provider = order[index] as Provider
    if (outcome.status === 'rejected') {
      providers.push(failureStatus(provider, outcome.reason))
      return
    }
    const value = outcome.value
    if (value === null) {
      providers.push({ provider, status: 'not_configured', message: null })
      return
    }
    if ('skipped' in value) {
      providers.push({ provider, status: 'skipped', message: value.skipped })
      return
    }
    const { items, applied } = applyLocalFilters(value, request)
    applied.forEach((f) => localFilters.add(f))
    lists.push(items)
    people.push(...(value.people ?? []))
    hasMore ||= value.hasMore
    providers.push({ provider, status: 'ok', message: null })
  })

  return {
    results: mergeResults(lists),
    page: request.page,
    hasMore,
    providers,
    localFilters: [...localFilters],
    people,
  }
}

/**
 * A described search ("revenge") that is also a title ("Revenge"): titles with
 * exactly that name lead, then the described results, without repeats.
 */
export function withExactTitles(
  described: SearchResponse,
  searched: SearchResponse | null,
  query: string,
): SearchResponse {
  const wanted = normalizeTitle(query)
  const exact = (searched?.results ?? []).filter((item) => titleSet(item).has(wanted))
  if (exact.length === 0) return described
  const keys = new Set(exact.map((item) => item.key))
  return {
    ...described,
    results: [...exact, ...described.results.filter((item) => !keys.has(item.key))],
  }
}

/** One person's films and series. Only TMDB lists people. */
export async function runPersonQuery(
  request: { personId: string; page: number } & PersonFilters,
  adapters: Adapters,
): Promise<SearchResponse> {
  const tmdb = adapters.tmdb
  const base = { page: request.page, localFilters: [], people: [] }
  if (!tmdb?.person)
    return {
      ...base,
      results: [],
      hasMore: false,
      providers: [{ provider: 'tmdb', status: 'not_configured', message: null }],
    }
  try {
    const { personId, page: number, ...only } = request
    const page = await tmdb.person(personId, only, number)
    return {
      ...base,
      results: page.items,
      hasMore: page.hasMore,
      providers: [{ provider: 'tmdb', status: 'ok', message: null }],
    }
  } catch (error) {
    return { ...base, results: [], hasMore: false, providers: [failureStatus('tmdb', error)] }
  }
}
