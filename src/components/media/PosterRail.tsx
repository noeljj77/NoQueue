import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface PosterRailProps {
  title: string
  /** Optional action at the heading's end (e.g. a "See all" link). */
  action?: ReactNode
  children: ReactNode
  className?: string
  /** Column width of each item. */
  itemWidth?: string
}

/** A titled horizontal row that scrolls with touch, trackpad or keyboard. */
export function PosterRail({
  title,
  action,
  children,
  className,
  itemWidth = 'clamp(8.5rem, 28vw, 10.5rem)',
}: PosterRailProps) {
  const headingId = `rail-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  return (
    <section aria-labelledby={headingId} className={cn('min-w-0', className)}>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 id={headingId} className="font-display text-2xl">
          {title}
        </h2>
        {action}
      </div>
      <div
        role="list"
        tabIndex={0}
        aria-labelledby={headingId}
        className="rail -mx-1 gap-5 px-1 pt-1 pb-3"
        style={{ gridAutoColumns: itemWidth }}
      >
        {children}
      </div>
    </section>
  )
}

export function RailItem({ children }: { children: ReactNode }) {
  return <div role="listitem">{children}</div>
}
