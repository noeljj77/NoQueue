/**
 * The second click of a double-click belongs to what the first one hit. When the
 * first moves a list up or opens a dialog, the second would land on something
 * nobody chose, so it is dropped. Repeated clicks on one control all count.
 */
const SOON = 500
const CONTROL = 'button, a, input, select, textarea, [role=button], [role=menuitem], [role=radio]'
/** Anything else done in between, typing by voice or suggestion included, and it isn't a double-click. */
const BREAKS = ['keydown', 'input', 'popstate'] as const
const CLICK = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click'] as const

export function ignoreStrayClicks(target: Window = window) {
  let last: { at: number; x: number; y: number; control: Element } | null = null
  let stray = false

  const judge = (event: PointerEvent) => {
    const control = event.target instanceof Element ? event.target.closest(CONTROL) : null
    // Fingers land less exactly than a mouse.
    const near = event.pointerType === 'mouse' ? 8 : 24
    const repeated =
      !!last &&
      event.timeStamp - last.at < SOON &&
      Math.hypot(event.clientX - last.x, event.clientY - last.y) < near
    stray = repeated && control !== last?.control
    const { timeStamp: at, clientX: x, clientY: y } = event
    if (stray && last) last = { ...last, at }
    else last = control && { at, x, y, control }
  }

  const drop = (event: Event) => {
    if (event.type === 'pointerdown') judge(event as PointerEvent)
    // A click without a pointer comes from the keyboard or from a script.
    if (!stray || (event.type === 'click' && (event as MouseEvent).detail === 0)) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }

  const forget = () => {
    last = null
  }

  for (const type of CLICK) target.addEventListener(type, drop, { capture: true })
  for (const type of BREAKS) target.addEventListener(type, forget, true)
  return () => {
    for (const type of BREAKS) target.removeEventListener(type, forget, true)
    for (const type of CLICK) target.removeEventListener(type, drop, { capture: true })
  }
}
