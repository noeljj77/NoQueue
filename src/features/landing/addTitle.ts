import { loadCatalogDetails, loadCatalogEpisodes, saveCatalogItem } from '@/features/catalog/api'
import type { CatalogRef } from '@/features/catalog/queries'
import { completionPatch, today } from '@/features/library/entry'
import { episodesSoFar, type SoFar } from '@/features/watch/soFar'
import { requireSupabase } from '@/lib/supabase'
import type { LibraryStatus, Visibility } from '@/types/media'
import type { ShelfTitle } from './shelfTitles'

const UNIQUE_VIOLATION = '23505'

export interface AddAs {
  status: LibraryStatus
  visibility: Visibility
  /** For a series: which episodes count as watched. */
  soFar: Exclude<SoFar, { type: 'keep' }>
}

/** A landing-page or sample title, as the catalogue knows it. */
export const shelfRef = ({ type, providerId }: Pick<ShelfTitle, 'type' | 'providerId'>) =>
  ({ provider: 'tmdb', providerMediaType: type, providerId }) satisfies CatalogRef

/** One catalogue title into the library. A title already there is left exactly as it is. */
export async function addTitle(
  userId: string,
  ref: CatalogRef,
  as: AddAs,
): Promise<'added' | 'already there'> {
  return (await addTitleWithId(userId, ref, as)).outcome
}

/** As `addTitle`, also saying which media item the title is, to put it somewhere next. */
export async function addTitleWithId(
  userId: string,
  ref: CatalogRef,
  { status, visibility, soFar }: AddAs,
): Promise<{ outcome: 'added' | 'already there'; mediaItemId: string }> {
  const db = requireSupabase()
  // Worked out before anything is saved, so a failure leaves nothing half done.
  const details =
    ref.providerMediaType !== 'movie' && soFar.type !== 'none'
      ? await loadCatalogDetails(ref)
      : null
  const episodes =
    details?.kind === 'series'
      ? await episodesSoFar(
          { ref, seasons: details.seasons, total: details.episodeCount },
          soFar,
          (r, season, page) => loadCatalogEpisodes({ ...r, season, page }),
          today(),
        )
      : []
  const { mediaItemId } = await saveCatalogItem({ type: 'catalog', ...ref })
  const { data, error } = await db
    .from('library_entries')
    .insert({
      user_id: userId,
      media_item_id: mediaItemId,
      status,
      visibility,
      ...completionPatch(status, null),
    })
    .select('id')
    .single()
  if (error?.code === UNIQUE_VIOLATION) return { outcome: 'already there', mediaItemId }
  if (error) throw error
  if (episodes.length > 0) {
    const marked = await db.rpc('set_watched_so_far', {
      target_entry: data.id,
      seasons: episodes.map((e) => e.season),
      episodes: episodes.map((e) => e.episode),
    })
    if (marked.error) {
      // Taken back, so the next try starts clean instead of finding it "already there".
      await db.from('library_entries').delete().eq('id', data.id)
      throw marked.error
    }
  }
  return { outcome: 'added', mediaItemId }
}
