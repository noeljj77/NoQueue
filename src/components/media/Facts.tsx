import { Fragment, type ReactNode } from 'react'

/**
 * Facts set in one line joined with " · ". Each one stays whole where it fits,
 * so a narrow screen breaks the line between facts, never in the middle of one.
 */
export function Facts({ items, className }: { items: ReactNode[]; className?: string }) {
  const list = items.filter(
    (item) => item !== null && item !== undefined && item !== false && item !== '',
  )
  if (list.length === 0) return null
  return (
    <p className={className}>
      {list.map((item, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span className="inline-block">
            {i > 0 && '· '}
            {item}
          </span>
        </Fragment>
      ))}
    </p>
  )
}
