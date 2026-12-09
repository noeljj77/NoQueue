import type { Recommendation } from '@catalog/contract'
import type { LibraryEntry } from '@/features/library/queries'

/** "Because you liked A", "…A and B", "…A, B and C". */
export function becauseLine(titles: string[]): string {
  if (titles.length === 0) return ''
  const last = titles[titles.length - 1] as string
  const rest = titles.slice(0, -1)
  return `Because you liked ${rest.length ? `${rest.join(', ')} and ${last}` : last}`
}

/** Drops what's been added since the list was made, so adding one takes it away at once. */
export function notYetAdded(list: Recommendation[], library: LibraryEntry[]): Recommendation[] {
  const mine = new Set(library.map((e) => e.media.id))
  return list.filter((r) => !mine.has(r.item.key))
}
