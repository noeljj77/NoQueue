import type { CountRow } from './scale'

/** Ranked horizontal bars, one colour: length carries the value, the number is printed. */
export function BarList({ rows, label }: { rows: CountRow[]; label: string }) {
  const max = Math.max(...rows.map((r) => r.count), 1)
  return (
    <ol aria-label={label} className="space-y-3">
      {rows.map((row) => (
        <li key={row.label}>
          <div className="mb-1 flex items-baseline justify-between gap-4 text-sm">
            <span className="min-w-0 truncate">{row.label}</span>
            <span className="text-muted-foreground tabular-nums">{row.count}</span>
          </div>
          <div aria-hidden className="h-2">
            <div
              className="bg-chart-1 h-full rounded-r"
              style={{ width: `${(row.count / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ol>
  )
}
