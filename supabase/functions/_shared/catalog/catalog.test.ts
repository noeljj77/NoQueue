import { describe, expect, it, vi } from 'vitest'
import type { CatalogAdapter } from './adapter.ts'
import { catalogKey, parseCatalogKey, type CatalogItem } from './contract.ts'
import { fetchJson, parseRetryAfter, ProviderError } from './http.ts'
import { applyLocalFilters, mergeResults, normalizeTitle, runCatalogQuery } from './search.ts'
import { mapTenraiAnime, mapTenraiRelated, parseDuration, tenraiKind } from './tenrai.ts'
import {
  createTmdbAdapter,
  episodeLength,
  nextAiring,
  mapTmdbCredits,
  mapTmdbPeople,
  mapTmdbRelated,
  mapTmdbResult,
  pickSize,
  type TmdbMappingContext,
} from './tmdb.ts'

const ctx: TmdbMappingContext = {
  images: {
    secure_base_url: 'https://image.tmdb.org/t/p/',
    poster_sizes: ['w92', 'w342', 'w500', 'original'],
    backdrop_sizes: ['w300', 'w780', 'w1280', 'original'],
  },
  genreNames: new Map([
    [16, 'Animation'],
    [18, 'Drama'],
  ]),
}

function item(overrides: Partial<CatalogItem>): CatalogItem {
  const provider = overrides.provider ?? 'tmdb'
  const type = overrides.providerMediaType ?? (provider === 'tmdb' ? 'tv' : 'anime')
  const id = overrides.providerId ?? '1'
  return {
    key: catalogKey(provider, type, id),
    provider,
    providerId: id,
    providerMediaType: type,
    kind: 'series',
    category: 'general',
    title: 'Title',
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
    ...overrides,
  }
}

const response = (status: number, body: unknown = {}, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers })

describe('parseRetryAfter', () => {
  it('reads seconds and HTTP dates, ignores junk', () => {
    expect(parseRetryAfter('3')).toBe(3)
    expect(parseRetryAfter(new Date(10_000).toUTCString(), 4_000)).toBe(6)
    expect(parseRetryAfter('soon')).toBeNull()
    expect(parseRetryAfter(null)).toBeNull()
  })
})

describe('fetchJson', () => {
  const url = new URL('https://api.example.test/x?q=secret')
  const sleep = vi.fn(() => Promise.resolve())

  it('retries transient failures, then succeeds', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response(503))
      .mockResolvedValueOnce(response(200, { ok: true }))
    await expect(fetchJson('tmdb', url, { fetchImpl, sleep })).resolves.toEqual({ ok: true })
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('waits for Retry-After on 429', async () => {
    const wait = vi.fn(() => Promise.resolve())
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response(429, {}, { 'Retry-After': '2' }))
      .mockResolvedValueOnce(response(200, []))
    await fetchJson('tenrai', url, { fetchImpl, sleep: wait })
    expect(wait).toHaveBeenCalledWith(2000)
  })

  it('gives up rather than wait too long', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue(response(429, {}, { 'Retry-After': '60' }))
    await expect(fetchJson('tenrai', url, { fetchImpl, sleep })).rejects.toMatchObject({
      code: 'rate_limited',
    })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('does not retry client errors and maps 404', async () => {
    const bad = vi.fn<typeof fetch>().mockResolvedValue(response(401))
    await expect(fetchJson('tmdb', url, { fetchImpl: bad, sleep })).rejects.toMatchObject({
      code: 'bad_response',
    })
    expect(bad).toHaveBeenCalledTimes(1)
    const missing = vi.fn<typeof fetch>().mockResolvedValue(response(404))
    await expect(fetchJson('tmdb', url, { fetchImpl: missing, sleep })).rejects.toMatchObject({
      code: 'not_found',
    })
  })

  it('stops after the retry budget', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('offline'))
    await expect(fetchJson('tmdb', url, { fetchImpl, sleep, retries: 2 })).rejects.toBeInstanceOf(
      ProviderError,
    )
    expect(fetchImpl).toHaveBeenCalledTimes(3)
  })
})

