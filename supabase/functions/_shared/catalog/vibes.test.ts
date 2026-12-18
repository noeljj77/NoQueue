import { describe, expect, it } from 'vitest'
import type { CatalogItem, SearchResponse } from './contract.ts'
import { withExactTitles } from './search.ts'
import { createTmdbAdapter } from './tmdb.ts'
import {
  discoverFilters,
  fitsTopic,
  readDescription,
  readTopic,
  VIBES,
  type TopicCandidate,
} from './vibes.ts'

const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'ko', name: 'Korean' },
  { code: 'ja', name: 'Japanese' },
  { code: 'hi', name: 'Hindi' },
  { code: 'ml', name: 'Malayalam' },
]

const read = (query: string) => readDescription(query, LANGUAGES)

describe('readDescription', () => {
  it('reads genres, stories, kinds and languages', () => {
    expect(read('romcom')).toMatchObject({ vibes: ['romcom'], kind: undefined })
    expect(read('Korean thriller series')).toMatchObject({
      vibes: ['thriller'],
      kind: 'series',
      language: { code: 'ko', name: 'Korean' },
    })
    expect(read('movies about time travel')).toMatchObject({
      vibes: ['time-travel'],
      kind: 'movie',
    })
    expect(read('90s anime')).toMatchObject({ vibes: ['1990s'], kind: 'anime' })
  })

  it('keeps the parts in the order they were typed, for showing back', () => {
    expect(read('korean romcom')?.parts).toEqual([
      { phrase: 'korean', label: 'Korean' },
      { phrase: 'romcom', label: 'Romantic comedy' },
    ])
  })

  it('takes the longest phrase it knows', () => {
    expect(read('teen drama')?.vibes).toEqual(['teen-drama'])
    expect(read('dark comedy')?.vibes).toEqual(['dark-comedy'])
    expect(read('romantic comedies')?.vibes).toEqual(['romcom'])
  })

  it('joins teen and drama typed apart', () => {
    expect(read('drama about teenagers')?.vibes).toEqual(['teen-drama'])
  })

  it('lets an anime-only story decide the kind', () => {
    expect(read('isekai')?.kind).toBe('anime')
    expect(read('isekai movies')?.kind).toBe('movie')
  })

  it('reads k-drama and bollywood as a language and a kind', () => {
    expect(read('kdrama romance')).toMatchObject({
      vibes: ['romance'],
      kind: 'series',
      language: { code: 'ko' },
    })
    expect(read('bollywood comedy')).toMatchObject({ kind: 'movie', language: { code: 'hi' } })
  })

  it('leaves titles, names and half-understood queries alone', () => {
    expect(read('frieren')).toBeNull()
    expect(read('the office')).toBeNull()
    expect(read('breaking bad')).toBeNull()
    expect(read('teen wolf')).toBeNull()
    expect(read('korean')).toBeNull()
    expect(read('movies')).toBeNull()
    expect(read('and')).toBeNull()
    expect(read('')).toBeNull()
  })

  it('marks one plain word as maybe a title too, but not jargon or several parts', () => {
    expect(read('revenge')?.mayBeTitle).toBe(true)
    expect(read('Heist')?.mayBeTitle).toBe(true)
    expect(read('romcom')?.mayBeTitle).toBe(false)
    expect(read('isekai')?.mayBeTitle).toBe(false)
    expect(read('90s')?.mayBeTitle).toBe(false)
    expect(read('revenge movies')?.mayBeTitle).toBe(false)
  })

  it('refuses two different kinds or languages', () => {
    expect(read('horror movies series')).toBeNull()
    expect(read('korean japanese drama')).toBeNull()
  })
})

