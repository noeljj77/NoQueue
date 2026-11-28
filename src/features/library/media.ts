import type { MediaSummary } from '@/types/media'
import { titleRouteId } from './queries'

/** Columns for showing a saved title as a poster or row (no user data). */
export const MEDIA_LITE = `id, kind, category, title, original_title, original_language, release_year,
  poster_url, backdrop_url, known_episode_count,
  media_sources ( provider, provider_item_id, provider_media_type )`

export interface MediaLiteRow {
  id: string
  kind: 'movie' | 'series'
  category: 'general' | 'anime'
  title: string
  original_title: string | null
  original_language: string | null
  release_year: number | null
  poster_url: string | null
  backdrop_url: string | null
  known_episode_count: number | null
  media_sources: { provider: string; provider_item_id: string; provider_media_type: string }[]
}

/** A saved title as the UI shows it; `id` is its route id (catalogue key or UUID). */
export function mediaFromRow(row: MediaLiteRow): MediaSummary {
  return {
    id: titleRouteId(row),
    title: row.title,
    originalTitle: row.original_title,
    originalLanguage: row.original_language,
    releaseYear: row.release_year,
    kind: row.kind,
    category: row.category,
    posterUrl: row.poster_url,
    backdropUrl: row.backdrop_url,
    episodeCount: row.known_episode_count,
  }
}
