/**
 * Where someone was heading when asked to sign in, so a link to a profile still
 * leads there afterwards. Kept for this tab only, which Google returns to.
 */
const KEY = 'noqueue-return'

/** Pages of this app only: never an address from elsewhere. */
export const isAppPath = (path: string) => /^\/(?![/\\])[^\s]*$/.test(path) && path.length < 300

export function rememberReturn(path: string) {
  try {
    if (isAppPath(path) && path !== '/app') sessionStorage.setItem(KEY, path)
  } catch {
    // No storage: they land on Home.
  }
}

/** The place to go now. Reading it twice is safe; `forgetReturn` clears it on arrival. */
export function returnPath(): string {
  try {
    const path = sessionStorage.getItem(KEY)
    return path && isAppPath(path) ? path : '/app'
  } catch {
    return '/app'
  }
}

export function forgetReturn() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Nothing was kept.
  }
}
