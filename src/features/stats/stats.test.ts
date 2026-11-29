import { describe, expect, it } from 'vitest'
import { nextEpisode } from '@/features/dashboard/nextEpisode'
import { fetchAll } from '@/lib/fetchAll'
import { formatDate, formatDay } from '@/lib/format'
import { foldTail, niceMax, watchTime } from './scale'

describe('nextEpisode', () => {
  const seasons = [
    { number: 0, episodeCount: 4 },
    { number: 1, episodeCount: 10 },
    { number: 2, episodeCount: 8 },
  ]

  it('starts at the first regular episode', () => {
    expect(nextEpisode(seasons, { season: null, episode: null })).toEqual({ season: 1, episode: 1 })
  })

  it('counts on within a season and crosses into the next', () => {
    expect(nextEpisode(seasons, { season: 1, episode: 9 })).toEqual({ season: 1, episode: 10 })
    expect(nextEpisode(seasons, { season: 1, episode: 10 })).toEqual({ season: 2, episode: 1 })
  })

  it('never invents an episode the catalogue does not list', () => {
    expect(nextEpisode(seasons, { season: 2, episode: 8 })).toBeNull()
    expect(nextEpisode(seasons, { season: 5, episode: 1 })).toBeNull()
    expect(nextEpisode(seasons, { season: 0, episode: 2 })).toBeNull()
    expect(
      nextEpisode([...seasons, { number: 3, episodeCount: 0 }], { season: 2, episode: 8 }),
    ).toBeNull()
  })

  it('counts on when the total is unknown or the title was added by hand', () => {
    expect(nextEpisode([{ number: 1, episodeCount: null }], { season: 1, episode: 1100 })).toEqual({
      season: 1,
      episode: 1101,
    })
    expect(nextEpisode([], { season: null, episode: 3 })).toEqual({ season: 1, episode: 4 })
  })
})

describe('chart scale', () => {
  it('rounds the axis up to an even whole number', () => {
    expect([0, 1, 2, 3, 7, 11, 25, 99, 101].map(niceMax)).toEqual([2, 2, 2, 4, 8, 12, 30, 100, 120])
  })

  it('folds the tail into Other without losing anything', () => {
    const rows = ['a', 'b', 'c', 'd'].map((label) => ({ label, count: 2 }))
    expect(foldTail(rows, 2)).toEqual([
      { label: 'a', count: 2 },
      { label: 'b', count: 2 },
      { label: 'Other', count: 4 },
    ])
    expect(foldTail(rows, 3)).toEqual(rows)
  })

  it('shows minutes below an hour', () => {
    expect(watchTime(45)).toEqual({ value: '45', unit: 'minutes' })
    expect(watchTime(60)).toEqual({ value: '1', unit: 'hour' })
    expect(watchTime(60 * 1234)).toEqual({ value: '1,234', unit: 'hours' })
  })
})

describe('fetchAll', () => {
  it('reads past the 1000-row response limit', async () => {
    const all = Array.from({ length: 2300 }, (_, i) => i)
    const rows = await fetchAll((from, to) =>
      Promise.resolve({ data: all.slice(from, to + 1), error: null }),
    )
    expect(rows).toEqual(all)
  })

  it('passes errors on', async () => {
    await expect(
      fetchAll(() => Promise.resolve({ data: null, error: new Error('nope') })),
    ).rejects.toThrow('nope')
  })
})

describe('dates', () => {
  it('formats instants and calendar days', () => {
    expect(formatDay('2026-11-28T12:00:00+00:00')).toBe('28 Nov 2026')
    expect(formatDate('2026-11-28')).toBe('28 Nov 2026')
  })
})