describe('TMDB mapping', () => {
  it('maps a Malayalam film with its original-script title', () => {
    const result = mapTmdbResult(
      {
        media_type: 'movie',
        id: 336050,
        title: 'Premam',
        original_title: 'പ്രേമം',
        release_date: '2015-05-29',
        original_language: 'ml',
        genre_ids: [18],
        poster_path: '/p.jpg',
        vote_average: 7.6,
        vote_count: 120,
      },
      'movie',
      ctx,
    )
    expect(result).toMatchObject({
      key: 'tmdb-movie-336050',
      kind: 'movie',
      category: 'general',
      title: 'Premam',
      originalTitle: 'പ്രേമം',
      releaseYear: 2015,
      genres: ['Drama'],
      posterUrl: 'https://image.tmdb.org/t/p/w500/p.jpg',
      score: 7.6,
    })
  })

  it('treats Japanese animation as anime and skips people', () => {
    const anime = mapTmdbResult(
      {
        media_type: 'tv',
        id: 209867,
        name: 'Frieren',
        original_name: '葬送のフリーレン',
        original_language: 'ja',
        genre_ids: [16],
        first_air_date: '',
      },
      'tv',
      ctx,
    )
    expect(anime).toMatchObject({ kind: 'series', category: 'anime', releaseYear: null })
    expect(mapTmdbResult({ media_type: 'person', id: 1, name: 'Someone' }, 'movie', ctx)).toBeNull()
  })

  it('takes an episode’s length from season 1 when TMDB gives no figure', () => {
    const season = (...runtimes: (number | null)[]) => ({
      episodes: runtimes.map((runtime) => ({ runtime })),
    })
    // Most shows: no figure, and a finale too long to stand for the rest.
    expect(episodeLength({ episode_run_time: [], 'season/1': season(50, 47, 129) })).toBe(50)
    expect(episodeLength({ 'season/1': season(30, 31) })).toBe(31)
    // TMDB's own figure wins; unknown and zero lengths don't count.
    expect(episodeLength({ episode_run_time: [24], 'season/1': season(25) })).toBe(24)
    expect(episodeLength({ episode_run_time: [0], 'season/1': season(null, 0, 42) })).toBe(42)
    expect(episodeLength({ episode_run_time: [], 'season/1': season(null) })).toBeNull()
    expect(episodeLength({})).toBeNull()
  })

  it('keeps the next episode only when TMDB gives it a date', () => {
    const next = (air_date: string | null) => ({
      next_episode_to_air: { season_number: 2, episode_number: 5, air_date },
    })
    expect(nextAiring(next('2026-12-12'))).toEqual({ season: 2, episode: 5, airDate: '2026-12-12' })
    expect(nextAiring(next(null))).toBeNull()
    expect(nextAiring({ next_episode_to_air: null })).toBeNull()
    expect(nextAiring({})).toBeNull()
  })

  it('asks for season 1 in the same request as the details', async () => {
    const asked: string[] = []
    const adapter = createTmdbAdapter({
      token: 't',
      http: {
        fetchImpl: ((url: URL | string) => {
          asked.push(String(url))
          return Promise.resolve(
            response(
              200,
              String(url).includes('/configuration')
                ? { images: ctx.images }
                : String(url).includes('/genre/')
                  ? { genres: [] }
                  : {
                      id: 1,
                      name: 'Show',
                      episode_run_time: [],
                      'season/1': {
                        season_number: 1,
                        episodes: [{ episode_number: 1, runtime: 50 }],
                      },
                    },
            ),
          )
        }) as typeof fetch,
      },
    })
    expect((await adapter.details('tv', '1')).runtimeMinutes).toBe(50)
    const details = asked.filter((u) => u.includes('/tv/1'))
    expect(details).toHaveLength(1)
    expect(new URL(details[0] as string).searchParams.get('append_to_response')).toBe(
      'credits,season/1',
    )
  })

  it('picks the nearest configured image size', () => {
    expect(pickSize(['w92', 'w342', 'original'], 'w342')).toBe('w342')
    expect(pickSize(['w92', 'w780', 'original'], 'w500')).toBe('w780')
    expect(pickSize(['w92', 'original'], 'w500')).toBe('original')
  })
})

