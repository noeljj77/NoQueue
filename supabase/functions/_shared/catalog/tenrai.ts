/**
 * Tenrai adapter (https://api.tenrai.org/documentation): an unofficial, beta
 * MyAnimeList catalogue API following the Jikan v4 schema. Optional: when it
 * fails, search carries on with TMDB. Public access needs no key; a
 * `TENRAI_SERVER_KEY` raises the rate limit. Raw shapes stay in this file.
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
  type BrowseParams,
  type CatalogAdapter,
  type Cached,
  type SearchParams,
  type Skipped,
} from './adapter.ts'
import {
  catalogKey,
  type CatalogDetails,
  type CatalogItem,
  type CatalogSort,
  type EpisodesResponse,
  type KindFilter,
  type ProviderMediaType,
  type RelatedItem,
  type RelatedResponse,
} from './contract.ts'
import { fetchJson, ProviderError, type FetchJsonOptions } from './http.ts'
import { foldLetters } from './letters.ts'

const API = 'https://api.tenrai.org/v1'
const str = z.string().nullish()
const num = z.number().nullish()
const named = z.array(z.object({ name: z.string() })).nullish()
const imageSet = z.object({ image_url: str, large_image_url: str }).partial().nullish()

const rawAnime = z.object({
  mal_id: z.number().int(),
  url: str,
  images: z.object({ jpg: imageSet, webp: imageSet }).partial().nullish(),
  title: z.string(),
  title_english: str,
  title_japanese: str,
  title_synonyms: z.array(z.string()).nullish(),
  type: str,
  episodes: num,
  status: str,
  aired: z.object({ from: str }).partial().nullish(),
  duration: str,
  score: num,
  synopsis: str,
  year: num,
  genres: named,
  themes: named,
  studios: named,
})
type RawAnime = z.infer<typeof rawAnime>

const rawPagination = z.object({ has_next_page: z.boolean().nullish() }).nullish()

const rawList = z.object({ data: z.array(z.unknown()), pagination: rawPagination })
const rawSingle = z.object({ data: z.unknown() })
const images = z.object({ jpg: imageSet, webp: imageSet }).partial().nullish()
const rawRelations = z.object({
  data: z.array(
    z.object({
      relation: z.string(),
      entry: z.array(
        z.object({
          mal_id: z.number().int(),
          type: str,
          name: z.string(),
          media_type: str,
          images,
        }),
      ),
    }),
  ),
})
const rawRecommendations = z.object({
  data: z.array(
    z.object({ entry: z.object({ mal_id: z.number().int(), title: z.string(), images }) }),
  ),
})
const rawEpisodes = z.object({
  data: z.array(
    z.object({
      mal_id: z.number().int(),
      title: str,
      title_japanese: str,
      aired: str,
      duration: num,
      synopsis: str,
      filler: z.boolean().nullish(),
      recap: z.boolean().nullish(),
    }),
  ),
  pagination: rawPagination,
})

/* ───────────────────────────── Mapping ────────────────────────────── */

const SERIES_TYPES = new Set(['tv', 'ona', 'ova', 'special', 'tv special'])

/** MAL format → our kind. Music videos, adverts and promos are not tracked. */
export function tenraiKind(type: string | null | undefined): 'movie' | 'series' | null {
  const t = type?.toLowerCase()
  if (t === 'movie') return 'movie'
  return t && SERIES_TYPES.has(t) ? 'series' : null
}

/** "24 min per ep", "1 hr 55 min" → minutes. */
export function parseDuration(value: string | null | undefined): number | null {
  if (!value) return null
  const hours = /(\d+)\s*hr/.exec(value)?.[1]
  const minutes = /(\d+)\s*min/.exec(value)?.[1]
  const total = Number(hours ?? 0) * 60 + Number(minutes ?? 0)
  return total > 0 ? total : null
}

