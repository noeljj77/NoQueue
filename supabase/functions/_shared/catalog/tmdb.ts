/**
 * TMDB adapter (https://developer.themoviedb.org). Raw TMDB shapes and their
 * mapping live only in this file.
 */
import { z } from 'zod'
import {
  cleanText,
  distinctOriginal,
  httpsOrNull,
  isoDate,
  noCache,
  roundScore,
  yearOf,
  type AdapterPage,
  type PersonFilters,
  type BrowseParams,
  type CatalogAdapter,
  type Cached,
  type FilterName,
  type SearchParams,
  type Skipped,
  toRelated,
} from './adapter.ts'
import {
  catalogKey,
  type CatalogDetails,
  type CatalogItem,
  type CatalogSort,
  type EpisodesResponse,
  type KindFilter,
  type MetaResponse,
  type Person,
  type ProviderMediaType,
  type RelatedResponse,
} from './contract.ts'
import { fetchJson, ProviderError, type FetchJsonOptions } from './http.ts'
import { foldLetters } from './letters.ts'
import { discoverFilters } from './vibes.ts'

const API = 'https://api.themoviedb.org/3'
const ANIMATION_GENRE = 16
const str = z.string().nullish()
const num = z.number().nullish()

/* ───────────────────────────── Raw shapes ─────────────────────────── */

const rawBase = {
  id: z.number().int(),
  overview: str,
  poster_path: str,
  backdrop_path: str,
  original_language: str,
  genre_ids: z.array(z.number()).nullish(),
  origin_country: z.array(z.string()).nullish(),
  vote_average: num,
  vote_count: num,
}
const rawMovie = z.object({
  ...rawBase,
  title: str,
  original_title: str,
  release_date: str,
})
const rawTv = z.object({
  ...rawBase,
  name: str,
  original_name: str,
  first_air_date: str,
})
type RawMovie = z.infer<typeof rawMovie>
type RawTv = z.infer<typeof rawTv>

const rawPage = z.object({
  page: z.number(),
  total_pages: z.number(),
  results: z.array(z.unknown()),
})

/** A film's collection, with what TMDB recommends after it, in one request. */
const rawMovieRelated = z.object({
  belongs_to_collection: z.object({ id: z.number() }).nullish(),
  recommendations: z.object({ results: z.array(z.unknown()) }).nullish(),
})
const rawCollection = z.object({ name: str, parts: z.array(z.unknown()) })
const rawRecommendations = z.object({ results: z.array(z.unknown()) })

const rawPerson = z.object({
  media_type: z.literal('person'),
  id: z.number(),
  name: z.string(),
  known_for_department: str,
  profile_path: str,
  known_for: z.array(z.unknown()).nullish(),
})
const rawPersonCredits = z.object({ cast: z.array(z.unknown()), crew: z.array(z.unknown()) })
/** Just what sorting and sifting one person's credits needs; the rest is mapped as usual. */
const rawCredit = z.object({
  vote_count: num,
  popularity: num,
  job: str,
  genre_ids: z.array(z.number()).nullish(),
})

const rawGenres = z.object({ genres: z.array(z.object({ id: z.number(), name: z.string() })) })

const rawCredits = z
  .object({
    cast: z
      .array(z.object({ name: z.string(), character: str }))
      .nullish()
      .transform((v) => v ?? []),
    crew: z
      .array(z.object({ name: z.string(), job: str }))
      .nullish()
      .transform((v) => v ?? []),
  })
  .nullish()

const detailsBase = {
  genres: z.array(z.object({ id: z.number(), name: z.string() })).nullish(),
  production_countries: z.array(z.object({ iso_3166_1: z.string() })).nullish(),
  status: str,
  tagline: str,
  credits: rawCredits,
}
const rawMovieDetails = rawMovie.extend({ ...detailsBase, runtime: num })
const rawTvDetails = rawTv.extend({
  ...detailsBase,
  episode_run_time: z.array(z.number()).nullish(),
  /** Appended to the request for its episode lengths; absent when there's no season 1. */
  'season/1': z.object({ episodes: z.array(z.object({ runtime: num })).nullish() }).nullish(),
  number_of_seasons: num,
  number_of_episodes: num,
  next_episode_to_air: z
    .object({ season_number: z.number().int(), episode_number: z.number().int(), air_date: str })
    .nullish(),
  created_by: z.array(z.object({ name: z.string() })).nullish(),
  seasons: z
    .array(
      z.object({
        season_number: z.number().int(),
        name: str,
        episode_count: num,
        air_date: str,
      }),
    )
    .nullish(),
})

