import { describe, expect, it } from 'vitest'
import type { MediaSummary } from '@/types/media'
import {
  changedValues,
  completionPatch,
  formFromRow,
  rowFromForm,
  validateEntry,
  type EntryRow,
} from './entry'
import {
  applyLibraryFilters,
  completedSummary,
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
  it('starts on the watchlist with the default visibility and no rating', () => {
    expect(blank).toMatchObject({ status: 'planned', visibility: 'followers', rating: null })
  })

  it('rejects bad ratings', () => {
    expect(validateEntry({ ...blank, rating: 0 })).toEqual({ rating: 'Pick 1 to 10.' })
    expect(validateEntry({ ...blank, rating: 7.5 })).toEqual({ rating: 'Pick 1 to 10.' })
    expect(validateEntry(blank)).toEqual({})
  })

  it('never writes the rating while ratings are off', () => {
    const form = { ...blank, rating: 8 }
    expect(rowFromForm(form, { ratingsEnabled: true })).toHaveProperty('rating', 8)
    expect(rowFromForm(form, { ratingsEnabled: false })).not.toHaveProperty('rating')
  })

  it('stores blanks as null and drops the spoiler flag without a review', () => {
    const row = rowFromForm(
      { ...blank, review: '   ', reviewHasSpoilers: true },
      { ratingsEnabled: true },
    )
    expect(row).toMatchObject({ review: null, review_has_spoilers: false, rating: null })
  })

  it('never writes start dates or the episode position', () => {
    const row = rowFromForm({ ...blank, status: 'watching' }, { ratingsEnabled: true })
    for (const key of [
      'started_at',
      'completed_at',
      'current_season_number',
      'current_episode_number',
    ])
      expect(row).not.toHaveProperty(key)
  })

  it('notes when a title was finished once, for ordering only', () => {
    const had = (fields: Partial<EntryRow>) => fields as EntryRow
    expect(completionPatch('completed', null, '2026-11-28')).toEqual({ completed_at: '2026-11-28' })
    expect(completionPatch('completed', had({ completed_at: '2020-01-01' }), '2026-11-28')).toEqual(
      {},
    )
    expect(completionPatch('watching', null, '2026-11-28')).toEqual({})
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

  it('finds titles whatever letters like ş, ı or İ are typed as', () => {
    const turkish = [
      entry('1', { title: 'Winter Sleep', originalTitle: 'Kış Uykusu', originalLanguage: 'tr' }),
    ]
    for (const query of ['kis uyku', 'KIŞ', 'Kış Uykusu', 'winter'])
      expect(applyLibraryFilters(turkish, filters({ query })).visible).toHaveLength(1)
    expect(applyLibraryFilters(turkish, filters({ query: 'kas' })).visible).toHaveLength(0)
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

describe('completed summary', () => {
  const done = (id: string, media: Partial<MediaSummary>, watched = 0) =>
    entry(id, media, {
      status: 'completed',
      progress: watched ? { season: 1, episode: watched, watched, total: watched } : null,
    })

  it('says how much is completed, and of what', () => {
    expect(
      completedSummary([
        done('1', {}),
        done('2', {}),
        done('3', { kind: 'series' }, 8),
        done('4', { kind: 'series', category: 'anime' }, 28),
        done('5', { category: 'anime' }),
        entry(
          '6',
          { kind: 'series' },
          {
            status: 'watching',
            progress: { season: 1, episode: 1, watched: 1, total: 10 },
          },
        ),
        entry('7', {}),
      ]),
    ).toBe('Completed 2 films, 1 series and 2 anime · 37 episodes watched')
    expect(completedSummary([done('1', {})])).toBe('Completed 1 film')
    expect(completedSummary([entry('1', {})])).toBe('Nothing completed yet')
  })
})

describe('saving an edited entry', () => {
  const write = (form: Partial<typeof blank>) =>
    rowFromForm({ ...blank, ...form }, { ratingsEnabled: true }, '2026-12-25')

  it('writes only what was changed', () => {
    const before = write({ status: 'watching', rating: 8 })
    expect(changedValues(before, before)).toEqual({})
    expect(changedValues(before, write({ status: 'watching', rating: 8, review: 'Good' }))).toEqual(
      {
        review: 'Good',
      },
    )
    expect(changedValues(before, write({ status: 'watching', rating: null }))).toEqual({
      rating: null,
    })
    expect(changedValues(before, write({ status: 'completed', rating: 8 }))).toEqual({
      status: 'completed',
      completed_at: '2026-12-25',
    })
  })

  it('says how far over the limit a note is', () => {
    expect(validateEntry({ ...blank, review: 'a'.repeat(5000) })).toEqual({})
    expect(validateEntry({ ...blank, review: 'a'.repeat(5774) }).review).toContain('774 over')
  })
})
