import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

export interface Lifted {
  entry: string
  left: number
  top: number
  width: number
  height: number
}

interface DragHandlers {
  onLift: () => void
  /** The pointer is over this place: a shelf, and a position on it. */
  onOver: (entry: string, shelf: number, index: number) => void
  onDrop: () => void
}

const HOLD_MS = 280
const EDGE = 48

/**
 * Dragging spines between shelves. A mouse drags at once; a finger holds first,
 * so a swipe still scrolls. Rows carry data-row, spines data-entry.
 */
export function useDragSpine(handlers: DragHandlers) {
  const [lifted, setLifted] = useState<Lifted | null>(null)
  const container = useRef<HTMLDivElement>(null)
  const latest = useRef(handlers)
  const dragging = useRef(false)
  /** A drag ends in a click on whatever was pressed; that one isn't a choice. */
  const justDropped = useRef(false)
  const cancel = useRef<(() => void) | null>(null)

  useEffect(() => {
    latest.current = handlers
  })

  // Once a finger has lifted a spine, moving it must not scroll the page.
  useEffect(() => {
    const el = container.current
    if (!el) return
    const stop = (event: TouchEvent) => {
      if (dragging.current) event.preventDefault()
    }
    const noMenu = (event: Event) => {
      if (dragging.current) event.preventDefault()
    }
    el.addEventListener('touchmove', stop, { passive: false })
    el.addEventListener('contextmenu', noMenu)
    return () => {
      el.removeEventListener('touchmove', stop)
      el.removeEventListener('contextmenu', noMenu)
      cancel.current?.()
    }
  }, [])

  function onPointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (event.button !== 0 || cancel.current) return
    const item = (event.target as HTMLElement).closest<HTMLElement>('[data-entry]')
    const entry = item?.dataset.entry
    if (!item || !entry) return
    const box = item.getBoundingClientRect()
    const start = { x: event.clientX, y: event.clientY }
    const point = { ...start }
    const touch = event.pointerType !== 'mouse'
    const pointerId = event.pointerId
    let frame = 0

    const lift = () => {
      dragging.current = true
      latest.current.onLift()
      navigator.vibrate?.(8)
      place()
      frame = requestAnimationFrame(tick)
    }
    const place = () => {
      setLifted({
        entry,
        left: point.x - (start.x - box.left),
        top: point.y - (start.y - box.top),
        width: box.width,
        height: box.height,
      })
      const row = document
        .elementsFromPoint(point.x, point.y)
        .map((el) => el.closest<HTMLElement>('[data-row]'))
        .find(Boolean)
      if (!row) return
      const others = [...row.querySelectorAll<HTMLElement>('[data-entry]')].filter(
        (el) => el.dataset.entry !== entry,
      )
      // Before the first spine whose middle is right of the pointer.
      const index = others.findIndex((el) => {
        const r = el.getBoundingClientRect()
        return point.x < r.left + r.width / 2
      })
      latest.current.onOver(entry, Number(row.dataset.row), index === -1 ? others.length : index)
    }
    // Near an edge, the row or the page moves along.
    const tick = () => {
      const row = document
        .elementsFromPoint(point.x, point.y)
        .map((el) => el.closest<HTMLElement>('[data-row]'))
        .find(Boolean)
      if (row) {
        const r = row.getBoundingClientRect()
        if (point.x < r.left + EDGE) row.scrollLeft -= 9
        else if (point.x > r.right - EDGE) row.scrollLeft += 9
      }
      if (point.y < EDGE + 40) window.scrollBy(0, -9)
      else if (point.y > window.innerHeight - EDGE - 60) window.scrollBy(0, 9)
      frame = requestAnimationFrame(tick)
    }

    const hold = touch ? window.setTimeout(lift, HOLD_MS) : 0
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return
      point.x = e.clientX
      point.y = e.clientY
      if (dragging.current) return place()
      const far = Math.hypot(point.x - start.x, point.y - start.y) > 6
      if (far && touch) end()
      else if (far) lift()
    }
    const end = () => {
      window.clearTimeout(hold)
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', end)
      cancel.current = null
      if (dragging.current) {
        dragging.current = false
        setLifted(null)
        latest.current.onDrop()
      }
    }
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return
      if (dragging.current) {
        justDropped.current = true
        window.setTimeout(() => {
          justDropped.current = false
        }, 60)
      }
      end()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', end)
    cancel.current = end
  }

  return { container, lifted, onPointerDown, wasDrag: () => justDropped.current }
}
