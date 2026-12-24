import { useEffect } from 'react'

/** Shorter than the window by more than this, and the keyboard is up. */
const KEYBOARD = 120

/**
 * iPhones can leave the visible area out of step with the page after the
 * keyboard closes (WebKit bug 297779). Everything pinned to the window is then
 * drawn too high while the page scrolls: the tab bar floats mid-screen. This
 * measures the gap, and `--pin-top` and `--pin-bottom` move pinned things back
 * down by it. Both stay 0 wherever the browser gets it right.
 */
export function useVisibleEdges() {
  useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    const root = document.documentElement
    let typing = false
    const set = (name: string, gap: number) => {
      const value = gap > 1 ? `${Math.round(gap)}px` : ''
      if (root.style.getPropertyValue(name) !== value) root.style.setProperty(name, value)
    }
    const update = () => {
      const zoomed = view.scale > 1.01
      const keyboard = !zoomed && view.height < window.innerHeight - KEYBOARD
      const closed = typing && !keyboard
      typing = keyboard
      const follow = !zoomed && !keyboard
      set('--pin-top', follow ? view.offsetTop : 0)
      set('--pin-bottom', follow ? view.offsetTop + view.height - window.innerHeight : 0)
      // Scrolling to where the page already is can bring the two back in step.
      if (closed && view.offsetTop > 1) window.scrollTo(window.scrollX, window.scrollY)
    }
    update()
    view.addEventListener('resize', update)
    view.addEventListener('scroll', update)
    window.addEventListener('scroll', update, { passive: true })
    return () => {
      view.removeEventListener('resize', update)
      view.removeEventListener('scroll', update)
      window.removeEventListener('scroll', update)
      set('--pin-top', 0)
      set('--pin-bottom', 0)
    }
  }, [])
}