export function mapTenraiAnime(raw: RawAnime): CatalogItem | null {
  const kind = tenraiKind(raw.type)
  if (!kind) return null
  const title = cleanText(raw.title_english) ?? raw.title
  const releaseDate = isoDate(raw.aired?.from)
  const alternatives = [raw.title, ...(raw.title_synonyms ?? [])]
    .map((t) => t.trim())
    .filter((t, i, all) => t && t !== title && all.indexOf(t) === i)
  const poster =
    raw.images?.webp?.large_image_url ??
    raw.images?.jpg?.large_image_url ??
    raw.images?.jpg?.image_url
  return {
    key: catalogKey('tenrai', 'anime', String(raw.mal_id)),
    provider: 'tenrai',
    providerId: String(raw.mal_id),
    providerMediaType: 'anime',
    kind,
    category: 'anime',
    title,
    originalTitle: distinctOriginal(title, cleanText(raw.title_japanese)),
    alternativeTitles: alternatives,
    overview: cleanText(raw.synopsis),
    releaseDate,
    releaseYear: raw.year ?? yearOf(releaseDate),
    originalLanguage: 'ja',
    originCountries: ['JP'],
    genres: [...(raw.genres ?? []), ...(raw.themes ?? [])].map((g) => g.name),
    // MAL genre ids are not TMDB's; leave empty so TMDB genre filters never match them by accident.
    genreIds: [],
    posterUrl: httpsOrNull(poster),
    backdropUrl: null,
    score: roundScore(raw.score),
    episodeCount: kind === 'series' ? (raw.episodes ?? null) : null,
    externalUrl: httpsOrNull(raw.url),
    possibleDuplicateOf: [],
  }
}

/** The story in order: what came before, what comes after, then the rest. */
const RELATION_ORDER = ['Prequel', 'Sequel', 'Parent Story', 'Side Story', 'Spin-Off']
const rank = (relation: string) => {
  const i = RELATION_ORDER.indexOf(relation)
  return i === -1 ? RELATION_ORDER.length : i
}

function related(
  id: number,
  title: string,
  pictures: z.infer<typeof images>,
  kind: RelatedItem['kind'],
  relation: string | null,
): RelatedItem {
  const poster =
    pictures?.webp?.large_image_url ?? pictures?.jpg?.large_image_url ?? pictures?.jpg?.image_url
  return {
    key: catalogKey('tenrai', 'anime', String(id)),
    provider: 'tenrai',
    providerId: String(id),
    providerMediaType: 'anime',
    kind,
    title,
    releaseYear: null,
    posterUrl: httpsOrNull(poster),
    relation,
  }
}

/** Prequels, sequels and side stories (anime only: MAL relates manga too), and picks like it. */
export function mapTenraiRelated(
  relations: z.infer<typeof rawRelations>,
  recommendations: z.infer<typeof rawRecommendations>,
): RelatedResponse {
  const series = [...relations.data]
    .sort((a, b) => rank(a.relation) - rank(b.relation))
    .flatMap(({ relation, entry }) =>
      entry.flatMap((e) => {
        if (e.type !== 'anime') return []
        const kind = tenraiKind(e.media_type)
        // Music videos and adverts are listed as relations too.
        if (e.media_type && !kind) return []
        return [related(e.mal_id, e.name, e.images, kind, relation)]
      }),
    )
  const inSeries = new Set(series.map((s) => s.key))
  return {
    series: series.length > 0 ? { name: null, items: series } : null,
    similar: recommendations.data
      .map(({ entry }) => related(entry.mal_id, entry.title, entry.images, null, null))
      .filter((item) => !inSeries.has(item.key))
      .slice(0, 12),
  }
}

export function mapTenraiDetails(raw: RawAnime): CatalogDetails | null {
  const item = mapTenraiAnime(raw)
  if (!item) return null
  return {
    ...item,
    runtimeMinutes: parseDuration(raw.duration),
    // MAL lists each season as its own entry, so there's one "season" per title.
    seasonCount: null,
    status: cleanText(raw.status),
    tagline: null,
    credits: (raw.studios ?? []).map((s) => ({ name: s.name, role: 'Studio' })),
    seasons:
      item.kind === 'series'
        ? [
            {
              number: 1,
              name: 'Episodes',
              episodeCount: item.episodeCount,
              airDate: item.releaseDate,
            },
          ]
        : [],
  }
}

/* ───────────────────────────── Adapter ────────────────────────────── */

const ORDER: Record<CatalogSort, [string, 'asc' | 'desc']> = {
  popularity: ['members', 'desc'],
  release_date: ['start_date', 'desc'],
  title: ['title', 'asc'],
  score: ['score', 'desc'],
}

function typeFilter(kind: KindFilter): Record<string, string> {
  if (kind === 'movie') return { type: 'movie' }
  if (kind === 'series') return { type: 'tv,ona,ova,special,tv_special' }
  return { type_exclude: 'music,cm,pv' }
}

export interface TenraiOptions {
  serverKey?: string
  cached?: Cached
  http?: Omit<FetchJsonOptions, 'headers'>
}

