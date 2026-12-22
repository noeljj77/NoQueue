import type { QueryClient } from '@tanstack/react-query'

/** Everything on screen that's drawn from library entries and what's been watched. */
const KEYS = [
  ['library'],
  ['media-item'],
  ['watch'],
  ['social'],
  ['showcase'],
  ['collections'],
] as const

/**
 * Call after any change to an entry or its episodes. A first load already on its way
 * may predate the change, and invalidating doesn't restart one, so stop it first.
 */
export async function refreshEntries(queryClient: QueryClient) {
  await Promise.all(KEYS.map((queryKey) => queryClient.cancelQueries({ queryKey })))
  await Promise.all(KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
}
