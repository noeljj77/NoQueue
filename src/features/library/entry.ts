/**
 * The library entry form: values, validation and the row we write. Pure, so
 * the rules (no rating when ratings are off, dates in order) are unit-tested.
 */
import type { Database } from '@/types/database'
import type { LibraryStatus, MediaKind, Visibility } from '@/types/media'

export type EntryRow = Database['public']['Tables']['library_entries']['Row']
export type EntryWrite = Database['public']['Tables']['library_entries']['Update']

export interface EntryForm {
  status: LibraryStatus
  /** `yyyy-mm-dd` or empty. */
  startedAt: string
  completedAt: string
  /** Raw input text; validated on save. */
  currentSeason: string
  currentEpisode: string
  /** Whole number 1–10, or null for unrated. */
  rating: number | null
  review: string
  reviewHasSpoilers: boolean
  isFavorite: boolean
  visibility: Visibility
}

export type EntryErrors = Partial<Record<keyof EntryForm, string>>

const text = (n: number | null) => (n == null ? '' : String(n))

export function formFromRow(row: EntryRow | null, defaultVisibility: Visibility): EntryForm {
  return {
    status: row?.status ?? 'planned',
    startedAt: row?.started_at ?? '',
    completedAt: row?.completed_at ?? '',
    currentSeason: text(row?.current_season_number ?? null),
    currentEpisode: text(row?.current_episode_number ?? null),
    rating: row?.rating ?? null,
    review: row?.review ?? '',
    reviewHasSpoilers: row?.review_has_spoilers ?? false,
    isFavorite: row?.is_favorite ?? false,
    visibility: row?.visibility ?? defaultVisibility,
  }
}

/** Local calendar date as `yyyy-mm-dd`. */
export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Fills empty dates that the new status implies; never overwrites what the user entered. */
export function withStatus(form: EntryForm, status: LibraryStatus, on = today()): EntryForm {
  const next = { ...form, status }
  if ((status === 'watching' || status === 'completed') && !next.startedAt) next.startedAt = on
  if (status === 'completed' && !next.completedAt) next.completedAt = on
  return next
}

const DATE = /^\d{4}-\d{2}-\d{2}$/
const isRealDate = (value: string) =>
  DATE.test(value) && !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime())

function wholeNumber(value: string, max: number): number | null | 'invalid' {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (!/^\d+$/.test(trimmed)) return 'invalid'
  const n = Number(trimmed)
  return n <= max ? n : 'invalid'
}

export function validateEntry(form: EntryForm, now = today()): EntryErrors {
  const errors: EntryErrors = {}
  for (const key of ['startedAt', 'completedAt'] as const) {
    const value = form[key]
    if (!value) continue
    if (!isRealDate(value)) errors[key] = 'Use a real date.'
    else if (value > now) errors[key] = 'Can’t be in the future.'
  }
  if (!errors.startedAt && !errors.completedAt && form.startedAt && form.completedAt) {
    if (form.completedAt < form.startedAt) errors.completedAt = 'Can’t be before you started.'
  }
  if (wholeNumber(form.currentSeason, 500) === 'invalid')
    errors.currentSeason = 'A whole number, 0 for specials.'
  if (wholeNumber(form.currentEpisode, 100000) === 'invalid')
    errors.currentEpisode = 'A whole number.'
  if (
    form.rating != null &&
    (!Number.isInteger(form.rating) || form.rating < 1 || form.rating > 10)
  )
    errors.rating = 'Pick 1 to 10.'
  if (form.review.length > 5000) errors.review = 'Keep it under 5,000 characters.'
  return errors
}

/**
 * The columns to write. With ratings off, `rating` is left out entirely so a
 * hidden score is kept, never cleared.
 */
export function rowFromForm(
  form: EntryForm,
  { ratingsEnabled, kind }: { ratingsEnabled: boolean; kind: MediaKind },
): EntryWrite {
  const review = form.review.trim()
  const row: EntryWrite = {
    status: form.status,
    started_at: form.startedAt || null,
    completed_at: form.completedAt || null,
    review: review || null,
    review_has_spoilers: review ? form.reviewHasSpoilers : false,
    is_favorite: form.isFavorite,
    visibility: form.visibility,
  }
  if (kind === 'series') {
    const season = wholeNumber(form.currentSeason, 500)
    const episode = wholeNumber(form.currentEpisode, 100000)
    row.current_season_number = typeof season === 'number' ? season : null
    row.current_episode_number = typeof episode === 'number' ? episode : null
  }
  if (ratingsEnabled) row.rating = form.rating
  return row
}
