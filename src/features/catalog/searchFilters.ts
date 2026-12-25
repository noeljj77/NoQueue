import {
  kindFilterSchema,
  sortSchema,
  type CatalogSort,
  type KindFilter,
  type Provider,
  type SearchRequest,
} from '@catalog/contract'
import type { Description } from '@catalog/vibes'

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

/** What the search box turned out to mean, beyond plain words. */
export type Lookup =
  | { type: 'person'; id: string; name: string }
  | { type: 'language'; code: string; name: string; kind?: KindFilter }
  /** "teen drama", "korean thriller": genres and stories rather than a name. */
  | { type: 'description'; query: string; description: Description }

const KIND_WORDS: Record<string, KindFilter> = {
  movie: 'movie',
  movies: 'movie',
  film: 'movie',
  films: 'movie',
  series: 'series',
  show: 'series',
  shows: 'series',
  tv: 'series',
  drama: 'series',
  dramas: 'series',
  anime: 'anime',
}

/** "malayalam" or "tamil movies": a language, and maybe a kind, rather than a title. */
export function languageLookup(
  query: string,
  languages: { code: string; name: string }[],
): Extract<Lookup, { type: 'language' }> | null {
  const [first, second, ...rest] = query.trim().toLocaleLowerCase().split(/\s+/)
  if (!first || rest.length > 0) return null
  const kind = second === undefined ? undefined : KIND_WORDS[second]
  if (second !== undefined && !kind) return null
  const language = languages.find((l) => l.name.toLocaleLowerCase() === first)
  return language ? { type: 'language', code: language.code, name: language.name, kind } : null
}

/** A typed query searches; an empty box browses with the extra browse-only filters. */
export function toRequest(
  query: string,
  f: CatalogFilters,
  lookup: Lookup | null = null,
): Exclude<SearchRequest, { mode: 'meta' | 'recommended' | 'suggest' }> {
  const shared = { kind: f.kind, year: f.year, language: f.language, genre: f.genre }
  if (lookup?.type === 'person')
    return {
      mode: 'person',
      personId: lookup.id,
      kind: f.kind,
      year: f.year,
      language: f.language,
    }
  if (lookup?.type === 'description') {
    const d = lookup.description
    const kind = d.kind ?? f.kind
    return {
      mode: 'browse',
      kind,
      year: f.year,
      language: d.language?.code ?? f.language,
      // Genre ids belong to films or series; a kind the words chose may not match.
      genre: kind === f.kind ? f.genre : undefined,
      sort: 'popularity',
      vibes: d.vibes,
      titled: d.mayBeTitle ? lookup.query : undefined,
    }
  }
  if (lookup?.type === 'language')
    return {
      mode: 'browse',
      ...shared,
      kind: lookup.kind ?? f.kind,
      language: lookup.code,
      sort: f.sort,
    }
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

/** As much as the catalogues are asked about. */
export const QUERY_LIMIT = 200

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

/** The search with one understood part taken out: "korean thriller" without Korean is "thriller". */
export function withoutPhrase(query: string, phrase: string): string {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')
  return query
    .replace(new RegExp(`(^|\\s)${escaped}(?=\\s|$)`, 'i'), ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
