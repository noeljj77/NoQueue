import { describe, expect, it } from 'vitest'
import type { CatalogAdapter } from './adapter.ts'
import type { CatalogItem, Recommendation } from './contract.ts'
import type { Adapters } from './search.ts'
import { blend, fitsKindAndLanguage, runSuggest } from './suggest.ts'

const item = (key: string, over: Partial<CatalogItem> = {}): CatalogItem => ({
  key,
  provider: 'tmdb',
  providerId: key.split('-').at(-1) ?? '1',
  providerMediaType: key.includes('-tv-') ? 'tv' : 'movie',
  kind: key.includes('-tv-') ? 'series' : 'movie',
  category: 'general',
  title: key,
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
  ...over,
})

const rec = (key: string): Recommendation => ({
  item: {
    key,
    provider: 'tmdb',
    providerId: '1',
    providerMediaType: 'movie',
    kind: 'movie',
    title: key,
    releaseYear: null,
    posterUrl: null,
    relation: null,
  },
  because: [],
})

describe('blend', () => {
  it('takes turns, leader first, without repeats or excluded titles', () => {
    const out = blend(
      [rec('a'), rec('b'), rec('c')],
      [rec('x'), rec('a'), rec('y')],
      new Set(['c']),
    )
    expect(out.map((r) => r.item.key)).toEqual(['a', 'x', 'b', 'y'])
  })

  it('stops at the limit', () => {
    expect(blend([rec('a'), rec('b')], [rec('x')], new Set(), 2)).toHaveLength(2)
  })
})

describe('fitsKindAndLanguage', () => {
  it('tells anime from other series, and checks the language', () => {
    const anime = item('tmdb-tv-1', { category: 'anime', originalLanguage: 'ja' })
    expect(fitsKindAndLanguage(anime, { kind: 'anime' })).toBe(true)
    expect(fitsKindAndLanguage(anime, { kind: 'series' })).toBe(false)
    expect(fitsKindAndLanguage(item('tmdb-movie-2'), { kind: 'all', language: 'ko' })).toBe(false)
  })
})

describe('runSuggest', () => {
  function adapters(browse: CatalogItem[], recs: Record<string, CatalogItem[]>): Adapters {
    const tmdb = {
      provider: 'tmdb',
      search: () => Promise.reject(new Error('unused')),
      browse: () => Promise.resolve({ items: browse, hasMore: false, upstream: [] }),
      recommendations: (type: string, id: string) =>
        Promise.resolve(recs[`tmdb-${type}-${id}`] ?? []),
    } as unknown as CatalogAdapter
    return { tmdb, tenrai: null }
  }

  it('leads with what fits the name while the collection is nearly empty', async () => {
    const out = await runSuggest(
      {
        kind: 'movie',
        seeds: [{ key: 'tmdb-movie-1', title: 'One' }],
        exclude: ['tmdb-movie-1'],
      },
      adapters([item('tmdb-movie-1'), item('tmdb-movie-10')], {
        'tmdb-movie-1': [item('tmdb-movie-20'), item('tmdb-tv-21')],
      }),
    )
    // The series recommended isn't a film, so it's left out; what's already in is too.
    expect(out.suggestions.map((s) => s.item.key)).toEqual(['tmdb-movie-10', 'tmdb-movie-20'])
    expect(out.suggestions[1]?.because).toEqual(['One'])
  })

  it('leads with what’s like its titles once there are a few', async () => {
    const seeds = ['1', '2', '3'].map((id) => ({ key: `tmdb-movie-${id}`, title: id }))
    const out = await runSuggest(
      { kind: 'all', seeds, exclude: seeds.map((s) => s.key) },
      adapters([item('tmdb-movie-10')], { 'tmdb-movie-1': [item('tmdb-movie-20')] }),
    )
    // No kind, language or story named: nothing "fits", only what's alike.
    expect(out.suggestions.map((s) => s.item.key)).toEqual(['tmdb-movie-20'])
  })

  it('still answers when TMDB fails', async () => {
    const tmdb = {
      provider: 'tmdb',
      browse: () => Promise.reject(new Error('down')),
      recommendations: () => Promise.reject(new Error('down')),
    } as unknown as CatalogAdapter
    const out = await runSuggest(
      { kind: 'anime', seeds: [{ key: 'tmdb-tv-1', title: 'x' }], exclude: [] },
      { tmdb, tenrai: null },
    )
    expect(out.suggestions).toEqual([])
  })
})
