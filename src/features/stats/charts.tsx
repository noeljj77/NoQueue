import { useState } from 'react'
import { cn } from '@/lib/utils'
import { niceMax, type CountRow } from './scale'
import type { Stats } from './queries'

const monthName = (month: number, style: 'short' | 'long' | 'narrow') =>
  new Intl.DateTimeFormat('en-GB', { month: style, timeZone: 'UTC' }).format(
    new Date(Date.UTC(2024, month - 1, 1)),
  )

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`

/** Films and episodes per month, stacked. Every value is also in the table below it. */
export function ActivityChart({ months, year }: { months: Stats['months']; year: number }) {
  const [active, setActive] = useState<number | null>(null)
  const max = niceMax(Math.max(...months.map((m) => m.films + m.episodes), 0))
  const shown = months.find((m) => m.month === active)

  return (
    <figure className="m-0">
      <ul className="text-muted-foreground mb-4 flex gap-5 text-sm">
        <LegendItem className="bg-chart-1">Films</LegendItem>
        <LegendItem className="bg-chart-2">Episodes</LegendItem>
      </ul>
      <div className="grid grid-cols-[2rem_1fr] gap-x-2">
        <div
          aria-hidden
          className="text-muted-foreground relative h-52 text-right text-xs tabular-nums"
        >
          {[max, max / 2, 0].map((tick, i) => (
            <span
              key={tick}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: `${i * 50}%` }}
            >
              {tick}
            </span>
          ))}
        </div>
        <div className="relative h-52" onMouseLeave={() => setActive(null)}>
          {[0, 50, 100].map((top) => (
            <div
              key={top}
              aria-hidden
              className="border-border absolute inset-x-0 border-t"
              style={{ top: `${top}%` }}
            />
          ))}
          <div className="absolute inset-0 grid grid-cols-12">
            {months.map((m) => (
              <div
                key={m.month}
                role="img"
                tabIndex={0}
                aria-label={`${monthName(m.month, 'long')} ${year}: ${plural(m.films, 'film')}, ${plural(m.episodes, 'episode')}`}
                onMouseEnter={() => setActive(m.month)}
                onFocus={() => setActive(m.month)}
                onBlur={() => setActive(null)}
                className={cn(
                  'flex h-full flex-col items-center justify-end gap-[2px] rounded-sm px-[2px] transition-colors',
                  active === m.month && 'bg-foreground/5',
                )}
              >
                {/* The 2px gap between segments is the surface showing through. */}
                {m.episodes > 0 && (
                  <Segment className="bg-chart-2 rounded-t" share={m.episodes / max} />
                )}
                {m.films > 0 && (
                  <Segment
                    className={cn('bg-chart-1', m.episodes === 0 && 'rounded-t')}
                    share={m.films / max}
                  />
                )}
              </div>
            ))}
          </div>
          {shown && (
            <div
              aria-hidden
              className="bg-popover text-popover-foreground pointer-events-none absolute top-0 z-10 rounded-lg border px-3 py-2 text-xs whitespace-nowrap shadow-lg"
              style={
                shown.month <= 6
                  ? { left: `${(shown.month / 12) * 100}%` }
                  : { right: `${((13 - shown.month) / 12) * 100}%` }
              }
            >
              <p className="mb-1 font-medium">
                {monthName(shown.month, 'long')} {year}
              </p>
              <p className="flex items-center gap-1.5">
                <span className="bg-chart-1 size-2 rounded-sm" /> {plural(shown.films, 'film')}
              </p>
              <p className="flex items-center gap-1.5">
                <span className="bg-chart-2 size-2 rounded-sm" />{' '}
                {plural(shown.episodes, 'episode')}
              </p>
            </div>
          )}
        </div>
        <span />
        <div
          aria-hidden
          className="text-muted-foreground mt-2 grid grid-cols-12 text-center text-xs"
        >
          {months.map((m) => (
            <span key={m.month}>
              <span className="sm:hidden">{monthName(m.month, 'narrow')}</span>
              <span className="hidden sm:inline">{monthName(m.month, 'short')}</span>
            </span>
          ))}
        </div>
      </div>
      <details className="mt-4 text-sm">
        <summary className="text-muted-foreground hover:text-foreground w-fit cursor-pointer rounded-sm py-2">
          Show as a table
        </summary>
        <table className="mt-2 w-full max-w-sm text-left tabular-nums">
          <caption className="sr-only">Films and episodes watched per month in {year}</caption>
          <thead className="text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 font-normal">
                Month
              </th>
              <th scope="col" className="py-1 text-right font-normal">
                Films
              </th>
              <th scope="col" className="py-1 text-right font-normal">
                Episodes
              </th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.month} className="border-t">
                <th scope="row" className="py-1 font-normal">
                  {monthName(m.month, 'long')}
                </th>
                <td className="py-1 text-right">{m.films}</td>
                <td className="py-1 text-right">{m.episodes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}

function Segment({ share, className }: { share: number; className: string }) {
  return (
    <div
      className={cn('min-h-[2px] w-full max-w-6 shrink-0', className)}
      // The gap comes out of the bar, so a full-height stack never overflows the plot.
      style={{ height: `calc(${share * 100}% - 1px)` }}
    />
  )
}

function LegendItem({ className, children }: { className: string; children: string }) {
  return (
    <li className="flex items-center gap-2">
      <span aria-hidden className={cn('size-2.5 rounded-sm', className)} />
      {children}
    </li>
  )
}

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
