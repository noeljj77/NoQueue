/**
 * UI-facing domain types. Provider response shapes never leak past the
 * catalogue adapters (Milestone 3); the database rows map onto these.
 */

/** Format of a work. Anime is a category that overlaps both formats. */
export type MediaKind = 'movie' | 'series'
export type MediaCategory = 'general' | 'anime'

export const LIBRARY_STATUSES = ['planned', 'watching', 'completed', 'on_hold', 'dropped'] as const
export type LibraryStatus = (typeof LIBRARY_STATUSES)[number]

export type Visibility = 'private' | 'followers' | 'public'

export interface MediaSummary {
  id: string
  title: string
  /** Title in its original script, when it differs from `title`. */
  originalTitle?: string | null
  /** ISO 639-1 code, e.g. `ml`, `ta`, `hi`, `ja`, `en`. */
  originalLanguage?: string | null
  releaseYear?: number | null
  kind: MediaKind
  category: MediaCategory
  posterUrl?: string | null
  backdropUrl?: string | null
  overview?: string | null
  genres?: string[]
  runtimeMinutes?: number | null
  episodeCount?: number | null
}

export interface EpisodeProgress {
  season: number | null
  episode: number | null
  /** Unique episodes watched. */
  watched: number
  /** Known total, or null for ongoing series with unknown totals. */
  total: number | null
}

export interface LibraryEntrySummary {
  id: string
  media: MediaSummary
  status: LibraryStatus
  isFavorite: boolean
  /** Whole number 1–10, or null when unrated. */
  rating: number | null
  visibility: Visibility
  progress?: EpisodeProgress | null
  updatedAt: string
}
