import { describe, expect, it } from 'vitest'
import type { MediaSummary } from '@/types/media'
import { formFromRow, rowFromForm, validateEntry, withStatus, type EntryForm } from './entry'
import {
  applyLibraryFilters,
  filterOptions,
  readLibraryFilters,
  type LibraryFilters,
} from './libraryFilters'
import type { LibraryEntry } from './queries'

const blank = formFromRow(null, 'followers')

function entry(
  id: string,
  media: Partial<MediaSummary>,
  extra: Partial<LibraryEntry> = {},
): LibraryEntry {
  return {
    id,
    row: {} as LibraryEntry['row'],
    status: 'planned',
    isFavorite: false,
    rating: null,
    visibility: 'private',
    updatedAt: `2026-11-0${id}T00:00:00Z`,
    createdAt: `2026-10-0${id}T00:00:00Z`,
    progress: null,
    media: { id, title: id, kind: 'movie', category: 'general', ...media },
    ...extra,
  }
}

const filters = (overrides: Partial<LibraryFilters> = {}): LibraryFilters => ({
  tab: 'all',
  query: '',
  kind: 'all',
  favorites: false,
  sort: 'updated',
  ...overrides,
})

describe('entry form', () => {
  it('starts as Planned with the default visibility and no rating', () => {
    expect(blank).toMatchObject({ status: 'planned', visibility: 'followers', rating: null })
  })

  it('fills implied dates without overwriting entered ones', () => {
    const watching = withStatus(blank, 'watching', '2026-11-28')
    expect(watching).toMatchObject({ startedAt: '2026-11-28', completedAt: '' })
    const done = withStatus({ ...blank, startedAt: '2026-01-02' }, 'completed', '2026-11-28')
    expect(done).toMatchObject({ startedAt: '2026-01-02', completedAt: '2026-11-28' })
    expect(withStatus(blank, 'dropped', '2026-11-28').startedAt).toBe('')
  })

  it('rejects out-of-order and future dates, bad numbers and ratings', () => {
    const form: EntryForm = {
      ...blank,
      startedAt: '2026-05-01',
      completedAt: '2026-04-01',
      currentEpisode: '3.5',
      rating: 0,
    }
    expect(validateEntry(form, '2026-11-28')).toEqual({
      completedAt: 'Can’t be before you started.',
      currentEpisode: 'A whole number.',
      rating: 'Pick 1 to 10.',
    })
    expect(validateEntry({ ...blank, startedAt: '2026-12-01' }, '2026-11-28').startedAt).toMatch(
      /future/,
    )
    expect(validateEntry(blank, '2026-11-28')).toEqual({})
  })

  it('never writes the rating while ratings are off', () => {
    const form = { ...blank, rating: 8 }
    expect(rowFromForm(form, { ratingsEnabled: true, kind: 'movie' })).toHaveProperty('rating', 8)
    expect(rowFromForm(form, { ratingsEnabled: false, kind: 'movie' })).not.toHaveProperty('rating')
  })

  it('stores blanks as null, drops the spoiler flag without a review, keeps episode position for series', () => {
    const row = rowFromForm(
      {
        ...blank,
        review: '   ',
        reviewHasSpoilers: true,
        currentSeason: '0',
        currentEpisode: '12',
      },
      { ratingsEnabled: true, kind: 'series' },
    )
    expect(row).toMatchObject({
      review: null,
      review_has_spoilers: false,
      started_at: null,
      current_season_number: 0,
      current_episode_number: 12,
      rating: null,
    })
    expect(rowFromForm(blank, { ratingsEnabled: true, kind: 'movie' })).not.toHaveProperty(
      'current_episode_number',
    )
  })
})

describe('library filters', () => {
  const library = [
    entry(
      '1',
      { title: 'Premam', originalLanguage: 'ml', releaseYear: 2015, genres: ['Romance'] },
      { status: 'completed', rating: 9, isFavorite: true },
    ),
    entry(
      '2',
      {
        title: 'Frieren',
        kind: 'series',
        category: 'anime',
        originalLanguage: 'ja',
        releaseYear: 2023,
      },
      { status: 'watching', rating: 10 },
    ),
    entry(
      '3',
      { title: 'Vikram', originalTitle: 'விக்ரம்', originalLanguage: 'ta', releaseYear: 2022 },
      { status: 'planned' },
    ),
  ]

  it('counts every status tab under the other filters', () => {
    const { counts, visible } = applyLibraryFilters(
      library,
      filters({ tab: 'completed', kind: 'movie' }),
    )
    expect(counts).toMatchObject({ all: 2, completed: 1, planned: 1, watching: 0 })
    expect(visible.map((e) => e.media.title)).toEqual(['Premam'])
  })

  it('searches original-script titles and filters favourites and ratings', () => {
    expect(
      applyLibraryFilters(library, filters({ query: 'விக்' })).visible.map((e) => e.id),
    ).toEqual(['3'])
    expect(
      applyLibraryFilters(library, filters({ favorites: true })).visible.map((e) => e.id),
    ).toEqual(['1'])
    // Unrated titles never match a rating filter.
    expect(
      applyLibraryFilters(library, filters({ minRating: 9, maxRating: 9 })).visible.map(
        (e) => e.id,
      ),
    ).toEqual(['1'])
  })

  it('sorts by rating with unrated last, and by title', () => {
    expect(
      applyLibraryFilters(library, filters({ sort: 'rating' })).visible.map((e) => e.id),
    ).toEqual(['2', '1', '3'])
    expect(
      applyLibraryFilters(library, filters({ sort: 'title' })).visible.map((e) => e.media.title),
    ).toEqual(['Frieren', 'Premam', 'Vikram'])
  })

  it('ignores rating filters and rating sort when ratings are off', () => {
    const params = new URLSearchParams('rmin=8&sort=rating&status=watching&kind=podcast')
    expect(readLibraryFilters(params, false)).toMatchObject({
      minRating: undefined,
      sort: 'updated',
      tab: 'watching',
      kind: 'all',
    })
    expect(readLibraryFilters(params, true)).toMatchObject({ minRating: 8, sort: 'rating' })
  })

  it('offers only languages, years and genres present in the library', () => {
    const options = filterOptions(library)
    expect(options.languages.map((l) => l.code)).toEqual(['ja', 'ml', 'ta'])
    expect(options.years).toEqual([2023, 2022, 2015])
    expect(options.genres).toEqual(['Romance'])
  })
})
