import { useSyncExternalStore } from 'react'

let open = 0
const watchers = new Set<() => void>()
const change = (by: number) => {
  open += by
  for (const tell of watchers) tell()
}

/** Counts a sheet as open until the returned function is called. */
export function sheetOpened() {
  change(1)
  return () => change(-1)
}

const watch = (tell: () => void) => {
  watchers.add(tell)
  return () => watchers.delete(tell)
}

/** Whether a sheet covers the bottom of a phone's screen. */
export const useSheetOpen = () => useSyncExternalStore(watch, () => open > 0)
