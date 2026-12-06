import { describe, expect, it } from 'vitest'
import {
  aired,
  availableEpisodes,
  episodesSoFar,
  inBatches,
  SoFarError,
  type EpisodeSource,
  type LoadEpisodes,
  type SoFarSeason,
} from './soFar'

const TODAY = '2026-11-29'
const tmdb = { provider: 'tmdb', providerMediaType: 'tv', providerId: '1' } as const
const anime = { provider: 'tenrai', providerMediaType: 'anime', providerId: '1' } as const

const season = (
  number: number,
  episodeCount: number | null,
  airDate: string | null = '2020-01-01',
) => ({ number, name: `Season ${number}`, episodeCount, airDate }) satisfies SoFarSeason

type Ep = [number, string | null]
/** Pages of two, like a paged provider. */
const lists =
  (bySeason: Record<number, Ep[]>): LoadEpisodes =>
  (_ref, number, page) => {
    const all = bySeason[number] ?? []
    return Promise.resolve({
      season: number,
      page,
      hasMore: page * 2 < all.length,
      episodes: all.slice((page - 1) * 2, page * 2).map(([n, airDate]) => ({
        number: n,
        airDate,
        title: null,
        originalTitle: null,
        runtimeMinutes: null,
        overview: null,
        filler: false,
        recap: false,
      })),
    })
  }
const run = (from: number, to: number, date: string | null = '2020-01-01'): Ep[] =>
  Array.from({ length: to - from + 1 }, (_, i) => [from + i, date])

const show: EpisodeSource = {
  ref: tmdb,
  seasons: [season(0, 2), season(1, 3), season(2, 2)],
  total: 5,
}
const load = lists({ 0: run(1, 2), 1: run(1, 3), 2: run(1, 2) })
const text = async (
  source: EpisodeSource,
  answer: Parameters<typeof episodesSoFar>[1],
  l: LoadEpisodes = load,
) =>
  (await episodesSoFar(source, answer, l, TODAY)).map((e) => `${e.season}:${e.episode}`).join(' ')

describe('availableEpisodes', () => {
  const numbers = async (source: EpisodeSource, n: number, l: LoadEpisodes = load) =>
    (await availableEpisodes(source, n, l, TODAY))?.map((e) => e.number)

  it('lists the chosen season only, across pages', async () => {
    expect(await numbers(show, 1)).toEqual([1, 2, 3])
    expect(await numbers(show, 2)).toEqual([1, 2])
  })

  it('leaves out what has not aired', async () => {
    const l = lists({ 2: [...run(1, 1), ...run(2, 2, '2026-12-06')] })
    expect(await numbers(show, 2, l)).toEqual([1])
  })

  it('counts for a hand-added title, and lists nothing it would have to guess', async () => {
    expect(await numbers({ ref: null, seasons: [], total: 3 }, 1)).toEqual([1, 2, 3])
    expect(await numbers({ ref: null, seasons: [], total: null }, 1)).toBeUndefined()
    expect(await numbers(show, 9)).toBeUndefined()
    expect(await numbers(show, 1, lists({}))).toBeUndefined()
  })
})

