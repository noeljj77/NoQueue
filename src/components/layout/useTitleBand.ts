import { createContext, useContext, useLayoutEffect, useState } from 'react'
import { hueFromString } from '@/lib/format'

export interface Band {
  hue: number
  /** Where the band ends, in px from the top of the app shell. */
  bottom: number
}

export const SetBand = createContext<(band: Band | null) => void>(() => {})

/** Space the band runs on below the element it frames. */
const BELOW = 32

/**
 * Lays a band in the colour of `seed` (a title) behind the top of the page,
 * down to just past the element the returned ref is put on. No seed, no band.
 */
export function useTitleBand<T extends HTMLElement>(seed: string | null | undefined) {
  const setBand = useContext(SetBand)
  const [element, setElement] = useState<T | null>(null)

  useLayoutEffect(() => {
    if (!element || !seed) return
    const hue = hueFromString(seed)
    const shell = element.closest<HTMLElement>('[data-shell]')
    const measure = () => {
      // Offsets, not the bounding box: the page may still be easing into place.
      let top = 0
      let node: HTMLElement | null = element
      while (node && node !== shell) {
        top += node.offsetTop
        node = node.offsetParent as HTMLElement | null
      }
      setBand({ hue, bottom: Math.round(top + element.offsetHeight + BELOW) })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    if (shell) observer.observe(shell)
    return () => {
      observer.disconnect()
      setBand(null)
    }
  }, [element, seed, setBand])

  return setElement
}