const rawSeason = z.object({
  season_number: z.number().int(),
  episodes: z.array(
    z.object({
      episode_number: z.number().int(),
      name: str,
      air_date: str,
      runtime: num,
      overview: str,
    }),
  ),
})

const rawConfiguration = z.object({
  images: z.object({
    secure_base_url: z.string(),
    poster_sizes: z.array(z.string()),
    backdrop_sizes: z.array(z.string()),
  }),
})
export type TmdbImages = z.infer<typeof rawConfiguration>['images']

/* ───────────────────────────── Mapping ────────────────────────────── */

/** The configured size closest to `wanted` (e.g. `w342`), falling back to `original`. */
export function pickSize(sizes: string[], wanted: string): string {
  if (sizes.includes(wanted)) return wanted
  const target = Number(wanted.slice(1))
  const widths = sizes
    .filter((s) => /^w\d+$/.test(s))
    .map((s) => Number(s.slice(1)))
    .sort((a, b) => a - b)
  const larger = widths.find((w) => w >= target)
  return larger ? `w${larger}` : 'original'
}

function image(images: TmdbImages, path: string | null | undefined, kind: 'poster' | 'backdrop') {
  if (!path) return null
  const size =
    kind === 'poster'
      ? pickSize(images.poster_sizes, 'w500')
      : pickSize(images.backdrop_sizes, 'w1280')
  return httpsOrNull(`${images.secure_base_url}${size}${path}`)
}

export interface TmdbMappingContext {
  images: TmdbImages
  genreNames: Map<number, string>
}

function common(raw: RawMovie | RawTv, ctx: TmdbMappingContext) {
  const genreIds = raw.genre_ids ?? []
  const language = cleanText(raw.original_language)
  return {
    provider: 'tmdb' as const,
    providerId: String(raw.id),
    overview: cleanText(raw.overview),
    originalLanguage: language,
    originCountries: raw.origin_country ?? [],
    genreIds,
    genres: genreIds.flatMap((id) => ctx.genreNames.get(id) ?? []),
    // TMDB has no anime flag: Japanese-language animation is the honest proxy.
    category:
      language === 'ja' && genreIds.includes(ANIMATION_GENRE)
        ? ('anime' as const)
        : ('general' as const),
    posterUrl: image(ctx.images, raw.poster_path, 'poster'),
    backdropUrl: image(ctx.images, raw.backdrop_path, 'backdrop'),
    score: raw.vote_count ? roundScore(raw.vote_average) : null,
    alternativeTitles: [],
    possibleDuplicateOf: [],
  }
}

export function mapTmdbMovie(raw: RawMovie, ctx: TmdbMappingContext): CatalogItem {
  const title = cleanText(raw.title) ?? cleanText(raw.original_title) ?? 'Untitled'
  const releaseDate = isoDate(raw.release_date)
  return {
    ...common(raw, ctx),
    key: catalogKey('tmdb', 'movie', String(raw.id)),
    providerMediaType: 'movie',
    kind: 'movie',
    title,
    originalTitle: distinctOriginal(title, cleanText(raw.original_title)),
    releaseDate,
    releaseYear: yearOf(releaseDate),
    episodeCount: null,
    externalUrl: `https://www.themoviedb.org/movie/${raw.id}`,
  }
}

export function mapTmdbTv(raw: RawTv, ctx: TmdbMappingContext): CatalogItem {
  const title = cleanText(raw.name) ?? cleanText(raw.original_name) ?? 'Untitled'
  const releaseDate = isoDate(raw.first_air_date)
  return {
    ...common(raw, ctx),
    key: catalogKey('tmdb', 'tv', String(raw.id)),
    providerMediaType: 'tv',
    kind: 'series',
    title,
    originalTitle: distinctOriginal(title, cleanText(raw.original_name)),
    releaseDate,
    releaseYear: yearOf(releaseDate),
    episodeCount: null,
    externalUrl: `https://www.themoviedb.org/tv/${raw.id}`,
  }
}

