const UNREACHABLE = /failed to fetch|load failed|networkerror|network request failed/i

/**
 * What went wrong, in words to show. The database's errors are plain objects,
 * not `Error`s, and a lost connection is worded differently by every browser.
 */
export function problem(error: unknown): string {
  const message =
    typeof error === 'string'
      ? error
      : typeof error === 'object' && error !== null && 'message' in error
        ? String(error.message)
        : ''
  if (UNREACHABLE.test(message)) return 'No connection. Check it and try again.'
  return message || 'Something went wrong. Try again.'
}