describe('Tenrai mapping', () => {
  const frieren = {
    mal_id: 52991,
    url: 'https://myanimelist.net/anime/52991/Sousou_no_Frieren',
    images: { webp: { large_image_url: 'https://cdn.myanimelist.net/l.webp' } },
    title: 'Sousou no Frieren',
    title_english: "Frieren: Beyond Journey's End",
    title_japanese: '葬送のフリーレン',
    title_synonyms: ['Frieren at the Funeral'],
    type: 'TV',
    episodes: 28,
    aired: { from: '2023-09-29T00:00:00+00:00' },
    score: 9.24,
    year: 2023,
    genres: [{ name: 'Adventure' }],
  }

  it('maps English, Japanese and romaji titles', () => {
    expect(mapTenraiAnime(frieren)).toMatchObject({
      key: 'tenrai-anime-52991',
      kind: 'series',
      category: 'anime',
      title: "Frieren: Beyond Journey's End",
      originalTitle: '葬送のフリーレン',
      alternativeTitles: ['Sousou no Frieren', 'Frieren at the Funeral'],
      releaseDate: '2023-09-29',
      episodeCount: 28,
      originalLanguage: 'ja',
      genreIds: [],
    })
  })

  it('drops music videos and parses durations', () => {
    expect(mapTenraiAnime({ ...frieren, type: 'Music' })).toBeNull()
    expect(tenraiKind('Movie')).toBe('movie')
    expect(tenraiKind('ONA')).toBe('series')
    expect(parseDuration('24 min per ep')).toBe(24)
    expect(parseDuration('1 hr 46 min')).toBe(106)
    expect(parseDuration('Unknown')).toBeNull()
  })
})

describe('merging', () => {
  it('normalises titles across scripts and punctuation', () => {
    expect(normalizeTitle('Shingeki no Kyojin!')).toBe('shingekinokyojin')
    expect(normalizeTitle('Pokémon')).toBe('pokemon')
  })

  it('drops exact repeats and flags — never merges — likely duplicates', () => {
    const tmdb = item({
      provider: 'tmdb',
      providerId: '209867',
      title: 'Frieren: Beyond Journey’s End',
      originalTitle: '葬送のフリーレン',
      releaseYear: 2023,
    })
    const mal = item({
      provider: 'tenrai',
      providerId: '52991',
      title: 'Frieren',
      originalTitle: '葬送のフリーレン',
      releaseYear: 2023,
    })
    const merged = mergeResults([[tmdb, tmdb], [mal]])
    expect(merged).toHaveLength(2)
    expect(merged[0]?.possibleDuplicateOf).toEqual([mal.key])
    expect(merged[1]?.possibleDuplicateOf).toEqual([tmdb.key])
  })

  it('does not flag same titles from different years or formats', () => {
    const a = item({ provider: 'tmdb', title: 'Vikram', releaseYear: 1986, kind: 'movie' })
    const b = item({ provider: 'tenrai', title: 'Vikram', releaseYear: 2022, kind: 'movie' })
    const c = item({
      provider: 'tenrai',
      providerId: '2',
      title: 'Vikram',
      releaseYear: 1986,
      kind: 'series',
    })
    expect(mergeResults([[a], [b, c]]).every((i) => i.possibleDuplicateOf.length === 0)).toBe(true)
  })

  it('applies only the filters the provider did not', () => {
    const page = {
      items: [
        item({ releaseYear: 2015, originalLanguage: 'ml' }),
        item({ providerId: '2', releaseYear: 2016, originalLanguage: 'ta' }),
      ],
      hasMore: false,
      upstream: ['year' as const],
    }
    const { items, applied } = applyLocalFilters(page, { year: 2016, language: 'ml' })
    expect(applied).toEqual(['language'])
    expect(items.map((i) => i.originalLanguage)).toEqual(['ml'])
  })
})