/** Maps one search/discover result, skipping people and malformed rows. */
export function mapTmdbResult(
  raw: unknown,
  fallbackType: 'movie' | 'tv',
  ctx: TmdbMappingContext,
): CatalogItem | null {
  const mediaType =
    typeof raw === 'object' && raw !== null && 'media_type' in raw ? raw.media_type : fallbackType
  if (mediaType === 'movie') {
    const parsed = rawMovie.safeParse(raw)
    return parsed.success ? mapTmdbMovie(parsed.data, ctx) : null
  }
  if (mediaType === 'tv') {
    const parsed = rawTv.safeParse(raw)
    return parsed.success ? mapTmdbTv(parsed.data, ctx) : null
  }
  return null
}

function credits(
  raw: z.infer<typeof rawCredits>,
  leaders: { name: string; role: string }[],
): CatalogDetails['credits'] {
  const cast = (raw?.cast ?? []).slice(0, 8).map((person) => ({
    name: person.name,
    role: cleanText(person.character) ?? 'Cast',
  }))
  return [...leaders, ...cast].slice(0, 12)
}

function countries(raw: {
  origin_country?: string[] | null
  production_countries?: { iso_3166_1: string }[] | null
}) {
  return raw.origin_country?.length
    ? raw.origin_country
    : (raw.production_countries ?? []).map((c) => c.iso_3166_1)
}

export function mapTmdbMovieDetails(
  raw: z.infer<typeof rawMovieDetails>,
  ctx: TmdbMappingContext,
): CatalogDetails {
  const genreIds = (raw.genres ?? []).map((g) => g.id)
  const item = mapTmdbMovie({ ...raw, genre_ids: genreIds }, ctx)
  const directors = (raw.credits?.crew ?? [])
    .filter((p) => p.job === 'Director')
    .map((p) => ({ name: p.name, role: 'Director' }))
  return {
    ...item,
    genres: (raw.genres ?? []).map((g) => g.name),
    originCountries: countries(raw),
    runtimeMinutes: raw.runtime ? Math.round(raw.runtime) : null,
    seasonCount: null,
    status: cleanText(raw.status),
    tagline: cleanText(raw.tagline),
    credits: credits(raw.credits, directors),
    seasons: [],
  }
}

/**
 * A typical episode's length in minutes. TMDB leaves its own figure empty for
 * most shows, so it comes from season 1: the middle value, because one long
 * finale (or the latest episode) would speak for a whole show.
 */
export function episodeLength(raw: {
  episode_run_time?: number[] | null
  'season/1'?: { episodes?: { runtime?: number | null }[] | null } | null
}): number | null {
  const stated = raw.episode_run_time?.[0]
  if (stated && stated > 0) return Math.round(stated)
  const lengths = (raw['season/1']?.episodes ?? [])
    .flatMap((e) => (e.runtime && e.runtime > 0 ? [e.runtime] : []))
    .sort((a, b) => a - b)
  const middle = lengths.length / 2
  const low = lengths[Math.ceil(middle) - 1]
  const high = lengths[Math.floor(middle)]
  return low === undefined || high === undefined ? null : Math.round((low + high) / 2)
}

/** The next episode TMDB has a date for, if any. */
export function nextAiring(raw: {
  next_episode_to_air?: {
    season_number: number
    episode_number: number
    air_date?: string | null
  } | null
}): CatalogDetails['nextEpisode'] {
  const next = raw.next_episode_to_air
  const airDate = isoDate(next?.air_date)
  return next && airDate
    ? { season: next.season_number, episode: next.episode_number, airDate }
    : null
}

