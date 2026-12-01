import type { LibraryEntry } from '@/features/library/queries'
import type { MediaSummary } from '@/types/media'
import type { ProfileEntry } from './audience'

/** Titles both people have finished, by the catalogue's key. */
export function inCommon(
  theirs: Pick<ProfileEntry, 'media' | 'status'>[],
  mine: Pick<LibraryEntry, 'media' | 'status'>[],
): MediaSummary[] {
  const seen = new Set(mine.filter((e) => e.status === 'completed').map((e) => e.media.id))
  return theirs.filter((e) => e.status === 'completed' && seen.has(e.media.id)).map((e) => e.media)
}
