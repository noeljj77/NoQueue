import type { CatalogDetails } from './contract.ts'

/** What a saved title keeps that the catalogue may learn, or change, later. */
export interface SavedFacts {
  runtime_minutes: number | null
  known_season_count: number | null
  known_episode_count: number | null
}

/**
 * What to change on a saved title, or null for nothing. A length only fills a blank.
 * Season and episode counts follow the catalogue, but are never emptied by it.
 */
export function savedChanges(
  saved: SavedFacts,
  now: Pick<CatalogDetails, 'runtimeMinutes' | 'seasonCount' | 'episodeCount'>,
): Partial<SavedFacts> | null {
  const changes: Partial<SavedFacts> = {}
  if (saved.runtime_minutes == null && now.runtimeMinutes && now.runtimeMinutes > 0)
    changes.runtime_minutes = now.runtimeMinutes
  if (now.seasonCount && now.seasonCount > 0 && now.seasonCount !== saved.known_season_count)
    changes.known_season_count = now.seasonCount
  if (now.episodeCount && now.episodeCount > 0 && now.episodeCount !== saved.known_episode_count)
    changes.known_episode_count = now.episodeCount
  return Object.keys(changes).length > 0 ? changes : null
}