export function mapTmdbTvDetails(
  raw: z.infer<typeof rawTvDetails>,
  ctx: TmdbMappingContext,
): CatalogDetails {
  const genreIds = (raw.genres ?? []).map((g) => g.id)
  const item = mapTmdbTv({ ...raw, genre_ids: genreIds }, ctx)
  return {
    ...item,
    genres: (raw.genres ?? []).map((g) => g.name),
    originCountries: countries(raw),
    episodeCount: raw.number_of_episodes ?? null,
    runtimeMinutes: episodeLength(raw),
    seasonCount: raw.number_of_seasons ?? null,
    status: cleanText(raw.status),
    tagline: cleanText(raw.tagline),
    credits: credits(
      raw.credits,
      (raw.created_by ?? []).map((p) => ({ name: p.name, role: 'Creator' })),
    ),
    seasons: (raw.seasons ?? []).map((s) => ({
      number: s.season_number,
      name: cleanText(s.name) ?? (s.season_number === 0 ? 'Specials' : `Season ${s.season_number}`),
      episodeCount: s.episode_count ?? null,
      airDate: isoDate(s.air_date),
    })),
    nextEpisode: nextAiring(raw),
  }
}

const words = (text: string) =>
  foldLetters(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)

/**
 * The people in a mixed search whose name holds every word typed, so "mohanlal" finds
 * Mohanlal but "dune" finds no one called Dune by chance. Only those known for something.
 */
export function mapTmdbPeople(
  results: unknown[],
  query: string,
  ctx: TmdbMappingContext,
): Person[] {
  const typed = words(query)
  return results
    .flatMap((raw) => {
      const person = rawPerson.safeParse(raw)
      if (!person.success || !person.data.known_for?.length) return []
      const name = words(person.data.name)
      if (!typed.every((w) => name.some((n) => n.startsWith(w)))) return []
      return [
        {
          id: String(person.data.id),
          name: person.data.name,
          role: cleanText(person.data.known_for_department),
          photoUrl: person.data.profile_path
            ? httpsOrNull(
                `${ctx.images.secure_base_url}${pickSize(ctx.images.poster_sizes, 'w185')}${person.data.profile_path}`,
              )
            : null,
        },
      ]
    })
    .slice(0, 4)
}

/** Talk, news and reality shows: guest spots, not part of anyone's work worth listing. */
const APPEARANCES = new Set([10763, 10764, 10767])
const PERSON_PAGE = 40

/** One person's acting and directing, best known first, a page at a time. */
export function mapTmdbCredits(
  credits: z.infer<typeof rawPersonCredits>,
  { kind, year, language }: PersonFilters,
  page: number,
  ctx: TmdbMappingContext,
): AdapterPage {
  const directed = credits.crew.filter((raw) => rawCredit.safeParse(raw).data?.job === 'Director')
  const ranked = [...credits.cast, ...directed]
    .flatMap((raw) => {
      const credit = rawCredit.safeParse(raw).data
      if (!credit || credit.genre_ids?.some((g) => APPEARANCES.has(g))) return []
      const item = mapTmdbResult(raw, 'movie', ctx)
      return item ? [{ item, votes: credit.vote_count ?? 0, buzz: credit.popularity ?? 0 }] : []
    })
    .sort((a, b) => b.votes - a.votes || b.buzz - a.buzz)
  const seen = new Set<string>()
  const items = ranked
    .map((r) => r.item)
    .filter((item) => (seen.has(item.key) ? false : (seen.add(item.key), true)))
    .filter(
      (item) =>
        (kind === 'all' || (kind === 'anime' ? item.category === 'anime' : item.kind === kind)) &&
        (year === undefined || item.releaseYear === year) &&
        (language === undefined || item.originalLanguage === language),
    )
  const start = (page - 1) * PERSON_PAGE
  return {
    items: items.slice(start, start + PERSON_PAGE),
    hasMore: start + PERSON_PAGE < items.length,
    upstream: [],
  }
}

/** How many "more like this" titles a page shows. */
const SIMILAR = 12

/**
 * A film's collection in release order (this film included, so its place shows), and
 * TMDB's recommendations minus anything already in that collection.
 */
export function mapTmdbRelated(
  self: string,
  collection: z.infer<typeof rawCollection> | null,
  recommendations: unknown[],
  type: 'movie' | 'tv',
  ctx: TmdbMappingContext,
): RelatedResponse {
  const parts = (collection?.parts ?? [])
    .flatMap((raw) => mapTmdbResult(raw, 'movie', ctx) ?? [])
    // Announced films without a date go last.
    .sort((a, b) => (a.releaseDate ?? '9999').localeCompare(b.releaseDate ?? '9999'))
  const inSeries = new Set([self, ...parts.map((p) => p.key)])
  return {
    series:
      parts.length > 1
        ? { name: cleanText(collection?.name), items: parts.map((p) => toRelated(p)) }
        : null,
    similar: recommendations
      .flatMap((raw) => mapTmdbResult(raw, type, ctx) ?? [])
      .filter((item) => !inSeries.has(item.key))
      .slice(0, SIMILAR)
      .map((item) => toRelated(item)),
  }
}

