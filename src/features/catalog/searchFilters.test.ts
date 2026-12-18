import { describe, expect, it } from 'vitest'
import {
  browseHeading,
  COMMON_LANGUAGES,
  languageLookup,
  readFilters,
  toRequest,
  withoutPhrase,
} from './searchFilters'
import { readDescription } from '@catalog/vibes'

describe('search filters from the URL', () => {
  it('reads valid filters and ignores junk', () => {
    const f = readFilters(
      new URLSearchParams('kind=movie&lang=ml&year=2015&genre=18&country=IN&sort=score'),
    )
    expect(f).toEqual({
      kind: 'movie',
      language: 'ml',
      year: 2015,
      genre: 18,
      country: 'IN',
      sort: 'score',
    })
    expect(
      readFilters(new URLSearchParams('kind=podcast&lang=Malayalam&year=soon&sort=random')),
    ).toEqual({
      kind: 'all',
      language: undefined,
      year: undefined,
      genre: undefined,
      country: undefined,
      sort: 'popularity',
    })
  })

  it('drops TMDB genre ids where they do not apply', () => {
    expect(readFilters(new URLSearchParams('kind=anime&genre=16')).genre).toBeUndefined()
  })

  it('searches with a query and browses without one', () => {
    const f = readFilters(new URLSearchParams('kind=series&country=IN&sort=release_date'))
    expect(toRequest('kerala', f)).toEqual({
      mode: 'search',
      query: 'kerala',
      kind: 'series',
      year: undefined,
      language: undefined,
      genre: undefined,
    })
    expect(toRequest('', f)).toMatchObject({ mode: 'browse', country: 'IN', sort: 'release_date' })
    expect(browseHeading(f)).toBe('Newest series')
  })
})

describe('what the search box means', () => {
  const filters = readFilters(new URLSearchParams('year=2016'))

  it('reads a language on its own, or with a kind, as that language', () => {
    expect(languageLookup('Malayalam', COMMON_LANGUAGES)).toEqual({
      type: 'language',
      code: 'ml',
      name: 'Malayalam',
      kind: undefined,
    })
    expect(languageLookup('tamil movies', COMMON_LANGUAGES)).toMatchObject({
      code: 'ta',
      kind: 'movie',
    })
    expect(languageLookup('hindi shows', COMMON_LANGUAGES)).toMatchObject({ kind: 'series' })
  })

  it('leaves titles that only start with a language alone', () => {
    expect(languageLookup('malayalam classics', COMMON_LANGUAGES)).toBeNull()
    expect(languageLookup('english vinglish', COMMON_LANGUAGES)).toBeNull()
    expect(languageLookup('premam', COMMON_LANGUAGES)).toBeNull()
  })

  it('browses a language and opens a person, keeping the other filters', () => {
    const malayalam = languageLookup('malayalam films', COMMON_LANGUAGES)
    expect(toRequest('malayalam films', filters, malayalam)).toMatchObject({
      mode: 'browse',
      kind: 'movie',
      language: 'ml',
      year: 2016,
    })
    expect(
      toRequest('mohanlal', filters, { type: 'person', id: '82732', name: 'Mohanlal' }),
    ).toEqual({ mode: 'person', personId: '82732', kind: 'all', year: 2016, language: undefined })
    expect(toRequest('premam', filters, null)).toMatchObject({ mode: 'search', query: 'premam' })
  })
})

describe('described searches', () => {
  const base = readFilters(new URLSearchParams())

  it('browse what was described', () => {
    const description = readDescription('korean thriller series', COMMON_LANGUAGES)
    if (!description) throw new Error('not read as a description')
    expect(
      toRequest('korean thriller series', base, {
        type: 'description',
        query: 'korean thriller series',
        description,
      }),
    ).toEqual({
      mode: 'browse',
      kind: 'series',
      year: undefined,
      language: 'ko',
      genre: undefined,
      sort: 'popularity',
      vibes: ['thriller'],
      titled: undefined,
    })
  })

  it('takes one understood part out of the search', () => {
    expect(withoutPhrase('Korean thriller', 'korean')).toBe('thriller')
    expect(withoutPhrase('movies about time   travel', 'time travel')).toBe('movies about')
    expect(withoutPhrase('rom-com', 'rom-com')).toBe('')
    // Only whole words.
    expect(withoutPhrase('teenage drama', 'teen')).toBe('teenage drama')
  })
})
