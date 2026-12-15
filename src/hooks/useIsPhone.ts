import { useSyncExternalStore } from 'react'

/** Below Tailwind's `sm` breakpoint (640px). */
const PHONE = '(max-width: 639.98px)'

function subscribe(onChange: () => void) {
  const query = window.matchMedia?.(PHONE)
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}

/** True on phone-sized screens, and follows the window as it is resized or turned. */
export function useIsPhone() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(PHONE).matches ?? false,
    () => false,
  )
}
