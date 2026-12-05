/**
 * Watch tracking. Clients only write watch_events; the database derives
 * episode_progress and rewatch flags from them in the same transaction.
 */
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { fetchAll } from '@/lib/fetchAll'
import { requireSupabase } from '@/lib/supabase'
import type { Database } from '@/types/database'

export type ProgressRow = Database['public']['Tables']['episode_progress']['Row']

export interface EpisodeRef {
  season: number
  episode: number
}

export const episodeKey = (season: number, episode: number) => `${season}:${episode}`

export const watchKeys = {
  progress: (entryId: string) => ['watch', 'progress', entryId] as const,
}

/**
 * Refreshes everything a watch change affects. A first load already on its way
 * may predate the change, and invalidating doesn't restart one, so stop it first.
 */
async function invalidateWatches(queryClient: QueryClient) {
  const keys = [['watch'], ['library'], ['media-item'], ['social']]
  await Promise.all(keys.map((queryKey) => queryClient.cancelQueries({ queryKey })))
  await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
}

/** Unique watched episodes for one entry, keyed `season:episode`. */
export function useEpisodeProgress(entryId: string | null) {
  return useQuery({
    queryKey: entryId ? watchKeys.progress(entryId) : ['watch', 'progress', 'none'],
    enabled: !!entryId,
    queryFn: async () => {
      const data = await fetchAll((from, to) =>
        requireSupabase()
          .from('episode_progress')
          .select('season_number, episode_number, times_watched')
          .eq('library_entry_id', entryId as string)
          .order('season_number')
          .order('episode_number')
          .range(from, to),
      )
      return new Map(data.map((row) => [episodeKey(row.season_number, row.episode_number), row]))
    },
  })
}

/** Unique episodes watched of one entry, specials excluded. */
export async function countEpisodesWatched(entryId: string): Promise<number> {
  const { count, error } = await requireSupabase()
    .from('episode_progress')
    .select('id', { count: 'exact', head: true })
    .eq('library_entry_id', entryId)
    .gt('season_number', 0)
  if (error) throw error
  return count ?? 0
}

interface Position {
  season: number | null
  episode: number | null
}

const after = (a: EpisodeRef, b: Position) =>
  b.episode == null ||
  a.season > (b.season ?? 0) ||
  (a.season === (b.season ?? 0) && a.episode > b.episode)

/**
 * Logs one viewing of each episode (a rewatch if it was watched before), then
 * moves the entry's "current" position forward to the furthest one logged.
 */
export function useLogEpisodes() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      entryId,
      episodes,
      position,
    }: {
      entryId: string
      episodes: EpisodeRef[]
      position: Position
    }) => {
      if (!user) throw new Error('Sign in to log watches')
      if (episodes.length === 0) return { logged: [] }
      const db = requireSupabase()
      const { data, error } = await db
        .from('watch_events')
        .insert(
          episodes.map((e) => ({
            user_id: user.id,
            library_entry_id: entryId,
            event_type: 'episode_watch' as const,
            season_number: e.season,
            episode_number: e.episode,
          })),
        )
        .select('id')
      if (error) throw error
      const logged = data.map((row) => row.id)
      // Specials (season 0) don't move the main position.
      const furthest = episodes
        .filter((e) => e.season > 0)
        .reduce<EpisodeRef | null>((best, e) => (!best || after(e, best) ? e : best), null)
      if (furthest && after(furthest, position)) {
        const { error: moveError } = await db
          .from('library_entries')
          .update({
            current_season_number: furthest.season,
            current_episode_number: furthest.episode,
          })
          .eq('id', entryId)
        if (moveError) throw moveError
      }
      return { logged }
    },
    onSuccess: () => invalidateWatches(queryClient),
  })
}

/** Takes back exactly the viewings just logged, and the position as it was before. */
export function useUndoLog() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      entryId,
      logged,
      position,
    }: {
      entryId: string
      logged: string[]
      position: Position
    }) => {
      const db = requireSupabase()
      const { error } = await db.from('watch_events').delete().in('id', logged)
      if (error) throw error
      const { error: moveError } = await db
        .from('library_entries')
        .update({
          current_season_number: position.season,
          current_episode_number: position.episode,
        })
        .eq('id', entryId)
      if (moveError) throw moveError
    },
    onSuccess: () => invalidateWatches(queryClient),
  })
}

/**
 * Makes the watched episodes match "how far have you watched?". Marks carry no
 * date, so they never turn a viewing logged later into the first one.
 */
export function useSetWatchedSoFar() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ entryId, episodes }: { entryId: string; episodes: EpisodeRef[] }) => {
      const { error } = await requireSupabase().rpc('set_watched_so_far', {
        target_entry: entryId,
        seasons: episodes.map((e) => e.season),
        episodes: episodes.map((e) => e.episode),
      })
      if (error) throw error
    },
    onSuccess: () => invalidateWatches(queryClient),
  })
}

/** Removes every viewing of the given episodes (or a whole season). */
export function useUnmarkEpisodes() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      entryId,
      season,
      episode,
    }: {
      entryId: string
      season: number
      /** Omit to unmark the whole season. */
      episode?: number
    }) => {
      let query = requireSupabase()
        .from('watch_events')
        .delete()
        .eq('library_entry_id', entryId)
        .eq('event_type', 'episode_watch')
        .eq('season_number', season)
      if (episode !== undefined) query = query.eq('episode_number', episode)
      const { error } = await query
      if (error) throw error
    },
    onSuccess: () => invalidateWatches(queryClient),
  })
}
