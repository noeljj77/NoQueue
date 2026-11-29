/**
 * Watch tracking. Clients only write watch_events; the database derives
 * episode_progress and rewatch flags from them in the same transaction.
 */
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { fetchAll } from '@/lib/fetchAll'
import { requireSupabase } from '@/lib/supabase'
import type { Database } from '@/types/database'

export type WatchRow = Database['public']['Tables']['watch_events']['Row']
export type ProgressRow = Database['public']['Tables']['episode_progress']['Row']

export interface EpisodeRef {
  season: number
  episode: number
}

export const episodeKey = (season: number, episode: number) => `${season}:${episode}`

export const watchKeys = {
  progress: (entryId: string) => ['watch', 'progress', entryId] as const,
  entryEvents: (entryId: string) => ['watch', 'events', entryId] as const,
  diary: (filters: DiaryFilters) => ['watch', 'diary', filters] as const,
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
          .select('season_number, episode_number, times_watched, last_watched_at')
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

/** Every viewing of one entry, newest first (films show these as their watch list). */
export function useEntryWatches(entryId: string | null) {
  return useQuery({
    queryKey: entryId ? watchKeys.entryEvents(entryId) : ['watch', 'events', 'none'],
    enabled: !!entryId,
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('watch_events')
        .select('*')
        .eq('library_entry_id', entryId as string)
        .order('watched_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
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
      watchedAt = new Date().toISOString(),
    }: {
      entryId: string
      episodes: EpisodeRef[]
      position: Position
      watchedAt?: string
    }) => {
      if (!user) throw new Error('Sign in to log watches')
      if (episodes.length === 0) return
      const db = requireSupabase()
      const { error } = await db.from('watch_events').insert(
        episodes.map((e) => ({
          user_id: user.id,
          library_entry_id: entryId,
          event_type: 'episode_watch' as const,
          season_number: e.season,
          episode_number: e.episode,
          watched_at: watchedAt,
        })),
      )
      if (error) throw error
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
    },
    onSuccess: () => invalidateWatches(queryClient),
  })
}

/**
 * Makes the watched episodes match "how far have you watched?". Marks carry no
 * date, so they count towards progress but stay out of the diary and charts.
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

export function useLogFilmWatch() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      entryId,
      watchedAt,
      note,
    }: {
      entryId: string
      watchedAt: string
      note: string | null
    }) => {
      if (!user) throw new Error('Sign in to log watches')
      const { error } = await requireSupabase().from('watch_events').insert({
        user_id: user.id,
        library_entry_id: entryId,
        event_type: 'movie_watch',
        watched_at: watchedAt,
        note,
      })
      if (error) throw error
    },
    onSuccess: () => invalidateWatches(queryClient),
  })
}

export function useUpdateWatch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      watchedAt,
      note,
    }: {
      id: string
      watchedAt: string
      note: string | null
    }) => {
      const { error } = await requireSupabase()
        .from('watch_events')
        .update({ watched_at: watchedAt, note })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => invalidateWatches(queryClient),
  })
}

export function useDeleteWatch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await requireSupabase().from('watch_events').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => invalidateWatches(queryClient),
  })
}

/* ───────────────────────────── Diary ───────────────────────────── */

export interface DiaryFilters {
  /** `yyyy-mm-dd`, inclusive, local days. */
  from?: string
  to?: string
  kind: 'all' | 'movie' | 'series' | 'anime'
  language?: string
  query: string
}

const DIARY_PAGE = 40

const DIARY_SELECT = `id, event_type, season_number, episode_number, watched_at, is_rewatch, note,
  library_entry_id,
  library_entries!inner (
    id, status,
    media_items!inner (
      id, kind, category, title, original_title, original_language, release_year, poster_url,
      media_sources ( provider, provider_item_id, provider_media_type )
    )
  )`

export interface DiaryMedia {
  id: string
  kind: 'movie' | 'series'
  category: 'general' | 'anime'
  title: string
  original_title: string | null
  original_language: string | null
  release_year: number | null
  poster_url: string | null
  media_sources: { provider: string; provider_item_id: string; provider_media_type: string }[]
}

export interface DiaryRow {
  id: string
  event_type: 'movie_watch' | 'episode_watch'
  season_number: number | null
  episode_number: number | null
  watched_at: string
  is_rewatch: boolean
  note: string | null
  library_entry_id: string
  library_entries: { id: string; status: string; media_items: DiaryMedia }
}

/** Local midnight of a `yyyy-mm-dd` day, as an ISO instant. */
const localDayStart = (day: string) => new Date(`${day}T00:00:00`).toISOString()

/** The signed-in user's watches, newest first, filtered server-side and paged. */
export function useDiary(filters: DiaryFilters) {
  const { user } = useAuth()
  return useInfiniteQuery({
    queryKey: watchKeys.diary(filters),
    enabled: !!user,
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      if (!user) throw new Error('Not signed in')
      let query = requireSupabase()
        .from('watch_events')
        .select(DIARY_SELECT)
        .eq('user_id', user.id)
        .eq('undated', false)
        .order('watched_at', { ascending: false })
        .order('id', { ascending: false })
        .range(pageParam, pageParam + DIARY_PAGE - 1)
        .abortSignal(signal)
      if (filters.from) query = query.gte('watched_at', localDayStart(filters.from))
      if (filters.to) {
        const next = new Date(`${filters.to}T00:00:00`)
        next.setDate(next.getDate() + 1)
        query = query.lt('watched_at', next.toISOString())
      }
      const media = 'library_entries.media_items'
      if (filters.kind === 'anime') query = query.eq(`${media}.category`, 'anime')
      else if (filters.kind !== 'all') query = query.eq(`${media}.kind`, filters.kind)
      if (filters.language) query = query.eq(`${media}.original_language`, filters.language)
      const q = filters.query.trim().replace(/[%*,()]/g, ' ')
      if (q) {
        query = query.or(`title.ilike.*${q}*,original_title.ilike.*${q}*`, {
          referencedTable: media,
        })
      }
      const { data, error } = await query
      if (error) throw error
      return data as unknown as DiaryRow[]
    },
    getNextPageParam: (last, pages) =>
      last.length === DIARY_PAGE ? pages.length * DIARY_PAGE : undefined,
  })
}
