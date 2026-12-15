/** Library filtering and sorting, done in the browser over the user's own entries. */
import { foldLetters } from '@catalog/letters'
import { languageName } from '@/lib/format'
import { LIBRARY_STATUSES, type LibraryStatus } from '@/types/media'
import type { LibraryEntry } from './queries'

export type LibraryTab = 'all' | LibraryStatus
export type LibraryKind = 'all' | 'movie' | 'series' | 'anime'
export type LibrarySort = 'updated' | 'added' | 'title' | 'year' | 'rating'

export interface LibraryFilters {
  tab: LibraryTab
  query: string
  kind: LibraryKind
  language?: string
  year?: number
  genre?: string
  favorites: boolean
  minRating?: number
  maxRating?: number
  sort: LibrarySort
}

/** URL parameter names. */
export const LIBRARY_PARAMS = [
  'status',
  'q',
  'kind',
  'lang',
  'year',
  'genre',
  'fav',
  'rmin',
  'rmax',
  'sort',
] as const
export type LibraryPatch = Partial<Record<(typeof LIBRARY_PARAMS)[number], string | undefined>>

export const SORT_LABELS: Record<LibrarySort, string> = {
  updated: 'Recently updated',
  added: 'Recently added',
  title: 'Title A–Z',
  year: 'Release year',
  rating: 'Your rating',
}

const int = (value: string | null, min: number, max: number) => {
  if (!value || !/^\d+$/.test(value)) return undefined
  const n = Number(value)
  return n >= min && n <= max ? n : undefined
}

export function readLibraryFilters(
  params: URLSearchParams,
  ratingsEnabled: boolean,
): LibraryFilters {
  const status = params.get('status')
  const kind = params.get('kind')
  const sort = params.get('sort')
  const validSort = sort && sort in SORT_LABELS && (sort !== 'rating' || ratingsEnabled)
  return {
    tab: LIBRARY_STATUSES.includes(status as LibraryStatus) ? (status as LibraryStatus) : 'all',
    query: params.get('q') ?? '',
    kind: kind === 'movie' || kind === 'series' || kind === 'anime' ? kind : 'all',
    language: params.get('lang') ?? undefined,
    year: int(params.get('year'), 1870, 2100),
    genre: params.get('genre') ?? undefined,
    favorites: params.get('fav') === '1',
    // Rating filters only exist for people who use ratings.
    minRating: ratingsEnabled ? int(params.get('rmin'), 1, 10) : undefined,
    maxRating: ratingsEnabled ? int(params.get('rmax'), 1, 10) : undefined,
    sort: validSort ? (sort as LibrarySort) : 'updated',
  }
}

/** Whether a title holds what was typed, ignoring case and letters like ş, ı or é. */
export function titleMatches(
  media: { title: string; originalTitle?: string | null },
  query: string,
): boolean {
  const q = foldLetters(query.trim())
  return (
    !q ||
    foldLetters(`${media.title}
${media.originalTitle ?? ''}`).includes(q)
  )
}

function matchesKind(entry: LibraryEntry, kind: LibraryKind) {
  if (kind === 'all') return true
  if (kind === 'anime') return entry.media.category === 'anime'
  return entry.media.kind === kind
}

/** Everything except the status tab, so tab counts reflect the other filters. */
export function matchesFilters(entry: LibraryEntry, f: LibraryFilters): boolean {
  const { media } = entry
  if (!matchesKind(entry, f.kind)) return false
  if (!titleMatches(media, f.query)) return false
  if (f.language && media.originalLanguage !== f.language) return false
  if (f.year && media.releaseYear !== f.year) return false
  if (f.genre && !(media.genres ?? []).includes(f.genre)) return false
  if (f.favorites && !entry.isFavorite) return false
  if (f.minRating && (entry.rating == null || entry.rating < f.minRating)) return false
  if (f.maxRating && (entry.rating == null || entry.rating > f.maxRating)) return false
  return true
}

const byTitle = (a: LibraryEntry, b: LibraryEntry) =>
  a.media.title.localeCompare(b.media.title, undefined, { sensitivity: 'base' })

export function sortEntries(entries: LibraryEntry[], sort: LibrarySort): LibraryEntry[] {
  const sorted = [...entries]
  switch (sort) {
    case 'updated':
      return sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    case 'added':
      return sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    case 'title':
      return sorted.sort(byTitle)
    case 'year':
      // Newest first; undated titles last.
      return sorted.sort(
        (a, b) => (b.media.releaseYear ?? -1) - (a.media.releaseYear ?? -1) || byTitle(a, b),
      )
    case 'rating':
      // Highest first; unrated last.
      return sorted.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || byTitle(a, b))
  }
}

export function applyLibraryFilters(entries: LibraryEntry[], f: LibraryFilters) {
  const matching = entries.filter((e) => matchesFilters(e, f))
  const counts = { all: matching.length } as Record<LibraryTab, number>
  for (const status of LIBRARY_STATUSES)
    counts[status] = matching.filter((e) => e.status === status).length
  const visible = f.tab === 'all' ? matching : matching.filter((e) => e.status === f.tab)
  return { visible: sortEntries(visible, f.sort), counts }
}

/** Filter choices drawn from what's actually in the library. */
export function filterOptions(entries: LibraryEntry[]) {
  const languages = new Set<string>()
  const years = new Set<number>()
  const genres = new Set<string>()
  for (const { media } of entries) {
    if (media.originalLanguage) languages.add(media.originalLanguage)
    if (media.releaseYear) years.add(media.releaseYear)
    for (const g of media.genres ?? []) genres.add(g)
  }
  return {
    languages: [...languages]
      .map((code) => ({ code, name: languageName(code) ?? code }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    years: [...years].sort((a, b) => b - a),
    genres: [...genres].sort((a, b) => a.localeCompare(b)),
  }
}

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`

/** How much is completed, and of what: "Completed 4 films, 2 series and 1 anime", "214 episodes watched". */
export function completedFacts(entries: LibraryEntry[]): string[] {
  const done = entries.filter((e) => e.status === 'completed')
  const anime = done.filter((e) => e.media.category === 'anime').length
  const films = done.filter((e) => e.media.category !== 'anime' && e.media.kind === 'movie').length
  const series = done.length - anime - films
  const parts = [
    films && plural(films, 'film'),
    series && plural(series, 'series', 'series'),
    anime && plural(anime, 'anime', 'anime'),
  ].filter(Boolean)
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]
  const episodes = entries.reduce((sum, e) => sum + (e.progress?.watched ?? 0), 0)
  return [
    list ? `Completed ${list}` : 'Nothing completed yet',
    episodes > 0 ? `${plural(episodes, 'episode')} watched` : '',
  ].filter(Boolean)
}

/** The same in one line: "Completed 4 films, 2 series and 1 anime · 214 episodes watched". */
export function completedSummary(entries: LibraryEntry[]): string {
  return completedFacts(entries).join(' · ')
}
