/**
 * Watch tracking. Clients only write watch_events; the database derives
 * episode_progress and rewatch flags from them in the same transaction.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { fetchAll } from '@/lib/fetchAll'
import { refreshEntries } from '@/lib/refreshEntries'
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

const after = (a: EpisodeRef, b: EpisodeRef) =>
  a.season > b.season || (a.season === b.season && a.episode > b.episode)

/**
 * Logs one viewing of each episode (a rewatch if it was watched before), then
 * moves the entry's "current" position forward to the furthest one logged.
 * Several can run at once, so the database compares positions, not the page.
 */
export function useLogEpisodes() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ entryId, episodes }: { entryId: string; episodes: EpisodeRef[] }) => {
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
      if (furthest) {
        const { season, episode } = furthest
        const { error: moveError } = await db
          .from('library_entries')
          .update({
            current_season_number: season,
            current_episode_number: episode,
          })
          .eq('id', entryId)
          .or(
            `current_episode_number.is.null,current_season_number.is.null,current_season_number.lt.${season},and(current_season_number.eq.${season},current_episode_number.lt.${episode})`,
          )
        if (moveError) throw moveError
      }
      return { logged }
    },
    onSettled: () => refreshEntries(queryClient),
  })
}

/** Ids go in the address, which has a length limit. */
const IDS_AT_ONCE = 100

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
      for (let i = 0; i < logged.length; i += IDS_AT_ONCE) {
        const { error } = await db
          .from('watch_events')
          .delete()
          .in('id', logged.slice(i, i + IDS_AT_ONCE))
        if (error) throw error
      }
      const { error: moveError } = await db
        .from('library_entries')
        .update({
          current_season_number: position.season,
          current_episode_number: position.episode,
        })
        .eq('id', entryId)
      if (moveError) throw moveError
    },
    onSettled: () => refreshEntries(queryClient),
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
    onSettled: () => refreshEntries(queryClient),
  })
}

/**
 * Removes every viewing of an episode or a whole season. When that was where the
 * entry had got to, it goes back to the furthest episode still watched.
 */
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
      const db = requireSupabase()
      let query = db
        .from('watch_events')
        .delete()
        .eq('library_entry_id', entryId)
        .eq('event_type', 'episode_watch')
        .eq('season_number', season)
      if (episode !== undefined) query = query.eq('episode_number', episode)
      const { error } = await query
      if (error) throw error
      // Specials (season 0) don't move the main position.
      if (season === 0) return

      const readFurthest = async () => {
        const { data, error: readError } = await db
          .from('episode_progress')
          .select('season_number, episode_number')
          .eq('library_entry_id', entryId)
          .gt('season_number', 0)
          .order('season_number', { ascending: false })
          .order('episode_number', { ascending: false })
          .limit(1)
          .maybeSingle()
        if (readError) throw readError
        return data
      }
      let from: { season: number; episode?: number } = { season, episode }
      let furthest = await readFurthest()
      for (;;) {
        let move = db
          .from('library_entries')
          .update({
            current_season_number: furthest?.season_number ?? null,
            current_episode_number: furthest?.episode_number ?? null,
          })
          .eq('id', entryId)
          .eq('current_season_number', from.season)
        if (from.episode !== undefined) move = move.eq('current_episode_number', from.episode)
        const { error: moveError } = await move
        if (moveError) throw moveError
        // Another episode may have been ticked or unticked meanwhile; follow it.
        const now = await readFurthest()
        if (
          !furthest ||
          (now?.season_number === furthest.season_number &&
            now.episode_number === furthest.episode_number)
        )
          return
        from = { season: furthest.season_number, episode: furthest.episode_number }
        furthest = now
      }
    },
    onSettled: () => refreshEntries(queryClient),
  })
}
