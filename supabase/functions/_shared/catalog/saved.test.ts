import { describe, expect, it } from 'vitest'
import { savedChanges } from './saved.ts'

const saved = { runtime_minutes: 24, known_season_count: 1, known_episode_count: 12 }

describe('keeping a saved title in step with the catalogue', () => {
  it('follows a show that gained a season', () => {
    expect(savedChanges(saved, { runtimeMinutes: 24, seasonCount: 2, episodeCount: 24 })).toEqual({
      known_season_count: 2,
      known_episode_count: 24,
    })
  })

  it('fills a missing length but never changes one', () => {
    const now = { runtimeMinutes: 50, seasonCount: 1, episodeCount: 12 }
    expect(savedChanges({ ...saved, runtime_minutes: null }, now)).toEqual({ runtime_minutes: 50 })
    expect(savedChanges(saved, now)).toBeNull()
  })

  it('keeps what it has when the catalogue doesn’t know', () => {
    expect(
      savedChanges(saved, { runtimeMinutes: null, seasonCount: null, episodeCount: null }),
    ).toBeNull()
    expect(savedChanges(saved, { runtimeMinutes: 0, seasonCount: 0, episodeCount: 0 })).toBeNull()
  })
})
