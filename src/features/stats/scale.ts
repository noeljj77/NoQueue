/** A round axis maximum at or above `value`, splitting into two whole-number steps. */
export function niceMax(value: number): number {
  if (value <= 2) return 2
  const power = 10 ** Math.floor(Math.log10(value))
  for (const step of [1, 1.2, 1.6, 2, 3, 4, 6, 8, 10]) {
    const candidate = Math.round(step * power)
    if (candidate >= value && candidate % 2 === 0) return candidate
  }
  return 10 * power
}

export interface CountRow {
  label: string
  count: number
}

/** The largest `keep` rows; the rest fold into "Other" so nothing is lost. */
export function foldTail(rows: CountRow[], keep: number): CountRow[] {
  if (rows.length <= keep + 1) return rows
  const other = rows.slice(keep).reduce((sum, row) => sum + row.count, 0)
  return [...rows.slice(0, keep), { label: 'Other', count: other }]
}

/** Whole hours under 1 hour read as minutes instead of "0 hours". */
export function watchTime(minutes: number): { value: string; unit: string } {
  if (minutes < 60) return { value: String(minutes), unit: minutes === 1 ? 'minute' : 'minutes' }
  const hours = Math.round(minutes / 60)
  return { value: hours.toLocaleString('en-GB'), unit: hours === 1 ? 'hour' : 'hours' }
}
