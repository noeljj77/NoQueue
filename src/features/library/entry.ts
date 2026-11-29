/**
 * The library entry form: values, validation and the row we write. Pure, so
 * the rules (no rating when ratings are off) are unit-tested. Where the user is
 * in a series is derived from the episodes marked, not typed here.
 */
import type { Database } from '@/types/database'
import type { LibraryStatus, Visibility } from '@/types/media'

export type EntryRow = Database['public']['Tables']['library_entries']['Row']
export type EntryWrite = Database['public']['Tables']['library_entries']['Update']

export interface EntryForm {
  status: LibraryStatus
  /** Whole number 1–10, or null for unrated. */
  rating: number | null
  review: string
  reviewHasSpoilers: boolean
  isFavorite: boolean
  visibility: Visibility
}

export type EntryErrors = Partial<Record<keyof EntryForm, string>>

export function formFromRow(row: EntryRow | null, defaultVisibility: Visibility): EntryForm {
  return {
    status: row?.status ?? 'planned',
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

/**
 * When a title was finished is kept only to order "Recently finished"; it is
 * never shown or asked for. Set once, when the status first becomes Completed.
 */
export function completionPatch(
  status: LibraryStatus,
  row: EntryRow | null,
  on = today(),
): Pick<EntryWrite, 'completed_at'> {
  if (status !== 'completed' || row?.completed_at) return {}
  // A start date entered before the fields were removed can't come after it.
  return { completed_at: row?.started_at && row.started_at > on ? row.started_at : on }
}

export function validateEntry(form: EntryForm): EntryErrors {
  const errors: EntryErrors = {}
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
  { ratingsEnabled, row = null }: { ratingsEnabled: boolean; row?: EntryRow | null },
  on = today(),
): EntryWrite {
  const review = form.review.trim()
  return {
    status: form.status,
    review: review || null,
    review_has_spoilers: review ? form.reviewHasSpoilers : false,
    is_favorite: form.isFavorite,
    visibility: form.visibility,
    ...completionPatch(form.status, row, on),
    ...(ratingsEnabled && { rating: form.rating }),
  }
}
