import type { EpisodeRef } from '@/features/watch/queries'

interface Season {
  number: number
  episodeCount: number | null
}

/**
 * The episode after the current position, crossing into the next season when
 * this one is finished. Null when there isn't one or it can't be known:
 * numbering is never guessed past what the catalogue lists.
 */
export function nextEpisode(
  seasons: Season[],
  position: { season: number | null; episode: number | null },
): EpisodeRef | null {
  const regular = seasons.filter((s) => s.number > 0).sort((a, b) => a.number - b.number)
  const first = regular[0]?.number ?? 1
  if (position.episode == null) return { season: position.season || first, episode: 1 }
  // Specials have no "next" on the main path.
  if (position.season === 0) return null
  const season = position.season ?? first
  // Titles added by hand have no season list; counting on is all there is.
  if (regular.length === 0) return { season, episode: position.episode + 1 }
  const current = regular.find((s) => s.number === season)
  if (!current) return null
  if (current.episodeCount == null || position.episode < current.episodeCount)
    return { season, episode: position.episode + 1 }
  const following = regular.find((s) => s.number > season)
  return following && following.episodeCount !== 0 ? { season: following.number, episode: 1 } : null
}
