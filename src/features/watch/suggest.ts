import type { LibraryStatus } from '@/types/media'

/**
 * A status worth offering after new watches, or null. Only ever offered,
 * never applied: the user's chosen status always wins until they accept.
 */
export function statusSuggestion(
  status: LibraryStatus,
  kind: 'movie' | 'series',
  uniqueWatched: number,
  totalEpisodes: number | null,
): LibraryStatus | null {
  if (kind === 'movie') return status === 'completed' ? null : 'completed'
  if (totalEpisodes && uniqueWatched >= totalEpisodes && status !== 'completed') return 'completed'
  if (status === 'planned' || status === 'on_hold') return 'watching'
  return null
}
