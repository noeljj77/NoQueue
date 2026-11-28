import {
  kindFilterSchema,
  sortSchema,
  type CatalogSort,
  type KindFilter,
  type Provider,
  type SearchRequest,
} from '@catalog/contract'

export interface CatalogFilters {
  kind: KindFilter
  language?: string
  year?: number
  genre?: number
  country?: string
  sort: CatalogSort
}

/** URL parameter names, so searches are shareable and survive a refresh. */
export const FILTER_PARAMS = ['kind', 'lang', 'year', 'genre', 'country', 'sort'] as const

const int = (value: string | null) => (value && /^\d+$/.test(value) ? Number(value) : undefined)

export function readFilters(params: URLSearchParams): CatalogFilters {
  const kind = kindFilterSchema.safeParse(params.get('kind')).data ?? 'all'
  const lang = params.get('lang')
  const country = params.get('country')
  return {
    kind,
    language: lang && /^[a-z]{2,3}$/.test(lang) ? lang : undefined,
    year: int(params.get('year')),
    // Genre ids are TMDB's and differ between films and series.
    genre: kind === 'movie' || kind === 'series' ? int(params.get('genre')) : undefined,
    country: country && /^[A-Z]{2}$/.test(country) ? country : undefined,
    sort: sortSchema.safeParse(params.get('sort')).data ?? 'popularity',
  }
}

/** A typed query searches; an empty box browses with the extra browse-only filters. */
export function toRequest(
  query: string,
  f: CatalogFilters,
): Exclude<SearchRequest, { mode: 'meta' }> {
  const shared = { kind: f.kind, year: f.year, language: f.language, genre: f.genre }
  return query
    ? { mode: 'search', query, ...shared }
    : { mode: 'browse', ...shared, country: f.country, sort: f.sort }
}

export const COMMON_LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'ml', name: 'Malayalam' },
  { code: 'ta', name: 'Tamil' },
  { code: 'hi', name: 'Hindi' },
  { code: 'ja', name: 'Japanese' },
]

export const SORT_LABELS: Record<CatalogSort, string> = {
  popularity: 'Most popular',
  release_date: 'Newest',
  title: 'Title A–Z',
  score: 'Highest rated',
}

export const PROVIDER_NAMES: Record<Provider, string> = {
  tmdb: 'TMDB',
  tenrai: 'MyAnimeList',
}

export function browseHeading(f: CatalogFilters): string {
  const noun = { all: 'films & series', movie: 'films', series: 'series', anime: 'anime' }[f.kind]
  switch (f.sort) {
    case 'popularity':
      return `Popular ${noun}`
    case 'release_date':
      return `Newest ${noun}`
    case 'score':
      return `Highest-rated ${noun}`
    case 'title':
      return `${noun.charAt(0).toUpperCase()}${noun.slice(1)}, A–Z`
  }
}

export function yearOptions(): number[] {
  const last = new Date().getFullYear() + 1
  return Array.from({ length: last - 1900 + 1 }, (_, i) => last - i)
}
