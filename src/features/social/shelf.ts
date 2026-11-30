/** The browsable library on a profile: what a viewer may see, narrowed by type and language. */
import { languageName } from '@/lib/format'
import type { ProfileEntry } from './audience'

export type ShelfKind = 'all' | 'movie' | 'series' | 'anime'

export const SHELF_KINDS: { value: ShelfKind; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'movie', label: 'Films' },
  { value: 'series', label: 'Series' },
  { value: 'anime', label: 'Anime' },
]

/** Anime films and series count as anime only, as everywhere else. */
export const shelfKind = ({ media }: ProfileEntry): Exclude<ShelfKind, 'all'> =>
  media.category === 'anime' ? 'anime' : media.kind

export interface Shelf {
  entries: ProfileEntry[]
  /** Titles per type, in the chosen language. */
  counts: Record<ShelfKind, number>
  /** Languages on the whole shelf, most titles first. */
  languages: { code: string; name: string; count: number }[]
}

export function buildShelf(all: ProfileEntry[], kind: ShelfKind, language: string | null): Shelf {
  const completed = all.filter((e) => e.status === 'completed')
  const byLanguage = new Map<string, number>()
  for (const { media } of completed) {
    const code = media.originalLanguage
    if (code) byLanguage.set(code, (byLanguage.get(code) ?? 0) + 1)
  }
  const inLanguage = language
    ? completed.filter((e) => e.media.originalLanguage === language)
    : completed
  const counts: Shelf['counts'] = { all: inLanguage.length, movie: 0, series: 0, anime: 0 }
  for (const entry of inLanguage) counts[shelfKind(entry)]++
  return {
    entries: kind === 'all' ? inLanguage : inLanguage.filter((e) => shelfKind(e) === kind),
    counts,
    languages: [...byLanguage]
      .map(([code, count]) => ({ code, name: languageName(code) ?? code, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  }
}
