/**
 * Tells whoever runs the site that something broke: the message, the page and
 * the version, nothing that was typed. Signed-in people only; the database
 * keeps at most twenty a day from each.
 */
import { problem } from '@/lib/problem'
import { supabase } from '@/lib/supabase'

const sent = new Set<string>()

/** Ids and usernames don't belong in a report. */
export const pageName = (path: string) =>
  path.replace(/^\/(profile|s|title|collections)\/[^/]+/, '/$1/…').slice(0, 120)

// Not faults of ours: lost connections, and a benign browser notice.
const IGNORE = /no connection|failed to fetch|load failed|networkerror|aborted|ResizeObserver/i

export function reportError(error: unknown) {
  const message = (error instanceof Error ? `${error.name}: ${error.message}` : problem(error))
    // Addresses can carry search words or ids.
    .replace(/https?:\/\/\S+/g, '(address)')
    .slice(0, 500)
  if (!supabase || import.meta.env.DEV || IGNORE.test(message) || sent.has(message)) return
  sent.add(message)
  void supabase
    .rpc('report_error', {
      message,
      page: pageName(window.location.pathname),
      version: __APP_VERSION__,
    })
    .then(
      () => undefined,
      () => undefined,
    )
}

export function watchForErrors() {
  window.addEventListener('error', (event) => reportError(event.error ?? event.message))
  window.addEventListener('unhandledrejection', (event) => reportError(event.reason))
}
