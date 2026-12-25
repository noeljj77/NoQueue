/**
 * Keeps a keyboard user's place. Focus falls back to the top of the page when
 * the focused control is removed or briefly disabled; here it returns to the
 * control, or to the closest one left.
 */
const CONTROLS =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
const LAYER = '[role=dialog], [role=alertdialog], [role=menu], [role=listbox]'

const controlsIn = (root: Element) =>
  [...root.querySelectorAll<HTMLElement>(CONTROLS)].filter(
    // A group of options is one stop, at the option it would open on.
    (el) => el.tabIndex >= 0 && el.getClientRects().length > 0,
  )

/** Where something was, remembered well enough to find what's nearest once it has gone. */
export interface Place {
  el: HTMLElement
  /** The page or layer it was in; when that has gone too, there is nothing to return to. */
  area: Element | null
  around: Element[]
  /** Everything in its area, in order. */
  order: HTMLElement[]
  row: { el: Element; next: Element | null; previous: Element | null; at: number } | null
}

export function placeOf(focused: HTMLElement): Place {
  // A menu goes once something in it is chosen: its button is the place to return to.
  const opener = focused.closest('[role=menu]')?.getAttribute('aria-labelledby')
  const el = (opener && document.getElementById(opener)) || focused
  const area = el.closest(`${LAYER}, #main`)
  const around: Element[] = []
  for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
    around.push(up)
    if (up === area) break
  }
  const row = el.closest('li, tr')
  return {
    el,
    area,
    around,
    order: controlsIn(area ?? document.body),
    row: row && {
      el: row,
      next: row.nextElementSibling,
      previous: row.previousElementSibling,
      at: controlsIn(row).indexOf(el),
    },
  }
}

/** The closest control to a place whose own control has gone. */
function nearest({ el, area, around, order, row }: Place): HTMLElement | undefined {
  if (area && !area.isConnected) return undefined
  // A row left the list: the same button in the row that took its place.
  if (row && !row.el.isConnected) {
    const neighbour = [row.next, row.previous].find((r) => r?.isConnected)
    const controls = neighbour ? controlsIn(neighbour) : []
    const same = controls[Math.min(Math.max(row.at, 0), controls.length - 1)]
    if (same) return same
  }
  const at = order.indexOf(el)
  for (const box of around) {
    if (!box.isConnected) continue
    const left = controlsIn(box)
    // What replaced it, or else the next one along, or the one before.
    const found =
      left.find((c) => !order.includes(c)) ?? left.find((c) => order.indexOf(c) > at) ?? left.at(-1)
    if (found) return found
  }
  return undefined
}

export function returnTo(place: Place) {
  const target = place.el.isConnected ? place.el : nearest(place)
  if (target && !target.closest('[aria-hidden=true], [inert]')) target.focus()
}

/** How long a disabled button may be saving before it counts as having no more to do. */
const STILL_SAVING = 1500

export function keepFocus() {
  let keyboard = false
  let place: Place | null = null
  let waiting = false
  let frame = 0
  let timer = 0

  const check = () => {
    frame = 0
    if (!place) return
    const { el, area } = place
    if (el.isConnected) {
      // A button that disables itself while it saves gets its focus back afterwards.
      if (el.matches(':disabled')) {
        waiting = true
        clearTimeout(timer)
        timer = window.setTimeout(() => {
          // Disabled for good, like "Move up" on a title that reached the top.
          if (place?.el !== el || !el.matches(':disabled')) return
          if (document.activeElement === document.body) nearest(place)?.focus()
        }, STILL_SAVING)
      } else if (waiting) {
        waiting = false
        if (document.activeElement === document.body) el.focus()
      }
      return
    }
    if (document.activeElement !== document.body) return
    const gone = place
    place = null
    waiting = false
    // A closing dialog or menu returns focus itself.
    if (area?.matches(LAYER) && area.getAttribute('data-state') === 'closed') return
    returnTo(gone)
  }

  document.addEventListener(
    'keydown',
    () => {
      keyboard = true
      // Focus that came from a click counts too, once the keyboard is used on it.
      const { activeElement } = document
      if (!place && activeElement instanceof HTMLElement && activeElement !== document.body)
        place = placeOf(activeElement)
    },
    true,
  )
  document.addEventListener(
    'pointerdown',
    () => {
      keyboard = false
      place = null
    },
    true,
  )
  document.addEventListener('focusin', ({ target }) => {
    waiting = false
    place = keyboard && target instanceof HTMLElement ? placeOf(target) : null
    // Tab going round from a dialog's last control to its first moves focus without scrolling,
    // and Firefox leaves a control that is partly behind a bar where it is.
    if (place?.area && place.el.tabIndex >= 0) place.el.scrollIntoView({ block: 'nearest' })
  })
  new MutationObserver(() => {
    if (place && !frame) frame = requestAnimationFrame(check)
  }).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['disabled'],
  })
}
