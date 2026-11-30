import type { EpisodeProgress, MediaSummary } from '@/types/media'

const languageNames = new Intl.DisplayNames(['en'], { type: 'language' })

/** `ml` → `Malayalam`. Falls back to the upper-cased code. */
export function languageName(code: string | null | undefined): string | null {
  if (!code) return null
  try {
    return languageNames.of(code) ?? code.toUpperCase()
  } catch {
    return code.toUpperCase()
  }
}

export function kindLabel(media: Pick<MediaSummary, 'kind' | 'category'>): string {
  if (media.category === 'anime') return media.kind === 'movie' ? 'Anime film' : 'Anime'
  return media.kind === 'movie' ? 'Film' : 'Series'
}

/** `S2 · E5` style position, or null when unknown. */
export function episodePosition(progress: EpisodeProgress | null | undefined): string | null {
  if (!progress || progress.episode == null) return null
  return progress.season != null
    ? `S${progress.season} · E${progress.episode}`
    : `E${progress.episode}`
}

/** Progress fraction 0–1, or null when the total is unknown (show a count instead). */
export function progressFraction(progress: EpisodeProgress | null | undefined): number | null {
  if (!progress || progress.total == null || progress.total <= 0) return null
  return Math.min(1, Math.max(0, progress.watched / progress.total))
}

/** Stable hue 0–359 from a string, for fallback poster grounds. */
export function hueFromString(value: string): number {
  let hash = 0
  for (let i = 0; i < value.length; i++) hash = (hash * 31 + value.charCodeAt(i)) | 0
  return Math.abs(hash) % 360
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** `2008-01-20` → `20 Jan 2008`. Null for missing or malformed dates. */
export function formatDate(iso: string | null | undefined): string | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null
  return dateFormat.format(new Date(`${iso}T00:00:00Z`))
}

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' })

/** `IN` → `India`. Falls back to the code. */
export function regionName(code: string): string {
  try {
    return regionNames.of(code) ?? code
  } catch {
    return code
  }
}