/* ───────────────────────────── Adapter ────────────────────────────── */

const SORTS: Record<'movie' | 'tv', Record<CatalogSort, string>> = {
  movie: {
    popularity: 'popularity.desc',
    release_date: 'primary_release_date.desc',
    title: 'title.asc',
    score: 'vote_average.desc',
  },
  tv: {
    popularity: 'popularity.desc',
    release_date: 'first_air_date.desc',
    title: 'name.asc',
    score: 'vote_average.desc',
  },
}

type Params = Record<string, string | number | boolean | undefined>

export interface TmdbOptions {
  token: string
  cached?: Cached
  http?: Omit<FetchJsonOptions, 'headers'>
}

export function createTmdbAdapter({ token, cached = noCache, http }: TmdbOptions): CatalogAdapter {
  async function get<T>(path: string, params: Params, schema: z.ZodType<T>): Promise<T> {
    const url = new URL(API + path)
    for (const [key, value] of Object.entries({ language: 'en-US', ...params })) {
      if (value !== undefined) url.searchParams.set(key, String(value))
    }
    const json = await fetchJson('tmdb', url, {
      ...http,
      headers: { Authorization: `Bearer ${token}` },
    })
    const parsed = schema.safeParse(json)
    if (!parsed.success)
      throw new ProviderError('tmdb', 'bad_response', 'TMDB sent an unexpected response')
    return parsed.data
  }

  const load = <T>(
    path: string,
    params: Params,
    schema: z.ZodType<T>,
    ttl: 'search' | 'details' | 'meta',
  ) => cached('tmdb', [path, params], ttl, () => get(path, params, schema))

  async function mappingContext(): Promise<TmdbMappingContext> {
    const [config, movieGenres, tvGenres] = await Promise.all([
      load('/configuration', {}, rawConfiguration, 'meta'),
      load('/genre/movie/list', {}, rawGenres, 'meta'),
      load('/genre/tv/list', {}, rawGenres, 'meta'),
    ])
    const genreNames = new Map<number, string>()
    for (const g of [...movieGenres.genres, ...tvGenres.genres]) genreNames.set(g.id, g.name)
    return { images: config.images, genreNames }
  }

  async function pageOf(
    path: string,
    params: Params,
    fallbackType: 'movie' | 'tv',
    upstream: FilterName[],
    keep: (item: CatalogItem) => boolean = () => true,
    query?: string,
  ): Promise<AdapterPage> {
    const [ctx, page] = await Promise.all([mappingContext(), load(path, params, rawPage, 'search')])
    const items = page.results
      .map((raw) => mapTmdbResult(raw, fallbackType, ctx))
      .filter((item): item is CatalogItem => item !== null && keep(item))
    return {
      items,
      hasMore: page.page < Math.min(page.total_pages, 500),
      upstream,
      // Only a mixed search lists people, and only its first page is worth asking.
      people: query && page.page === 1 ? mapTmdbPeople(page.results, query, ctx) : undefined,
    }
  }

  const isAnime = (item: CatalogItem) => item.category === 'anime'

  const movieRelated = (id: string) =>
    load(`/movie/${id}`, { append_to_response: 'recommendations' }, rawMovieRelated, 'details')

  /** Least votes for a described search's results, so obscure titles don't crowd it. */
  const DESCRIBED_FLOOR = { movie: 200, tv: 50, anime: 20 }

  /**
   * The discover filters for a described search ("teen drama"), merged with
   * genres the caller needs anyway (anime's Animation). Null when the
   * description doesn't apply to this kind of title, e.g. reality films.
   */
  function described(type: 'movie' | 'tv', p: BrowseParams, genres: number[], anime: boolean) {
    const f = discoverFilters(p.vibes ?? [], type)
    if (!f) return null
    const all = [...new Set([...genres, ...f.genres, ...(p.genre ? [p.genre] : [])])]
    const date = type === 'movie' ? 'primary_release_date' : 'first_air_date'
    return {
      // TMDB reads commas as "and" and pipes as "or", but can't mix them.
      with_genres:
        all.length > 0 ? all.join(',') : f.anyGenres.length > 0 ? f.anyGenres.join('|') : undefined,
      with_keywords: f.keywords.length > 0 ? f.keywords.join('|') : undefined,
      ...(f.years
        ? { [`${date}.gte`]: `${f.years[0]}-01-01`, [`${date}.lte`]: `${f.years[1]}-12-31` }
        : {}),
      'vote_count.gte': DESCRIBED_FLOOR[anime ? 'anime' : type],
    } satisfies Params
  }

  function discover(type: 'movie' | 'tv', p: BrowseParams, extra: Params = {}) {
    if (p.vibes?.length) {
      const genres = extra.with_genres ? [Number(extra.with_genres)] : []
      const filters = described(type, p, genres, genres.includes(ANIMATION_GENRE))
      if (!filters)
        return Promise.resolve<AdapterPage>({
          items: [],
          hasMore: false,
          upstream: ['year', 'language', 'genre'],
        })
      extra = { ...extra, ...filters }
    }
    const today = new Date().toISOString().slice(0, 10)
    const params: Params = {
      page: p.page,
      include_adult: false,
      sort_by: SORTS[type][p.sort],
      with_original_language: p.language,
      with_origin_country: p.country,
      with_genres: p.genre,
      // Keep unreleased and barely-rated titles out of date and score orderings.
      ...(p.sort === 'score' ? { 'vote_count.gte': 200 } : {}),
      ...(p.sort === 'release_date'
        ? { [type === 'movie' ? 'primary_release_date.lte' : 'first_air_date.lte']: today }
        : {}),
      [type === 'movie' ? 'primary_release_year' : 'first_air_date_year']: p.year,
      ...extra,
    }
    return pageOf(`/discover/${type}`, params, type, ['year', 'language', 'genre'])
  }

  return {
    provider: 'tmdb',

    search(p: SearchParams) {
      const base = { query: p.query, page: p.page, include_adult: false }
      if (p.kind === 'movie')
        return pageOf('/search/movie', { ...base, primary_release_year: p.year }, 'movie', ['year'])
      if (p.kind === 'series')
        return pageOf('/search/tv', { ...base, first_air_date_year: p.year }, 'tv', ['year'])
      return pageOf(
        '/search/multi',
        base,
        'movie',
        [],
        p.kind === 'anime' ? isAnime : undefined,
        p.kind === 'all' ? p.query : undefined,
      )
    },

    async browse(p: BrowseParams): Promise<AdapterPage | Skipped> {
      if (p.kind === 'movie') return discover('movie', p)
      if (p.kind === 'series') return discover('tv', p)
      if (p.kind === 'anime') {
        if (p.language && p.language !== 'ja')
          return { skipped: 'TMDB anime browsing covers Japanese titles only.' }
        return discover('tv', { ...p, language: 'ja' }, { with_genres: ANIMATION_GENRE })
      }
      // All: films and series side by side.
      const [movies, series] = await Promise.all([discover('movie', p), discover('tv', p)])
      const items: CatalogItem[] = []
      for (let i = 0; i < Math.max(movies.items.length, series.items.length); i++) {
        if (movies.items[i]) items.push(movies.items[i] as CatalogItem)
        if (series.items[i]) items.push(series.items[i] as CatalogItem)
      }
      return { items, hasMore: movies.hasMore || series.hasMore, upstream: movies.upstream }
    },

    async details(type: ProviderMediaType, id: string) {
      const ctx = await mappingContext()
      const params = { append_to_response: 'credits' }
      if (type === 'movie')
        return mapTmdbMovieDetails(
          await load(`/movie/${id}`, params, rawMovieDetails, 'details'),
          ctx,
        )
      if (type === 'tv')
        return mapTmdbTvDetails(
          await load(
            `/tv/${id}`,
            { append_to_response: 'credits,season/1' },
            rawTvDetails,
            'details',
          ),
          ctx,
        )
      throw new ProviderError('tmdb', 'not_found', 'Title not found')
    },

    async episodes(type: ProviderMediaType, id: string, season: number): Promise<EpisodesResponse> {
      if (type !== 'tv') throw new ProviderError('tmdb', 'not_found', 'Only series have episodes')
      const raw = await load(`/tv/${id}/season/${season}`, {}, rawSeason, 'details')
      return {
        season: raw.season_number,
        page: 1,
        hasMore: false,
        episodes: raw.episodes.map((e) => ({
          number: e.episode_number,
          title: cleanText(e.name),
          originalTitle: null,
          airDate: isoDate(e.air_date),
          runtimeMinutes: e.runtime ? Math.round(e.runtime) : null,
          overview: cleanText(e.overview),
          filler: false,
          recap: false,
        })),
      }
    },

    async person(id: string, only: PersonFilters, page: number) {
      const [ctx, credits] = await Promise.all([
        mappingContext(),
        load(`/person/${id}/combined_credits`, {}, rawPersonCredits, 'details'),
      ])
      return mapTmdbCredits(credits, only, page, ctx)
    },

    // Asks exactly what `related` asks, so the two share their cached answers.
    async recommendations(type: 'movie' | 'tv', id: string): Promise<CatalogItem[]> {
      const [ctx, results] = await Promise.all([
        mappingContext(),
        type === 'movie'
          ? movieRelated(id).then((raw) => raw.recommendations?.results ?? [])
          : load(`/tv/${id}/recommendations`, {}, rawRecommendations, 'details').then(
              (raw) => raw.results,
            ),
      ])
      return results.flatMap((raw) => mapTmdbResult(raw, type, ctx) ?? [])
    },

    async related(type: ProviderMediaType, id: string): Promise<RelatedResponse> {
      const ctx = await mappingContext()
      if (type === 'movie') {
        const raw = await movieRelated(id)
        const collection = raw.belongs_to_collection
          ? await load(`/collection/${raw.belongs_to_collection.id}`, {}, rawCollection, 'details')
          : null
        const recommended = raw.recommendations?.results ?? []
        return mapTmdbRelated(
          catalogKey('tmdb', 'movie', id),
          collection,
          recommended,
          'movie',
          ctx,
        )
      }
      if (type === 'tv') {
        const raw = await load(`/tv/${id}/recommendations`, {}, rawRecommendations, 'details')
        return mapTmdbRelated(catalogKey('tmdb', 'tv', id), null, raw.results, 'tv', ctx)
      }
      throw new ProviderError('tmdb', 'not_found', 'Title not found')
    },
  }
}

