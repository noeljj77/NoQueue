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

/** The most a note can hold, as the database has it. */
export const REVIEW_LIMIT = 5000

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
  const over = form.review.trim().length - REVIEW_LIMIT
  if (over > 0)
    errors.review = `That’s ${over.toLocaleString('en')} over the limit of 5,000 characters.`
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

/**
 * Only what changed since the form was opened, so saving here doesn't put back
 * something changed meanwhile in another tab or on another device.
 */
export function changedValues(before: EntryWrite, after: EntryWrite): EntryWrite {
  return Object.fromEntries(
    Object.entries(after).filter(([key, value]) => before[key as keyof EntryWrite] !== value),
  )
}
