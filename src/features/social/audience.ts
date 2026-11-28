/**
 * "View as" preview. For other viewers, Row Level Security decides what comes
 * back; for the owner's preview we apply the same rules in the browser to the
 * owner's full data. Keep this in step with `can_view_record` and
 * `is_title_hidden_from` in the security migration (tests cover both sides).
 */
import type { MediaSummary, Visibility } from '@/types/media'

export type Audience = 'owner' | 'follower' | 'visitor'

export interface ProfileEntry {
  id: string
  mediaItemId: string
  media: MediaSummary
  status: 'planned' | 'watching' | 'completed' | 'on_hold' | 'dropped'
  isFavorite: boolean
  visibility: Visibility
  completedAt: string | null
  updatedAt: string
  season: number | null
  episode: number | null
}

export interface CollectionItem {
  mediaItemId: string
  position: number
  media: MediaSummary
}

export interface ProfileCollection {
  id: string
  name: string
  description: string | null
  emoji: string | null
  visibility: Visibility
  position: number
  coverMediaItemId: string | null
  items: CollectionItem[]
}

export interface ActivityItem {
  id: string
  eventType: 'movie_watch' | 'episode_watch'
  season: number | null
  episode: number | null
  watchedAt: string
  isRewatch: boolean
  entryVisibility: Visibility
  media: MediaSummary
}

export interface ProfileContent {
  entries: ProfileEntry[]
  /** Library entry ids in Top 10 order. */
  favorites: string[]
  collections: ProfileCollection[]
}

/** Whether a record with this visibility reaches the audience. */
export function reaches(
  visibility: Visibility,
  audience: Audience,
  profileVisibility: 'private' | 'public',
): boolean {
  if (audience === 'owner') return true
  if (audience === 'follower') return visibility !== 'private'
  return visibility === 'public' && profileVisibility === 'public'
}

/** The owner's content as another audience would receive it. */
export function asSeenBy(
  content: ProfileContent,
  audience: Audience,
  profileVisibility: 'private' | 'public',
): ProfileContent {
  if (audience === 'owner') return content
  // A visitor to a private profile gets the card only.
  if (audience === 'visitor' && profileVisibility === 'private')
    return { entries: [], favorites: [], collections: [] }

  const ok = (v: Visibility) => reaches(v, audience, profileVisibility)
  const entries = content.entries.filter((e) => ok(e.visibility))
  const kept = new Set(entries.map((e) => e.id))
  // Titles the owner tracks but this audience may not see stay out of collections.
  const hiddenTitles = new Set(
    content.entries.filter((e) => !ok(e.visibility)).map((e) => e.mediaItemId),
  )
  return {
    entries,
    favorites: content.favorites.filter((id) => kept.has(id)),
    collections: content.collections
      .filter((c) => ok(c.visibility))
      .map((c) => ({ ...c, items: c.items.filter((i) => !hiddenTitles.has(i.mediaItemId)) })),
  }
}

export function activitySeenBy(
  items: ActivityItem[],
  audience: Audience,
  profileVisibility: 'private' | 'public',
  showActivity: boolean,
): ActivityItem[] {
  if (audience === 'owner') return items
  if (!showActivity) return []
  return items.filter((i) => reaches(i.entryVisibility, audience, profileVisibility))
}