describe('discoverFilters', () => {
  it('uses each kind of title’s own genres', () => {
    expect(discoverFilters(['thriller'], 'movie')).toMatchObject({ genres: [53], anyGenres: [] })
    expect(discoverFilters(['thriller'], 'tv')).toMatchObject({ genres: [], anyGenres: [80, 9648] })
  })

  it('narrows by genre and widens by story', () => {
    expect(discoverFilters(['comedy', 'heist', 'zombie'], 'movie')).toMatchObject({
      genres: [35],
      keywords: [10051, 12377],
    })
  })

  it('turns decades into years and overlaps them', () => {
    expect(discoverFilters(['1990s'], 'tv')?.years).toEqual([1990, 1999])
    expect(discoverFilters(['1990s', '2000s'], 'tv')).toBeNull()
  })

  it('rules out a kind a phrase doesn’t apply to', () => {
    expect(discoverFilters(['reality'], 'movie')).toBeNull()
    expect(discoverFilters(['reality'], 'tv')).not.toBeNull()
  })

  it('has unique ids, and every phrase lower-case and said once', () => {
    const ids = VIBES.map((v) => v.id)
    expect(new Set(ids).size).toBe(ids.length)
    const phrases = VIBES.flatMap((v) => v.phrases)
    expect(new Set(phrases).size).toBe(phrases.length)
    for (const p of phrases) expect(p).toBe(p.toLocaleLowerCase())
  })
})

describe('described browsing on TMDB', () => {
  function adapter(asked: URL[]) {
    return createTmdbAdapter({
      token: 't',
      http: {
        fetchImpl: ((url: URL | string) => {
          const u = new URL(String(url))
          asked.push(u)
          const body = u.pathname.endsWith('/configuration')
            ? {
                images: {
                  secure_base_url: 'https://image.tmdb.org/t/p/',
                  poster_sizes: [],
                  backdrop_sizes: [],
                },
              }
            : u.pathname.includes('/genre/')
              ? { genres: [] }
              : { page: 1, total_pages: 1, results: [] }
          return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))
        }) as typeof fetch,
      },
    })
  }

  const discovers = (asked: URL[]) => asked.filter((u) => u.pathname.includes('/discover/'))

  it('asks discover for the genres, keywords and a vote floor', async () => {
    const asked: URL[] = []
    await adapter(asked).browse({
      kind: 'all',
      page: 1,
      sort: 'popularity',
      vibes: ['teen-drama'],
      language: 'ko',
    })
    const [movie, tv] = discovers(asked)
    expect(movie?.pathname).toContain('/discover/movie')
    expect(movie?.searchParams.get('with_genres')).toBe('18')
    expect(movie?.searchParams.get('with_keywords')).toBe('6270|296608')
    expect(movie?.searchParams.get('vote_count.gte')).toBe('200')
    expect(movie?.searchParams.get('with_original_language')).toBe('ko')
    expect(tv?.searchParams.get('with_keywords')).toBe('6270|296608|193400')
    expect(tv?.searchParams.get('vote_count.gte')).toBe('50')
  })

  it('keeps anime’s Animation genre and Japanese, and dates a decade', async () => {
    const asked: URL[] = []
    await adapter(asked).browse({
      kind: 'anime',
      page: 1,
      sort: 'popularity',
      vibes: ['isekai', '1990s'],
    })
    const [tv] = discovers(asked)
    expect(tv?.searchParams.get('with_genres')).toBe('16')
    expect(tv?.searchParams.get('with_keywords')).toBe('237451|33465')
    expect(tv?.searchParams.get('with_original_language')).toBe('ja')
    expect(tv?.searchParams.get('first_air_date.gte')).toBe('1990-01-01')
    expect(tv?.searchParams.get('first_air_date.lte')).toBe('1999-12-31')
    expect(tv?.searchParams.get('vote_count.gte')).toBe('20')
  })

  it('doesn’t ask for films a description rules out', async () => {
    const asked: URL[] = []
    const page = await adapter(asked).browse({
      kind: 'movie',
      page: 1,
      sort: 'popularity',
      vibes: ['reality'],
    })
    expect(discovers(asked)).toHaveLength(0)
    expect(page).toMatchObject({ items: [], hasMore: false })
  })
})