export function createTenraiAdapter({
  serverKey,
  cached = noCache,
  http,
}: TenraiOptions = {}): CatalogAdapter {
  const headers: Record<string, string> = serverKey ? { 'X-Server-Key': serverKey } : {}

  async function get<T>(
    path: string,
    params: Record<string, string | number | undefined>,
    schema: z.ZodType<T>,
    ttl: 'search' | 'details',
  ): Promise<T> {
    return cached('tenrai', [path, params], ttl, async () => {
      const url = new URL(API + path)
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined) url.searchParams.set(key, String(value))
      }
      const parsed = schema.safeParse(await fetchJson('tenrai', url, { ...http, headers }))
      if (!parsed.success)
        throw new ProviderError('tenrai', 'bad_response', 'Tenrai sent an unexpected response')
      return parsed.data
    })
  }

  function unsupported(p: Pick<SearchParams, 'language' | 'genre'>): Skipped | null {
    if (p.language && p.language !== 'ja') return { skipped: 'Tenrai lists Japanese anime only.' }
    if (p.genre) return { skipped: 'Genre filters use TMDB genres, which Tenrai doesn’t share.' }
    return null
  }

  async function list(params: Record<string, string | number | undefined>): Promise<AdapterPage> {
    const page = await get('/anime', { sfw: 'true', ...params }, rawList, 'search')
    const items = page.data.flatMap((raw) => {
      const parsed = rawAnime.safeParse(raw)
      const item = parsed.success ? mapTenraiAnime(parsed.data) : null
      return item ? [item] : []
    })
    return {
      items,
      hasMore: page.pagination?.has_next_page ?? false,
      upstream: params.year !== undefined ? ['year', 'language'] : ['language'],
    }
  }

  return {
    provider: 'tenrai',

    async search(p: SearchParams) {
      const skip = unsupported(p)
      if (skip) return skip
      return list({
        // Tenrai drops accents itself but not letters like ı, so "Kış" finds nothing.
        q: foldLetters(p.query),
        page: p.page,
        // A supplement in mixed results; the main source on the Anime filter.
        limit: p.kind === 'anime' ? 20 : 10,
        year: p.year,
        ...typeFilter(p.kind),
      })
    },

    async browse(p: BrowseParams) {
      if (p.kind !== 'anime') return { skipped: 'Tenrai is used for anime only.' }
      if (p.vibes?.length)
        return { skipped: 'Searches by description use TMDB, so these are TMDB’s anime.' }
      const skip = unsupported(p)
      if (skip) return skip
      if (p.country && p.country !== 'JP') return { skipped: 'Tenrai lists Japanese anime only.' }
      const [orderBy, sort] = ORDER[p.sort]
      return list({
        page: p.page,
        limit: 20,
        year: p.year,
        order_by: orderBy,
        sort,
        // Unreleased titles have no start date or score yet.
        ...(p.sort === 'release_date' || p.sort === 'score' ? { nulls: 'exclude' } : {}),
        ...typeFilter('anime'),
      })
    },

    async details(type: ProviderMediaType, id: string) {
      if (type !== 'anime') throw new ProviderError('tenrai', 'not_found', 'Title not found')
      const raw = await get(`/anime/${id}`, {}, rawSingle, 'details')
      const parsed = rawAnime.safeParse(raw.data)
      const details = parsed.success ? mapTenraiDetails(parsed.data) : null
      if (!details) throw new ProviderError('tenrai', 'not_found', 'Title not found')
      return details
    },

    async episodes(
      type: ProviderMediaType,
      id: string,
      _season: number,
      page: number,
    ): Promise<EpisodesResponse> {
      if (type !== 'anime') throw new ProviderError('tenrai', 'not_found', 'Title not found')
      const raw = await get(`/anime/${id}/episodes`, { page }, rawEpisodes, 'details')
      return {
        season: 1,
        page,
        hasMore: raw.pagination?.has_next_page ?? false,
        episodes: raw.data.map((e) => ({
          number: e.mal_id,
          title: cleanText(e.title),
          originalTitle: cleanText(e.title_japanese),
          airDate: isoDate(e.aired),
          runtimeMinutes: e.duration ? Math.round(e.duration / 60) : null,
          overview: cleanText(e.synopsis),
          filler: e.filler ?? false,
          recap: e.recap ?? false,
        })),
      }
    },

    async related(type: ProviderMediaType, id: string) {
      if (type !== 'anime') throw new ProviderError('tenrai', 'not_found', 'Title not found')
      // One after the other: Tenrai's rate limit is tight.
      const relations = await get(`/anime/${id}/relations`, {}, rawRelations, 'details')
      const picks = await get(`/anime/${id}/recommendations`, {}, rawRecommendations, 'details')
      return mapTenraiRelated(relations, picks)
    },
  }
}