describe('runCatalogQuery', () => {
  const stub = (overrides: Partial<CatalogAdapter>): CatalogAdapter => ({
    provider: 'tmdb',
    search: () => Promise.resolve({ items: [], hasMore: false, upstream: [] }),
    browse: () => Promise.resolve({ items: [], hasMore: false, upstream: [] }),
    details: () => Promise.reject(new Error('unused')),
    episodes: () => Promise.reject(new Error('unused')),
    related: () => Promise.reject(new Error('unused')),
    ...overrides,
  })

  it('returns partial results when one provider fails', async () => {
    const tmdb = stub({
      search: () =>
        Promise.resolve({ items: [item({ title: 'Kaithi' })], hasMore: true, upstream: [] }),
    })
    const tenrai = stub({
      provider: 'tenrai',
      search: () =>
        Promise.reject(new ProviderError('tenrai', 'rate_limited', 'tenrai is busy right now')),
    })
    const result = await runCatalogQuery(
      { mode: 'search', query: 'kaithi', kind: 'all', page: 1 },
      { tmdb, tenrai },
    )
    expect(result.results.map((r) => r.title)).toEqual(['Kaithi'])
    expect(result.hasMore).toBe(true)
    expect(result.providers).toEqual([
      { provider: 'tmdb', status: 'ok', message: null },
      { provider: 'tenrai', status: 'rate_limited', message: 'tenrai is busy right now' },
    ])
  })

  it('reports unconfigured and skipped providers, anime-first ordering', async () => {
    const tenrai = stub({
      provider: 'tenrai',
      search: () => Promise.resolve({ skipped: 'Japanese only' }),
    })
    const result = await runCatalogQuery(
      { mode: 'search', query: 'x', kind: 'anime', page: 1, language: 'hi' },
      { tmdb: null, tenrai },
    )
    expect(result.providers.map((p) => [p.provider, p.status])).toEqual([
      ['tenrai', 'skipped'],
      ['tmdb', 'not_configured'],
    ])
  })
})

describe('catalogue keys', () => {
  it('round-trips and rejects mismatched provider types', () => {
    expect(parseCatalogKey('tmdb-tv-1399')).toEqual({
      provider: 'tmdb',
      providerMediaType: 'tv',
      providerId: '1399',
    })
    expect(parseCatalogKey('tenrai-anime-52991')?.provider).toBe('tenrai')
    expect(parseCatalogKey('tmdb-anime-1')).toBeNull()
    expect(parseCatalogKey('tenrai-movie-1')).toBeNull()
    expect(parseCatalogKey('d3b07384-d9a0-4c9b-8f6e-1a2b3c4d5e6f')).toBeNull()
  })
})

describe('related titles', () => {
  const film = (id: number, title: string, release_date: string | null) => ({
    id,
    title,
    release_date,
    media_type: 'movie',
  })
  const titles = (items: { title: string }[]) => items.map((i) => i.title)

  it('lists a film’s collection in release order, itself included, and leaves it out of the picks', () => {
    const related = mapTmdbRelated(
      'tmdb-movie-2',
      {
        name: 'Saga Collection',
        parts: [
          film(3, 'Three', '2005-01-01'),
          film(9, 'Untitled', null),
          film(1, 'One', '2001-01-01'),
          film(2, 'Two', '2003-01-01'),
        ],
      },
      [film(2, 'Two', '2003-01-01'), film(1, 'One', '2001-01-01'), film(7, 'Other', '1999-01-01')],
      'movie',
      ctx,
    )
    expect(related.series?.name).toBe('Saga Collection')
    expect(titles(related.series?.items ?? [])).toEqual(['One', 'Two', 'Three', 'Untitled'])
    expect(related.series?.items[0]).toMatchObject({
      key: 'tmdb-movie-1',
      releaseYear: 2001,
      kind: 'movie',
    })
    expect(titles(related.similar)).toEqual(['Other'])
  })

  it('shows no series for a film on its own or a show, and at most twelve picks', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ id: i + 10, name: `Show ${i}` }))
    const related = mapTmdbRelated('tmdb-tv-1', null, many, 'tv', ctx)
    expect(related.series).toBeNull()
    expect(related.similar).toHaveLength(12)
    expect(related.similar[0]).toMatchObject({ key: 'tmdb-tv-10', kind: 'series' })
    const alone = { name: 'Just one', parts: [film(1, 'One', '2001-01-01')] }
    expect(mapTmdbRelated('tmdb-movie-1', alone, [], 'movie', ctx).series).toBeNull()
  })

  it('puts an anime’s story in order, without manga or music videos', () => {
    const entry = (
      mal_id: number,
      name: string,
      type = 'anime',
      media_type: string | null = 'TV',
    ) => ({
      mal_id,
      name,
      type,
      media_type,
      images: { jpg: { large_image_url: `https://cdn.myanimelist.net/${mal_id}.jpg` } },
    })
    const related = mapTenraiRelated(
      {
        data: [
          { relation: 'Side Story', entry: [entry(5, 'Extra', 'anime', 'Special')] },
          { relation: 'Adaptation', entry: [entry(6, 'The manga', 'manga', 'Manga')] },
          { relation: 'Sequel', entry: [entry(3, 'Season 2')] },
          { relation: 'Other', entry: [entry(7, 'Opening song', 'anime', 'Music')] },
          { relation: 'Prequel', entry: [entry(1, 'Before')] },
        ],
      },
      {
        data: [
          { entry: { mal_id: 3, title: 'Season 2', images: null } },
          { entry: { mal_id: 8, title: 'Something like it', images: null } },
        ],
      },
    )
    expect(related.series?.items.map((i) => `${i.relation}: ${i.title}`)).toEqual([
      'Prequel: Before',
      'Sequel: Season 2',
      'Side Story: Extra',
    ])
    expect(related.series?.items[0]).toMatchObject({
      key: 'tenrai-anime-1',
      kind: 'series',
      posterUrl: 'https://cdn.myanimelist.net/1.jpg',
    })
    expect(related.similar).toEqual([
      expect.objectContaining({ key: 'tenrai-anime-8', kind: null, posterUrl: null }),
    ])
  })
})

