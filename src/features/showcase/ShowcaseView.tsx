import { useId, useState } from 'react'
import { Link } from 'react-router'
import type { Showcase, Spine } from './showcase'
import { SpineLettering, SpinePoster } from './SpineLettering'
import { spineStyle } from './spineStyle'
import './showcase.css'

interface ShowcaseViewProps {
  showcase: Showcase
  /** Opened titles lead to their page. Off for signed-out visitors. */
  links: boolean
  /** Level of the shelf names. */
  heading?: 'h2' | 'h3'
}

/** A showcase to look through: pull a spine out, push it back. */
export function ShowcaseView({ showcase, links, heading: Heading = 'h2' }: ShowcaseViewProps) {
  const id = useId()
  return (
    <div className="space-y-10">
      {showcase.shelves.map((shelf, i) => (
        <section key={i} aria-labelledby={`${id}-${i}`}>
          <Heading
            id={`${id}-${i}`}
            className="font-display mb-3 text-xl [overflow-wrap:anywhere] sm:text-2xl"
          >
            {shelf.name}
          </Heading>
          <ul role="list" className="case-row">
            {shelf.spines.map((spine) => (
              <ViewSpine key={spine.entry} spine={spine} links={links} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function ViewSpine({ spine, links }: { spine: Spine; links: boolean }) {
  const [out, setOut] = useState(spine.faceOut)
  return (
    <li
      className="case-item"
      data-out={out || undefined}
      data-strip={(out && links) || undefined}
      style={spineStyle(spine)}
    >
      {out ? (
        <div className="case-face">
          <button
            type="button"
            aria-expanded
            onClick={() => setOut(false)}
            className="relative block min-h-0 flex-1 overflow-hidden"
          >
            <span className="absolute inset-0 flex">
              <SpinePoster spine={spine} />
            </span>
            <span className="sr-only">{spine.title}</span>
          </button>
          {links && (
            <Link
              to={`/title/${spine.key}`}
              className="bg-secondary text-secondary-foreground hover:bg-accent grid h-11 shrink-0 place-items-center text-sm font-medium"
            >
              Open<span className="sr-only"> {spine.title}</span>
            </Link>
          )}
        </div>
      ) : (
        <button
          type="button"
          className="case-spine"
          aria-expanded={false}
          onClick={() => setOut(true)}
        >
          <SpineLettering spine={spine} />
        </button>
      )}
    </li>
  )
}
