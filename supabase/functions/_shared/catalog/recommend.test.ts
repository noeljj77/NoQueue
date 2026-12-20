import { describe, expect, it, vi } from 'vitest'
import type { CatalogAdapter } from './adapter.ts'
import { catalogKey, type CatalogItem } from './contract.ts'
import { ProviderError } from './http.ts'
import {
  chooseSeeds,
  KEPT,
  rankRecommendations,
  runRecommended,
  SEEDS,
  type Liked,
} from './recommend.ts'

function liked(id: string, extra: Partial<Liked> = {}): Liked {
  return {
    key: `tmdb-movie-${id}`,
    title: `Liked ${id}`,
    status: 'completed',
    rating: null,
    favorite: false,
    updatedAt: '2026-12-01T00:00:00Z',
    ...extra,
  }
}

function film(id: string): CatalogItem {
  return {
    key: catalogKey('tmdb', 'movie', id),
    provider: 'tmdb',
    providerId: id,
    providerMediaType: 'movie',
    kind: 'movie',
    category: 'general',
    title: `Film ${id}`,
    originalTitle: null,
    alternativeTitles: [],
    overview: null,
    releaseDate: null,
    releaseYear: 2020,
    originalLanguage: 'en',
    originCountries: [],
    genres: [],
    genreIds: [],
    posterUrl: null,
    backdropUrl: null,
    score: null,
    episodeCount: null,
    externalUrl: null,
    possibleDuplicateOf: [],
  }
}

describe('choosing what to ask about', () => {
  it('takes finished or favourite TMDB titles, favourites and the best rated first', () => {
    const seeds = chooseSeeds([
      liked('1', { rating: 7 }),
      liked('2', { status: 'planned' }),
      liked('3', { status: 'planned', favorite: true }),
      liked('4', { rating: 3 }),
      liked('5', { rating: 10 }),
      liked('6', { key: 'tenrai-anime-6' }),
      liked('7', { updatedAt: '2026-12-05T00:00:00Z' }),
      liked('8'),
    ])
    expect(seeds.map((s) => s.title)).toEqual([
      'Liked 3',
      'Liked 5',
      'Liked 1',
      'Liked 7',
      'Liked 8',
    ])
  })

  it('asks about twenty at most', () => {
    const many = Array.from({ length: 50 }, (_, i) => liked(String(i)))
    expect(chooseSeeds(many)).toHaveLength(SEEDS)
  })

  it('keeps the best liked and mixes the rest when asked again', () => {
    const many = Array.from({ length: 50 }, (_, i) => liked(String(i), { rating: 10 - i / 10 }))
    let n = 0.37
    const seeds = chooseSeeds(many, () => (n = (n * 7.13) % 1))
    expect(seeds).toHaveLength(SEEDS)
    expect(seeds.slice(0, KEPT)).toEqual(chooseSeeds(many).slice(0, KEPT))
    expect(seeds.map((s) => s.key)).not.toEqual(chooseSeeds(many).map((s) => s.key))
    expect(new Set(seeds.map((s) => s.key)).size).toBe(SEEDS)
  })
})

describe('ranking', () => {
  it('puts what several liked titles agree on first, minus what’s owned, and says why', () => {
    const ranked = rankRecommendations(
      [
        { seed: liked('1'), items: [film('10'), film('20'), film('30')] },
        { seed: liked('2'), items: [film('30'), film('40')] },
        { seed: liked('3', { rating: 10 }), items: [film('30'), film('10')] },
      ],
      new Set(['tmdb-movie-40']),
    )
    expect(ranked.map((r) => r.item.title)).toEqual(['Film 30', 'Film 10', 'Film 20'])
    expect(ranked[0]?.because).toEqual(['Liked 3', 'Liked 2', 'Liked 1'])
    expect(ranked[0]?.item).toMatchObject({ provider: 'tmdb', providerId: '30' })
  })

  it('counts a title once per liked title', () => {
    const [only] = rankRecommendations(
      [{ seed: liked('1'), items: [film('9'), film('9')] }],
      new Set(),
    )
    expect(only?.because).toEqual(['Liked 1'])
  })
})

describe('runRecommended', () => {
  const adapter = (recommendations: CatalogAdapter['recommendations']) =>
    ({ provider: 'tmdb', recommendations }) as CatalogAdapter

  it('asks TMDB once per seed, a few at a time, and nothing for an empty library', async () => {
    const ask = vi.fn((_type: 'movie' | 'tv', id: string) => Promise.resolve([film(`${id}0`)]))
    const library = [
      liked('1'),
      liked('2', { key: 'tmdb-tv-2' }),
      liked('3', { status: 'planned' }),
    ]
    const result = await runRecommended(library, adapter(ask))
    expect(ask.mock.calls).toEqual([
      ['movie', '1'],
      ['tv', '2'],
    ])
    expect(result.basedOn).toBe(2)
    expect(result.recommendations.map((r) => r.item.key)).toEqual([
      'tmdb-movie-10',
      'tmdb-movie-20',
    ])

    ask.mockClear()
    expect(await runRecommended([], adapter(ask))).toEqual({ recommendations: [], basedOn: 0 })
    expect(ask).not.toHaveBeenCalled()
  })

  it('gets by when one title fails, and reports TMDB being down when all do', async () => {
    const down = new ProviderError('tmdb', 'unavailable', 'TMDB is down')
    const some = vi.fn((_t: 'movie' | 'tv', id: string) =>
      id === '1' ? Promise.reject(down) : Promise.resolve([film('5')]),
    )
    expect(
      (await runRecommended([liked('1'), liked('2')], adapter(some))).recommendations,
    ).toHaveLength(1)
    const none = vi.fn(() => Promise.reject(down))
    await expect(runRecommended([liked('1')], adapter(none))).rejects.toBe(down)
  })
})