describe('people', () => {
  const person = (id: number, name: string, extra: object = {}) => ({
    media_type: 'person',
    id,
    name,
    known_for_department: 'Acting',
    profile_path: '/p.jpg',
    known_for: [{ id: 1 }],
    ...extra,
  })

  it('finds people whose name holds every word typed, and only those known for something', () => {
    const results = [
      { media_type: 'movie', id: 1, title: 'Mohanlal' },
      person(1, 'Mohanlal'),
      person(2, 'Pranav Mohanlal'),
      person(3, 'Mohan Lal Sharma'),
      person(4, 'Mohanlal Fan', { known_for: [] }),
    ]
    const found = mapTmdbPeople(results, 'mohanlal', ctx)
    expect(found.map((p) => p.name)).toEqual(['Mohanlal', 'Pranav Mohanlal'])
    expect(found[0]).toMatchObject({ id: '1', role: 'Acting' })
    expect(found[0]?.photoUrl).toMatch(/^https:\/\/image\.tmdb\.org\/t\/p\/.+\/p\.jpg$/)
    expect(mapTmdbPeople([person(5, 'Fahadh Faasil')], 'fahadh f', ctx)).toHaveLength(1)
    expect(mapTmdbPeople([person(6, 'Dune Smith')], 'dune part two', ctx)).toEqual([])
  })

  it('lists someone’s work best known first, once each, without talk-show guest spots', () => {
    const credit = (id: number, votes: number, extra: object = {}) => ({
      id,
      title: `Film ${id}`,
      media_type: 'movie',
      vote_count: votes,
      popularity: 1,
      genre_ids: [18],
      ...extra,
    })
    const credits = {
      cast: [
        credit(1, 10),
        credit(2, 900),
        { id: 9, name: 'Late Show', media_type: 'tv', vote_count: 5000, genre_ids: [10767] },
        credit(3, 50, { original_language: 'ta', release_date: '2016-01-01' }),
      ],
      crew: [
        credit(2, 900, { job: 'Director' }),
        credit(4, 300, { job: 'Director' }),
        credit(5, 999, { job: 'Producer' }),
      ],
    }
    const all = mapTmdbCredits(credits, { kind: 'all' }, 1, ctx)
    expect(all.items.map((i) => i.title)).toEqual(['Film 2', 'Film 4', 'Film 3', 'Film 1'])
    expect(all.hasMore).toBe(false)
    expect(mapTmdbCredits(credits, { kind: 'series' }, 1, ctx).items).toEqual([])
    expect(
      mapTmdbCredits(credits, { kind: 'all', language: 'ta', year: 2016 }, 1, ctx).items.map(
        (i) => i.title,
      ),
    ).toEqual(['Film 3'])
  })

  it('pages a long career forty at a time', () => {
    const cast = Array.from({ length: 95 }, (_, i) => ({
      id: i + 1,
      title: `Film ${i + 1}`,
      media_type: 'movie',
      vote_count: 1000 - i,
    }))
    const page = (n: number) => mapTmdbCredits({ cast, crew: [] }, { kind: 'all' }, n, ctx)
    expect(page(1).items).toHaveLength(40)
    expect(page(3).items.map((i) => i.title)).toEqual(
      Array.from({ length: 15 }, (_, i) => `Film ${i + 81}`),
    )
    expect(page(3).hasMore).toBe(false)
    expect(page(2).hasMore).toBe(true)
  })
})
