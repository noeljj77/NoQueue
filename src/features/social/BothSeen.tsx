import { useState } from 'react'
import { Link } from 'react-router'
import { useMyLibrary } from '@/features/library/queries'
import { inCommon } from './inCommon'
import type { ProfileEntry } from './audience'

/** "You've both seen 14 of these", opening to say which. */
export function BothSeen({ entries }: { entries: ProfileEntry[] }) {
  const library = useMyLibrary()
  const [open, setOpen] = useState(false)
  const common = inCommon(entries, library.data ?? [])
  if (common.length === 0) return null
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="min-h-11 text-left underline decoration-1 underline-offset-4"
      >
        You’ve both seen {common.length === 1 ? 'one of these' : `${common.length} of these`}
      </button>
      {open && (
        <ul className="text-muted-foreground flex max-w-3xl flex-wrap gap-x-5 gap-y-1 text-sm">
          {common.map((media) => (
            <li key={media.id}>
              <Link
                to={`/title/${media.id}`}
                className="hover:text-foreground inline-flex min-h-8 items-center"
              >
                {media.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
