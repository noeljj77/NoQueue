/**
 * Profiles, follows, blocks and reports. Reads of other people go through RLS
 * or the SECURITY DEFINER helpers in the social migration, which return only
 * what the viewer may see.
 */
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { MEDIA_LITE, mediaFromRow, type MediaLiteRow } from '@/features/library/media'
import { titleRouteId } from '@/features/library/queries'
import { fetchAll } from '@/lib/fetchAll'
import { requireSupabase } from '@/lib/supabase'
import type { Database } from '@/types/database'
import type { Visibility } from '@/types/media'
import type { ActivityItem, ProfileCollection, ProfileContent, ProfileEntry } from './audience'
import type { StatKey } from './layout'

type Fns = Database['public']['Functions']
export type ProfileCard = Fns['get_profile_card']['Returns'][number]
export type PersonCard = Fns['get_follow_list']['Returns'][number]
export type FollowRequest = Fns['get_my_follow_requests']['Returns'][number]
export type BlockedPerson = Fns['get_my_blocks']['Returns'][number]
export type FoundProfile = Fns['find_profiles']['Returns'][number]

export const socialKeys = {
  card: (username: string) => ['social', 'card', username.toLowerCase()] as const,
  content: (userId: string) => ['social', 'content', userId] as const,
  stats: (userId: string) => ['social', 'stats', userId] as const,
  activity: (userId: string) => ['social', 'activity', userId] as const,
  list: (userId: string, list: 'followers' | 'following') =>
    ['social', 'list', userId, list] as const,
  requests: () => ['social', 'requests'] as const,
  outgoing: () => ['social', 'outgoing'] as const,
  blocks: () => ['social', 'blocks'] as const,
  find: (q: string) => ['social', 'find', q.toLowerCase()] as const,
}

export function invalidateSocial(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['social'] }),
    queryClient.invalidateQueries({ queryKey: ['profile'] }),
  ])
}

/** What this viewer may know about a profile; null when missing or it blocked them. */
export function useProfileCard(username: string) {
  const { user } = useAuth()
  return useQuery({
    queryKey: socialKeys.card(username),
    enabled: !!user && username.length > 0,
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('get_profile_card', {
        target_username: username,
      })
      if (error) throw error
      return data[0] ?? null
    },
  })
}

const ENTRY_COLUMNS = `id, media_item_id, status, is_favorite, visibility, completed_at, updated_at,
  current_season_number, current_episode_number,
  media_items ( ${MEDIA_LITE} )`

interface EntryLoaded {
  id: string
  media_item_id: string
  status: ProfileEntry['status']
  is_favorite: boolean
  visibility: Visibility
  completed_at: string | null
  updated_at: string
  current_season_number: number | null
  current_episode_number: number | null
  media_items: MediaLiteRow | null
}

export const COLLECTION_COLUMNS = `id, user_id, name, description, emoji, visibility, position,
  collection_items ( media_item_id, position, is_cover, media_items ( ${MEDIA_LITE} ) )`

export interface CollectionLoaded {
  id: string
  user_id: string
  name: string
  description: string | null
  emoji: string | null
  visibility: Visibility
  position: number
  collection_items: {
    media_item_id: string
    position: number
    is_cover: boolean
    media_items: MediaLiteRow | null
  }[]
}

export function toCollection(row: CollectionLoaded): ProfileCollection {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    emoji: row.emoji,
    visibility: row.visibility,
    position: row.position,
    coverMediaItemId: row.collection_items.find((i) => i.is_cover)?.media_item_id ?? null,
    items: row.collection_items
      .flatMap((i) =>
        i.media_items
          ? [
              {
                mediaItemId: i.media_item_id,
                position: i.position,
                media: mediaFromRow(i.media_items),
              },
            ]
          : [],
      )
      .sort((a, b) => a.position - b.position),
  }
}

/**
 * A profile's entries, Top 10 and collections. Ratings and reviews are never
 * selected: profiles don't show them. RLS trims everything to what the viewer
 * may see (the owner gets it all, which powers the "view as" preview).
 */
