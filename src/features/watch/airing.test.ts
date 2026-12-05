import { describe, expect, it } from 'vitest'
import { airingLine, airsOn, upcoming } from './airing'

const next = { season: 2, episode: 5, airDate: '2026-12-11' }

describe('when the next episode comes out', () => {
  it('counts an episode out today as still to come, and one out yesterday as out', () => {
    expect(upcoming({ nextEpisode: next }, '2026-12-11')).toEqual(next)
    expect(upcoming({ nextEpisode: next }, '2026-12-12')).toBeNull()
    expect(upcoming({ nextEpisode: null }, '2026-12-01')).toBeNull()
    expect(upcoming({}, '2026-12-01')).toBeNull()
  })

  it('says today and tomorrow, then the day, then the year when it changes', () => {
    expect(airsOn('2026-12-11', '2026-12-11')).toBe('today')
    expect(airsOn('2026-12-12', '2026-12-11')).toBe('tomorrow')
    expect(airsOn('2026-12-18', '2026-12-11')).toBe('Fri 18 Dec')
    expect(airsOn('2027-01-08', '2026-12-11')).toBe('Fri 8 Jan 2027')
    expect(airingLine(next, '2026-12-05')).toBe('S2 E5 out Fri 11 Dec')
  })
})