describe('episodesSoFar', () => {
  it('means every regular episode, across pages and seasons, without specials', async () => {
    expect(await text(show, { type: 'all' })).toBe('1:1 1:2 1:3 2:1 2:2')
  })

  it('includes earlier seasons and stops at the chosen episode', async () => {
    expect(await text(show, { type: 'upTo', season: 2, episode: 1 })).toBe('1:1 1:2 1:3 2:1')
    expect(await text(show, { type: 'upTo', season: 1, episode: 2 })).toBe('1:1 1:2')
    expect(await text(show, { type: 'none' })).toBe('')
  })

  it('never marks what has not aired', async () => {
    const airing: EpisodeSource = {
      ...show,
      seasons: [season(1, 4), season(2, 8, '2027-02-01'), season(3, 0, null)],
    }
    const l = lists({
      1: [
        [1, '2026-11-01'],
        [2, '2026-11-29'],
        [3, '2026-12-06'],
        [4, null],
      ],
    })
    expect(await text(airing, { type: 'all' }, l)).toBe('1:1 1:2')
    await expect(text(airing, { type: 'upTo', season: 1, episode: 3 }, l)).rejects.toThrow(
      'That season has 2 episodes so far.',
    )
    expect(aired([{ number: 1, airDate: null }], TODAY)).toHaveLength(1)
  })

  it('keeps the catalogue’s own numbering', async () => {
    const long: EpisodeSource = { ref: tmdb, seasons: [season(1, 2), season(2, 2)], total: 4 }
    const l = lists({ 1: run(1, 2), 2: run(62, 63) })
    expect(await text(long, { type: 'all' }, l)).toBe('1:1 1:2 2:62 2:63')
    await expect(text(long, { type: 'upTo', season: 2, episode: 1 }, l)).rejects.toThrow(
      'it runs 62–63',
    )
  })

  it('counts from 1 for anime without a list, but not for TMDB', async () => {
    const empty = lists({})
    expect(
      await text({ ref: anime, seasons: [season(1, 3)], total: 3 }, { type: 'all' }, empty),
    ).toBe('1:1 1:2 1:3')
    await expect(
      text({ ref: tmdb, seasons: [season(1, 3)], total: 3 }, { type: 'all' }, empty),
    ).rejects.toThrow(SoFarError)
  })

  it('works for titles added by hand, with or without a total', async () => {
    const byHand = (total: number | null): EpisodeSource => ({ ref: null, seasons: [], total })
    const no: LoadEpisodes = () => Promise.reject(new Error('must not be asked'))
    expect(await text(byHand(3), { type: 'all' }, no)).toBe('1:1 1:2 1:3')
    expect(await text(byHand(null), { type: 'upTo', season: 1, episode: 2 }, no)).toBe('1:1 1:2')
    await expect(text(byHand(null), { type: 'all' }, no)).rejects.toThrow(SoFarError)
    await expect(text(byHand(3), { type: 'upTo', season: 1, episode: 9 }, no)).rejects.toThrow(
      'That season has 3 episodes so far.',
    )
  })

  it('refuses to mark part of a show as all of it', async () => {
    await expect(text(show, { type: 'all' }, lists({ 1: run(1, 3) }))).rejects.toThrow(SoFarError)
  })

  it('passes provider failures on instead of marking part of a show', async () => {
    const failing: LoadEpisodes = (ref, n, page) =>
      n === 2 ? Promise.reject(new Error('provider down')) : load(ref, n, page)
    await expect(text(show, { type: 'all' }, failing)).rejects.toThrow('provider down')
  })

  it('fetches a long show’s seasons together, a few at a time, and keeps their order', async () => {
    const long: EpisodeSource = {
      ref: tmdb,
      seasons: Array.from({ length: 25 }, (_, i) => season(i + 1, 2)),
      total: 50,
    }
    let open = 0
    let most = 0
    const slow: LoadEpisodes = async (ref, n, page) => {
      most = Math.max(most, ++open)
      // Later seasons answer first, so order can only come from the code.
      await new Promise((r) => setTimeout(r, 30 - n))
      open--
      return lists({ [n]: run(1, 2) })(ref, n, page)
    }
    const marked = await episodesSoFar(long, { type: 'all' }, slow, TODAY)
    expect(marked).toHaveLength(50)
    expect(marked.map((e) => e.season)).toEqual(
      Array.from({ length: 25 }, (_, i) => [i + 1, i + 1]).flat(),
    )
    expect(most).toBeGreaterThan(1)
    expect(most).toBeLessThanOrEqual(8)
  })
})

describe('inBatches', () => {
  it('answers in the order asked, never more than the batch at once', async () => {
    let open = 0
    let most = 0
    const out = await inBatches(
      [5, 1, 4, 2, 3],
      async (n) => {
        most = Math.max(most, ++open)
        await new Promise((r) => setTimeout(r, n))
        open--
        return n * 10
      },
      2,
    )
    expect(out).toEqual([50, 10, 40, 20, 30])
    expect(most).toBe(2)
  })
})
