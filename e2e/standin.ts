/**
 * A stand-in catalogue, answered in the browser. Tests that use it need neither the
 * TMDB token nor the Edge Functions, and always see the same titles.
 */
import type { Page } from '@playwright/test'
import type {
  CatalogDetails,
  CatalogEpisode,
  Recommendation,
} from '../supabase/functions/_shared/catalog/contract.ts'
import { seedTitle, serviceDb } from './fixtures.ts'

/** An id no real title has, different every time. */
const madeUpId = () => String(9_000_000_000 + Math.floor(Math.random() * 999_999_999))

/** A date this many days from today. */
export const daysAway = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

export interface StandInShow {
  mediaItemId: string
  key: string
  details: CatalogDetails
  episodes: CatalogEpisode[]
}

/** A one-season show in the database with a catalogue listing. `saved` is the count it was saved with. */
export async function seedShow({
  title,
  airDates,
  saved = airDates.length,
}: {
  title: string
  airDates: string[]
  saved?: number
}): Promise<StandInShow> {
  const providerId = madeUpId()
  const mediaItemId = await seedTitle({ title, kind: 'series', known_episode_count: saved })
  const { error } = await serviceDb().from('media_sources').insert({
    media_item_id: mediaItemId,
    provider: 'tmdb',
    provider_item_id: providerId,
    provider_media_type: 'tv',
  })
  if (error) throw error
  const key = `tmdb-tv-${providerId}`
  return {
    mediaItemId,
    key,
    details: {
      key,
      provider: 'tmdb',
      providerId,
      providerMediaType: 'tv',
      kind: 'series',
      category: 'general',
      title,
      originalTitle: null,
      alternativeTitles: [],
      overview: null,
      releaseDate: airDates[0] ?? null,
      releaseYear: 2020,
      originalLanguage: 'en',
      originCountries: [],
      genres: [],
      genreIds: [],
      posterUrl: null,
      backdropUrl: null,
      score: null,
      episodeCount: airDates.length,
      externalUrl: null,
      possibleDuplicateOf: [],
      runtimeMinutes: 30,
      seasonCount: 1,
      status: null,
      tagline: null,
      credits: [],
      seasons: [
        {
          number: 1,
          name: 'Season 1',
          episodeCount: airDates.length,
          airDate: airDates[0] ?? null,
        },
      ],
    },
    episodes: airDates.map((airDate, i) => ({
      number: i + 1,
      title: `Part ${i + 1}`,
      originalTitle: null,
      airDate,
      runtimeMinutes: 30,
      overview: null,
      filler: false,
      recap: false,
    })),
  }
}

/** A suggestion for a film that isn't in anyone's library. */
export function find(title: string, because: string[] = []): Recommendation {
  const providerId = madeUpId()
  return {
    item: {
      key: `tmdb-movie-${providerId}`,
      provider: 'tmdb',
      providerId,
      providerMediaType: 'movie',
      kind: 'movie',
      title,
      releaseYear: 2001,
      posterUrl: null,
      relation: null,
    },
    because,
  }
}

const unavailable = {
  error: { code: 'provider_unavailable', message: 'The catalogue is resting.' },
}

interface Answers {
  shows?: StandInShow[]
  /** What to watch next; `mix` is true for "Show others". Null answers with an error. */
  recommended?: (mix: boolean) => Recommendation[] | null
  suggestions?: Recommendation[]
}

export async function standInCatalogue(
  page: Page,
  { shows = [], recommended = () => [], suggestions = [] }: Answers = {},
) {
  await page.route('**/functions/v1/catalog-details', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    const body = route.request().postDataJSON() as {
      providerId: string
      season?: number
      related?: boolean
    }
    const show = shows.find((s) => s.details.providerId === body.providerId)
    if (!show) return route.fulfill({ status: 502, json: unavailable })
    if (body.related) return route.fulfill({ json: { related: { series: null, similar: [] } } })
    if (body.season === undefined) return route.fulfill({ json: { details: show.details } })
    const episodes = body.season === 1 ? show.episodes : []
    return route.fulfill({
      json: { episodes: { season: body.season, episodes, page: 1, hasMore: false } },
    })
  })
  await page.route('**/functions/v1/catalog-search', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    const body = route.request().postDataJSON() as { mode: string; mix?: boolean }
    if (body.mode === 'meta')
      return route.fulfill({
        json: { languages: [], countries: [], genres: { movie: [], series: [] } },
      })
    if (body.mode === 'suggest') return route.fulfill({ json: { suggestions } })
    if (body.mode === 'recommended') {
      const list = recommended(!!body.mix)
      return list
        ? route.fulfill({ json: { recommendations: list, basedOn: 3 } })
        : route.fulfill({ status: 502, json: unavailable })
    }
    return route.fulfill({
      json: { results: [], page: 1, hasMore: false, providers: [], localFilters: [], people: [] },
    })
  })
}
