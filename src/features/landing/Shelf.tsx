import { Check } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'
import './shelf.css'

export interface ShelfItem {
  id: string
  title: string
  originalTitle: string | null
  language: string
  posterUrl: string
  /** The spine's colour: dark enough for cream lettering. */
  color: string
}

interface ShelfProps {
  label: string
  items: ShelfItem[]
  /** Only these stand; the rest lie down. All of them, if left out. */
  language?: string
  seen: ReadonlySet<string>
  onToggleSeen: (id: string) => void
  /** The one pulled out to begin with. */
  initialId?: string
}

// Uneven on purpose, like a real shelf. Long titles need nearly the full height.
const HEIGHTS = [88, 74, 94, 81, 69, 90, 77, 97, 84, 72, 91, 79]
const heightOf = (item: ShelfItem, i: number) =>
  item.title.length + (item.originalTitle?.length ?? 0) > 24 ? 97 : (HEIGHTS[i % 12] ?? 88)

/** Roughly how long the lettering is, in ems, so it can be sized to fit. */
const emsOf = ({ title, originalTitle }: ShelfItem) =>
  title.length * 0.64 + (originalTitle ? originalTitle.length * 0.66 + 0.8 : 0)

/**
 * Titles as spines on a shelf. Hovering, focusing or tapping one slides its
 * poster out. One tab stop; the arrow keys move along the titles standing up.
 */
export function Shelf({ label, items, language, seen, onToggleSeen, initialId }: ShelfProps) {
  const stands = (item: ShelfItem) => language === undefined || item.language === language
  const [wanted, setWanted] = useState(initialId ?? items[0]?.id)
  const standing = items.filter(stands)
  // A title that lies down closes; the first one still standing opens instead.
  const open = standing.find((item) => item.id === wanted) ?? standing[0]
  const list = useRef<HTMLUListElement>(null)
  const first = useRef(true)

  // Where the shelf is swiped, the open poster is kept in view.
  useEffect(() => {
    const shelf = list.current
    const el = shelf?.querySelector<HTMLElement>('[data-open]')
    if (!shelf || !el) return
    const smooth =
      !first.current && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    first.current = false
    const centre = () => {
      const left = el.offsetLeft + el.offsetWidth / 2 - shelf.clientWidth / 2
      shelf.scrollTo?.({ left, behavior: smooth ? 'smooth' : 'instant' })
    }
    centre()
    // Again once the poster has finished sliding out.
    const timer = window.setTimeout(centre, smooth ? 520 : 0)
    return () => window.clearTimeout(timer)
  }, [open?.id])

  // Opening scrolls a shelf that doesn't fit, which would slide the next spine under a
  // hovering mouse and open that too. There, only a click opens one.
  const scrolls = () => !!list.current && list.current.scrollWidth > list.current.clientWidth

  function onKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    if (!(event.target instanceof HTMLElement) || !event.target.matches('.shelf-spine')) return
    const at = standing.findIndex((item) => item.id === open?.id)
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: standing.length - 1 }[
      event.key
    ]
    const next = to === undefined ? undefined : standing[to]
    if (to === undefined) return
    event.preventDefault()
    if (!next) return
    setWanted(next.id)
    list.current?.querySelector<HTMLElement>(`[data-id="${next.id}"] .shelf-spine`)?.focus()
  }

  return (
    <ul ref={list} role="list" aria-label={label} className="shelf" onKeyDown={onKeyDown}>
      {items.map((item, i) => {
        const isOpen = item.id === open?.id
        const isSeen = seen.has(item.id)
        return (
          <li
            key={item.id}
            data-id={item.id}
            data-open={isOpen || undefined}
            data-down={!stands(item) || undefined}
            data-seen={isSeen || undefined}
            className="shelf-item"
            style={
              {
                '--spine': item.color,
                '--height': heightOf(item, i),
                '--i': i,
                '--ems': emsOf(item),
              } as CSSProperties
            }
          >
            <button
              type="button"
              className="shelf-spine"
              aria-expanded={isOpen}
              tabIndex={isOpen ? 0 : -1}
              disabled={!stands(item)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && !scrolls() && setWanted(item.id)}
              onFocus={() => setWanted(item.id)}
              onClick={() => setWanted(item.id)}
            >
              <span className="shelf-lettering font-display">
                {item.title}
                {item.originalTitle && (
                  <span lang={item.language} className="shelf-original">
                    {item.originalTitle}
                  </span>
                )}
              </span>
              {isSeen && <span className="sr-only">, seen</span>}
            </button>
            {isOpen && (
              <div className="shelf-cover">
                <div className="shelf-poster">
                  <p aria-hidden className="font-display p-5 text-2xl leading-tight">
                    {item.title}
                  </p>
                  <img
                    src={item.posterUrl}
                    alt=""
                    onError={(e) => {
                      e.currentTarget.hidden = true
                    }}
                  />
                </div>
                <button
                  type="button"
                  aria-pressed={isSeen}
                  onClick={() => onToggleSeen(item.id)}
                  className={cn(
                    'inline-flex h-12 shrink-0 items-center justify-center gap-2 font-bold whitespace-nowrap focus-visible:-outline-offset-4',
                    isSeen
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-secondary-foreground hover:bg-accent',
                  )}
                >
                  {isSeen && <Check aria-hidden className="size-4" strokeWidth={3} />}
                  <span>
                    Seen it{!isSeen && <span aria-hidden>?</span>}
                    <span className="sr-only">, {item.title}</span>
                  </span>
                </button>
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
