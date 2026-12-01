import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/AuthProvider'
import { loadCatalogDetails, loadCatalogEpisodes, saveCatalogItem } from '@/features/catalog/api'
import type { CatalogRef } from '@/features/catalog/queries'
import { completionPatch, today } from '@/features/library/entry'
import { episodesSoFar } from '@/features/watch/soFar'
import { requireSupabase } from '@/lib/supabase'
import { importPicks, loadPicks } from './picks'
import type { ShelfTitle } from './shelfTitles'

const UNIQUE_VIOLATION = '23505'

/** One pick, as Completed and private. A title already in the library is left exactly as it is. */
async function addPick(userId: string, { type, providerId }: ShelfTitle) {
  const ref: CatalogRef = { provider: 'tmdb', providerMediaType: type, providerId }
  const db = requireSupabase()
  // Worked out before anything is saved, so a failure leaves nothing half done.
  const details = type === 'tv' ? await loadCatalogDetails(ref) : null
  const episodes = details
    ? await episodesSoFar(
        { ref, seasons: details.seasons, total: details.episodeCount },
        { type: 'all' },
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
      status: 'completed',
      visibility: 'private',
      ...completionPatch('completed', null),
    })
    .select('id')
    .single()
  if (error?.code === UNIQUE_VIOLATION) return 'already there'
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
  return 'added'
}

// One import at a time, however often the app shell mounts.
let running = false

/** After signing in, what was marked on the landing page is added to the library. */
export function PickImport() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const userId = user?.id

  useEffect(() => {
    if (!userId || running || loadPicks().length === 0) return
    async function run(id: string) {
      running = true
      try {
        const { added, failed } = await importPicks((title) => addPick(id, title))
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['library'] }),
          queryClient.invalidateQueries({ queryKey: ['stats'] }),
          queryClient.invalidateQueries({ queryKey: ['media-item'] }),
        ])
        if (added.length > 0)
          toast.success(
            added.length === 1
              ? `${added[0]} added to your library`
              : `${added.length} titles added to your library`,
            { description: 'From the shelf. Only you can see them.' },
          )
        if (failed.length > 0)
          toast.error(`Couldn’t add ${failed.join(', ')}`, {
            description: 'Still remembered here.',
            action: { label: 'Try again', onClick: () => void run(id) },
          })
      } finally {
        running = false
      }
    }
    void run(userId)
  }, [userId, queryClient])

  return null
}
