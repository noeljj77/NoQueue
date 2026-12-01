import type { LibraryEntry } from '@/features/library/queries'
import { colorFor } from './color'
import { heightFor, MAX_SPINES, type ShelfOf, type Spine } from './showcase'

/** A library entry as a spine, in a stand-in colour until its poster is read. */
export function spineFrom({ id, media, status, visibility }: LibraryEntry): Spine {
  return {
    entry: id,
    key: media.id,
    title: media.title,
    originalTitle: media.originalTitle === media.title ? null : (media.originalTitle ?? null),
    language: media.originalLanguage ?? null,
    posterUrl: media.posterUrl ?? null,
    color: colorFor(id),
    height: heightFor(id),
    lettering: 'both',
    faceOut: false,
    visibility,
    completed: status === 'completed',
  }
}

/** The first arrangement: one shelf of finished titles, the Top 10 and favourites first. */
export function firstArrangement(entries: LibraryEntry[], topTen: string[]): ShelfOf[] {
  const rank = (e: LibraryEntry) => {
    const place = topTen.indexOf(e.id)
    return place !== -1 ? place : e.isFavorite ? 100 : 200
  }
  const spines = entries
    .filter((e) => e.status === 'completed')
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, MAX_SPINES)
    .map(spineFrom)
  // One poster towards you, so it doesn't start as a wall of spines.
  const first = spines[0]
  if (first) spines[0] = { ...first, faceOut: true }
  return [{ name: 'My shelf', spines }]
}