export function useProfileContent(userId: string | null) {
  return useQuery({
    queryKey: socialKeys.content(userId ?? 'none'),
    enabled: !!userId,
    queryFn: async (): Promise<ProfileContent> => {
      const db = requireSupabase()
      const id = userId as string
      const [entries, favorites, collections] = await Promise.all([
        fetchAll((from, to) =>
          db
            .from('library_entries')
            .select(ENTRY_COLUMNS)
            .eq('user_id', id)
            .order('updated_at', { ascending: false })
            .order('id')
            .range(from, to),
        ),
        db
          .from('profile_favorites')
          .select('library_entry_id, position')
          .eq('user_id', id)
          .order('position'),
        db
          .from('custom_collections')
          .select(COLLECTION_COLUMNS)
          .eq('user_id', id)
          .order('position'),
      ])
      if (favorites.error) throw favorites.error
      if (collections.error) throw collections.error
      return {
        entries: (entries as unknown as EntryLoaded[]).flatMap((row) =>
          row.media_items
            ? [
                {
                  id: row.id,
                  mediaItemId: row.media_item_id,
                  media: mediaFromRow(row.media_items),
                  status: row.status,
                  isFavorite: row.is_favorite,
                  visibility: row.visibility,
                  completedAt: row.completed_at,
                  updatedAt: row.updated_at,
                  season: row.current_season_number,
                  episode: row.current_episode_number,
                },
              ]
            : [],
        ),
        favorites: favorites.data.map((f) => f.library_entry_id),
        collections: (collections.data as unknown as CollectionLoaded[]).map(toCollection),
      }
    },
  })
}

export type ProfileStats = Partial<Record<StatKey, number>>

export function useProfileStats(userId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: socialKeys.stats(userId ?? 'none'),
    enabled: !!userId && enabled,
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('get_profile_stats', {
        target: userId as string,
      })
      if (error) throw error
      return (data ?? null) as ProfileStats | null
    },
  })
}

export function useProfileActivity(userId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: socialKeys.activity(userId ?? 'none'),
    enabled: !!userId && enabled,
    queryFn: async (): Promise<ActivityItem[]> => {
      const { data, error } = await requireSupabase().rpc('get_profile_activity', {
        target: userId as string,
        max_results: 20,
      })
      if (error) throw error
      return data.map((row) => ({
        id: row.id,
        eventType: row.event_type,
        season: row.season_number,
        episode: row.episode_number,
        watchedAt: row.watched_at,
        isRewatch: row.is_rewatch,
        entryVisibility: row.entry_visibility,
        media: {
          id: titleRouteId({
            id: row.media_item_id,
            media_sources: row.provider
              ? [
                  {
                    provider: row.provider,
                    provider_item_id: row.provider_item_id,
                    provider_media_type: row.provider_media_type,
                  },
                ]
              : [],
          }),
          title: row.title,
          originalTitle: row.original_title,
          originalLanguage: row.original_language,
          releaseYear: row.release_year,
          kind: row.kind,
          category: row.category,
          posterUrl: row.poster_url,
        },
      }))
    },
  })
}

export function useFollowList(
  userId: string | null,
  list: 'followers' | 'following',
  enabled = true,
) {
  return useQuery({
    queryKey: socialKeys.list(userId ?? 'none', list),
    enabled: !!userId && enabled,
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('get_follow_list', {
        target: userId as string,
        list,
      })
      if (error) throw error
      return data
    },
  })
}

export function useMyFollowRequests() {
  const { user } = useAuth()
  return useQuery({
    queryKey: socialKeys.requests(),
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('get_my_follow_requests')
      if (error) throw error
      return data
    },
  })
}

/** Who I follow or have asked to follow: followed id → status. */
export function useMyOutgoingFollows() {
  const { user } = useAuth()
  return useQuery({
    queryKey: socialKeys.outgoing(),
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('follows')
        .select('followed_id, status')
        .eq('follower_id', user?.id ?? '')
      if (error) throw error
      return new Map(data.map((f) => [f.followed_id, f.status]))
    },
  })
}

export function useMyBlocks() {
  const { user } = useAuth()
  return useQuery({
    queryKey: socialKeys.blocks(),
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('get_my_blocks')
      if (error) throw error
      return data
    },
  })
}

