import { catalogKey, type SaveRequest } from '@catalog/contract'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { saveCatalogItem } from '@/features/catalog/api'
import { fetchAll } from '@/lib/fetchAll'
import { requireSupabase } from '@/lib/supabase'
import type { EpisodeProgress, LibraryEntrySummary, LibraryStatus, Visibility } from '@/types/media'
import { completionPatch, type EntryRow, type EntryWrite } from './entry'

const UNIQUE_VIOLATION = '23505'

const ENTRY_SELECT = `*,
  media_items (
    id, kind, category, title, original_title, original_language, release_year,
    poster_url, backdrop_url, overview, genres, known_episode_count, runtime_minutes,
    media_sources ( provider, provider_item_id, provider_media_type )
  ),
  episode_progress ( season_number )`

/** A library entry with everything the library page sorts and filters on. */
export interface LibraryEntry extends LibraryEntrySummary {
  row: EntryRow
  createdAt: string
}

export const libraryKeys = {
  list: (userId: string) => ['library', 'list', userId] as const,
}

type Loaded = EntryRow & {
  media_items: {
    id: string
    kind: 'movie' | 'series'
    category: 'general' | 'anime'
    title: string
    original_title: string | null
    original_language: string | null
    release_year: number | null
    poster_url: string | null
    backdrop_url: string | null
    overview: string | null
    genres: string[]
    known_episode_count: number | null
    runtime_minutes: number | null
    media_sources: { provider: string; provider_item_id: string; provider_media_type: string }[]
  } | null
  episode_progress: { season_number: number }[]
}

/** Route id for a saved title: the catalogue key when it has a source (no extra lookup), else its UUID. */
export function titleRouteId(media: {
  id: string
  media_sources: { provider: string; provider_item_id: string; provider_media_type: string }[]
}): string {
  const source = media.media_sources[0]
  if (source && (source.provider === 'tmdb' || source.provider === 'tenrai')) {
    const type = source.provider_media_type
    if (type === 'movie' || type === 'tv' || type === 'anime')
      return catalogKey(source.provider, type, source.provider_item_id)
  }
  return media.id
}

function toEntry(row: Loaded): LibraryEntry | null {
  const media = row.media_items
  if (!media) return null
  // Unique episodes watched; specials (season 0) are extra, not part of the total.
  const watched = row.episode_progress.filter((p) => p.season_number > 0).length
  const progress: EpisodeProgress | null =
    media.kind === 'series' && (watched > 0 || row.current_episode_number != null)
      ? {
          season: row.current_season_number,
          episode: row.current_episode_number,
          watched,
          total: media.known_episode_count,
        }
      : null
  const entryRow: EntryRow = { ...row }
  delete (entryRow as Partial<Loaded>).media_items
  delete (entryRow as Partial<Loaded>).episode_progress
  return {
    id: row.id,
    row: entryRow,
    status: row.status,
    isFavorite: row.is_favorite,
    rating: row.rating,
    visibility: row.visibility,
    updatedAt: row.updated_at,
    createdAt: row.created_at,
    progress,
    media: {
      id: titleRouteId(media),
      title: media.title,
      originalTitle: media.original_title,
      originalLanguage: media.original_language,
      releaseYear: media.release_year,
      kind: media.kind,
      category: media.category,
      posterUrl: media.poster_url,
      backdropUrl: media.backdrop_url,
      overview: media.overview,
      genres: media.genres,
      runtimeMinutes: media.runtime_minutes,
      episodeCount: media.known_episode_count,
    },
  }
}

/** The signed-in user's whole library. Small enough to sort and filter in the browser. */
export function useMyLibrary() {
  const { user } = useAuth()
  return useQuery({
    queryKey: libraryKeys.list(user?.id ?? 'anon'),
    enabled: !!user,
    queryFn: async () => {
      if (!user) throw new Error('Not signed in')
      const data = await fetchAll((from, to) =>
        requireSupabase()
          .from('library_entries')
          .select(ENTRY_SELECT)
          .eq('user_id', user.id)
          .order('updated_at', { ascending: false })
          .order('id')
          .range(from, to),
      )
      return (data as unknown as Loaded[]).flatMap((row) => toEntry(row) ?? [])
    },
  })
}

export type EntryTarget = SaveRequest | { type: 'existing'; mediaItemId: string }

interface SaveEntryInput {
  /** What to add, when there's no entry yet. */
  target: EntryTarget
  /** The entry to update; null to create one. */
  entryId: string | null
  values: EntryWrite
}

/**
 * Creates or updates the user's one entry for a title. A create that races an
 * existing entry (another tab) turns into an update instead of a duplicate.
 */
export function useSaveEntry() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ target, entryId, values }: SaveEntryInput) => {
      if (!user) throw new Error('Sign in to change your library')
      const db = requireSupabase()
      if (entryId) {
        const { error } = await db.from('library_entries').update(values).eq('id', entryId)
        if (error) throw error
        return { entryId }
      }
      const { mediaItemId } = target.type === 'existing' ? target : await saveCatalogItem(target)
      const { data, error } = await db
        .from('library_entries')
        .insert({ ...values, user_id: user.id, media_item_id: mediaItemId })
        .select('id')
        .single()
      if (!error) return { entryId: data.id, mediaItemId }
      if (error.code !== UNIQUE_VIOLATION) throw error
      const { data: existing, error: updateError } = await db
        .from('library_entries')
        .update(values)
        .eq('user_id', user.id)
        .eq('media_item_id', mediaItemId)
        .select('id')
        .single()
      if (updateError) throw updateError
      return { entryId: existing.id, mediaItemId }
    },
    onSuccess: () => invalidateLibrary(queryClient),
  })
}

/** Deletes an entry; its watch events and episode progress go with it (FK cascade). */
export function useRemoveEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (entryId: string) => {
      const { error } = await requireSupabase().from('library_entries').delete().eq('id', entryId)
      if (error) throw error
    },
    onSuccess: () => invalidateLibrary(queryClient),
  })
}

function invalidateLibrary(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['library'] }),
    queryClient.invalidateQueries({ queryKey: ['media-item'] }),
  ])
}

/** One-tap status change from a suggestion ("Mark completed?"). */
export function useQuickStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ entry, status }: { entry: EntryRow; status: LibraryStatus }) => {
      const patch: EntryWrite = { status, ...completionPatch(status, entry) }
      const { error } = await requireSupabase()
        .from('library_entries')
        .update(patch)
        .eq('id', entry.id)
      if (error) throw error
    },
    onSuccess: () => invalidateLibrary(queryClient),
  })
}

/** Who sees each of these titles, in one call. Resolves to how many changed. */
export function useSetVisibility() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ ids, visibility }: { ids: string[]; visibility: Visibility }) => {
      const { data, error } = await requireSupabase().rpc('set_entries_visibility', {
        entry_ids: ids,
        new_visibility: visibility,
      })
      if (error) throw error
      return data
    },
    onSettled: () =>
      Promise.all(
        [['library'], ['media-item'], ['social'], ['showcase']].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  })
}