describe('withExactTitles', () => {
  const item = (key: string, title: string) =>
    ({ key, title, originalTitle: null, alternativeTitles: [] }) as unknown as CatalogItem
  const page = (results: CatalogItem[]): SearchResponse => ({
    results,
    page: 1,
    hasMore: true,
    providers: [],
    localFilters: [],
    people: [],
  })

  it('puts a title with exactly the typed name first, once', () => {
    const described = page([item('a', 'Kill Bill'), item('b', 'Revenge')])
    const searched = page([item('b', 'Revenge'), item('c', 'Revenge of the Nerds')])
    expect(withExactTitles(described, searched, 'revenge').results.map((i) => i.key)).toEqual([
      'b',
      'a',
    ])
  })

  it('leaves the described results alone without an exact match', () => {
    const described = page([item('a', 'Kill Bill')])
    expect(withExactTitles(described, page([item('c', 'Revenge of the Nerds')]), 'revenge')).toBe(
      described,
    )
    expect(withExactTitles(described, null, 'revenge')).toBe(described)
  })
})

describe('readTopic', () => {
  it('finds what a collection name is about, passing over other words', () => {
    expect(readTopic(['My anime'])).toMatchObject({ vibes: [], kind: 'anime' })
    expect(readTopic(['🌧️ Rainy day comfort!'])).toMatchObject({ vibes: ['feel-good'] })
    expect(readTopic(['Malayalam thrillers to rewatch'])).toMatchObject({
      vibes: ['thriller'],
      language: { code: 'ml' },
    })
    expect(readTopic(['Best of 2023'])).toBeNull()
  })

  it('reads the description when the name says nothing', () => {
    expect(readTopic(['Sunday list', 'Korean dramas for slow evenings'])).toMatchObject({
      vibes: ['drama'],
      language: { code: 'ko' },
    })
    expect(readTopic(['Sunday list', null])).toBeNull()
  })

  it('keeps the first kind named rather than giving up', () => {
    expect(readTopic(['Anime and movies'])?.kind).toBe('anime')
  })
})

describe('fitsTopic', () => {
  const title = (over: Partial<TopicCandidate>): TopicCandidate => ({
    kind: 'series',
    category: 'general',
    originalLanguage: 'en',
    releaseYear: 2015,
    genres: [],
    ...over,
  })
  const topic = (name: string) => {
    const t = readTopic([name])
    if (!t) throw new Error(`nothing read from ${name}`)
    return t
  }

  it('matches kind, language and genres', () => {
    expect(fitsTopic(title({ category: 'anime' }), topic('Anime'))).toBe(true)
    expect(fitsTopic(title({}), topic('Anime'))).toBe(false)
    expect(fitsTopic(title({ kind: 'movie', category: 'anime' }), topic('Movies'))).toBe(true)
    expect(fitsTopic(title({ category: 'anime' }), topic('Series'))).toBe(false)
    expect(fitsTopic(title({ originalLanguage: 'ko' }), topic('Korean'))).toBe(true)
    expect(fitsTopic(title({ genres: ['Drama', 'Crime'] }), topic('Crime'))).toBe(true)
  })

  it('knows series genres and anime themes by name', () => {
    expect(fitsTopic(title({ genres: ['Sci-Fi & Fantasy'] }), topic('Sci-fi'))).toBe(true)
    expect(fitsTopic(title({ category: 'anime', genres: ['Isekai'] }), topic('Isekai'))).toBe(true)
    expect(fitsTopic(title({ genres: ['Romance', 'Comedy'] }), topic('Romcoms'))).toBe(true)
    expect(fitsTopic(title({ genres: ['Comedy'] }), topic('Romcoms'))).toBe(false)
  })

  it('dates decades and leaves stories it can’t see alone', () => {
    expect(fitsTopic(title({ releaseYear: 1994 }), topic('90s'))).toBe(true)
    expect(fitsTopic(title({ releaseYear: 2001 }), topic('90s'))).toBe(false)
    expect(fitsTopic(title({ genres: ['Crime'] }), topic('Heists'))).toBe(false)
  })
})