export function useFindProfiles(search: string) {
  const { user } = useAuth()
  const q = search.trim().toLowerCase()
  return useQuery({
    queryKey: socialKeys.find(q),
    enabled: !!user && q.length >= 2,
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('find_profiles', {
        search: q,
        max_results: 20,
      })
      if (error) throw error
      return data.filter((p) => p.id !== user?.id)
    },
  })
}

/* ───────────────────────────── Mutations ───────────────────────────── */

function useSocialMutation<T>(fn: (input: T, me: string) => Promise<void>) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: T) => {
      if (!user) throw new Error('Sign in first')
      await fn(input, user.id)
    },
    onSettled: () => invalidateSocial(queryClient),
  })
}

/** Follow someone. The database decides: accepted for public profiles, pending for private. */
export function useFollow() {
  return useSocialMutation<string>(async (targetId, me) => {
    const { error } = await requireSupabase()
      .from('follows')
      .insert({ follower_id: me, followed_id: targetId })
    if (error) throw error
  })
}

/** Unfollow, or cancel a pending request. */
export function useUnfollow() {
  return useSocialMutation<string>(async (targetId, me) => {
    const { error } = await requireSupabase()
      .from('follows')
      .delete()
      .eq('follower_id', me)
      .eq('followed_id', targetId)
    if (error) throw error
  })
}

export function useAcceptFollower() {
  return useSocialMutation<string>(async (followerId, me) => {
    const { error } = await requireSupabase()
      .from('follows')
      .update({ status: 'accepted' })
      .eq('follower_id', followerId)
      .eq('followed_id', me)
    if (error) throw error
  })
}

/** Decline a request, or remove an existing follower. */
export function useRemoveFollower() {
  return useSocialMutation<string>(async (followerId, me) => {
    const { error } = await requireSupabase()
      .from('follows')
      .delete()
      .eq('follower_id', followerId)
      .eq('followed_id', me)
    if (error) throw error
  })
}

/** Blocking also removes follows both ways (database trigger). */
export function useBlock() {
  return useSocialMutation<string>(async (targetId, me) => {
    const { error } = await requireSupabase()
      .from('user_blocks')
      .insert({ blocker_id: me, blocked_id: targetId })
    if (error && error.code !== '23505') throw error
  })
}

export function useUnblock() {
  return useSocialMutation<string>(async (targetId, me) => {
    const { error } = await requireSupabase()
      .from('user_blocks')
      .delete()
      .eq('blocker_id', me)
      .eq('blocked_id', targetId)
    if (error) throw error
  })
}

export interface ReportInput {
  userId: string
  contentType: 'profile' | 'collection'
  contentId?: string
  reason: string
}

export function useReport() {
  return useSocialMutation<ReportInput>(async (input, me) => {
    const { error } = await requireSupabase()
      .from('user_reports')
      .insert({
        reporter_id: me,
        reported_user_id: input.userId,
        content_type: input.contentType,
        content_id: input.contentId ?? null,
        reason: input.reason,
      })
    if (error) throw error
  })
}

/** Replaces the Top 10 with these entry ids, in order (one atomic call). */
export function useSetFavorites() {
  return useSocialMutation<string[]>(async (entryIds) => {
    const { error } = await requireSupabase().rpc('set_profile_favorites', { entry_ids: entryIds })
    if (error) throw error
  })
}

export type ProfilePatch = Database['public']['Tables']['profiles']['Update']

/** Plain words for the database's profile rule errors. */
export function profileErrorMessage(error: { code?: string; message: string }): string {
  if (error.code === '23505') return 'That username is taken.'
  if (error.code === '23514')
    return error.message.includes('username')
      ? 'Usernames are 3–24 lowercase letters, digits, dots or underscores, and some names are reserved.'
      : 'That value isn’t allowed.'
  return error.message
}

/** Saves the signed-in user's profile and refreshes every view of it. */
export function useSaveProfile() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (patch: ProfilePatch) => {
      if (!user) throw new Error('Sign in first')
      const { data, error } = await requireSupabase()
        .from('profiles')
        .update(patch)
        .eq('id', user.id)
        .select()
        .single()
      if (error) throw Object.assign(new Error(profileErrorMessage(error)), { code: error.code })
      return data
    },
    onSuccess: (data) => {
      if (user) queryClient.setQueryData(['profile', user.id], data)
    },
    onSettled: () => invalidateSocial(queryClient),
  })
}
