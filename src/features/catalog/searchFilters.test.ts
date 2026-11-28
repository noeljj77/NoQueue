import { describe, expect, it } from 'vitest'
import { browseHeading, readFilters, toRequest } from './searchFilters'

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