/** Languages, countries and genres for the filter controls. */
export async function loadTmdbMeta({
  token,
  cached = noCache,
  http,
}: TmdbOptions): Promise<MetaResponse> {
  const headers = { Authorization: `Bearer ${token}` }
  const get = (path: string) =>
    cached('tmdb', [path], 'meta', () =>
      fetchJson('tmdb', new URL(`${API}${path}?language=en-US`), { ...http, headers }),
    )
  const languages = z.array(z.object({ iso_639_1: z.string(), english_name: z.string() }))
  const countries = z.array(z.object({ iso_3166_1: z.string(), english_name: z.string() }))
  const [lang, country, movie, tv] = await Promise.all([
    get('/configuration/languages').then((j) => languages.parse(j)),
    get('/configuration/countries').then((j) => countries.parse(j)),
    get('/genre/movie/list').then((j) => rawGenres.parse(j)),
    get('/genre/tv/list').then((j) => rawGenres.parse(j)),
  ]).catch((error: unknown) => {
    if (error instanceof ProviderError) throw error
    throw new ProviderError('tmdb', 'bad_response', 'TMDB sent unexpected filter data')
  })
  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)
  return {
    languages: lang
      .filter((l) => /^[a-z]{2}$/.test(l.iso_639_1) && l.english_name && l.iso_639_1 !== 'xx')
      .map((l) => ({ code: l.iso_639_1, name: l.english_name }))
      .sort(byName),
    countries: country
      .filter((c) => /^[A-Z]{2}$/.test(c.iso_3166_1))
      .map((c) => ({ code: c.iso_3166_1, name: c.english_name }))
      .sort(byName),
    genres: { movie: movie.genres.sort(byName), series: tv.genres.sort(byName) },
  }
}
