/**
 * The catalogue contract shared by the Edge Functions and the web app.
 *
 * Request schemas validate what the browser sends; response schemas let the
 * browser validate what comes back. Nothing here mentions a provider's raw
 * response format: those stay inside the adapters (`tmdb.ts`, `tenrai.ts`).
 */
import { z } from 'zod'

// The site's security policy forbids eval, which zod would otherwise try.
z.config({ jitless: true })

export const PROVIDERS = ['tmdb', 'tenrai'] as const
export const providerSchema = z.enum(PROVIDERS)
export type Provider = z.infer<typeof providerSchema>

/** Provider-side media types we accept. TMDB: movie/tv. Tenrai: anime. */
export const providerMediaTypeSchema = z.enum(['movie', 'tv', 'anime'])
export type ProviderMediaType = z.infer<typeof providerMediaTypeSchema>

export const mediaKindSchema = z.enum(['movie', 'series'])
export const mediaCategorySchema = z.enum(['general', 'anime'])
export type CatalogKind = z.infer<typeof mediaKindSchema>
export type CatalogCategory = z.infer<typeof mediaCategorySchema>

/** The search page's type filter. Anime overlaps films and series. */
export const kindFilterSchema = z.enum(['all', 'movie', 'series', 'anime'])
export type KindFilter = z.infer<typeof kindFilterSchema>

export const sortSchema = z.enum(['popularity', 'release_date', 'title', 'score'])
export type CatalogSort = z.infer<typeof sortSchema>

const languageCode = z.string().regex(/^[a-z]{2,3}$/)
const countryCode = z.string().regex(/^[A-Z]{2}$/)
const yearSchema = z.number().int().min(1870).max(2100)
const pageSchema = z.number().int().min(1).max(50).default(1)
const providerId = z.string().regex(/^\d{1,12}$/)

/* ───────────────────────────── Requests ───────────────────────────── */

const sharedFilters = {
  kind: kindFilterSchema.default('all'),
  page: pageSchema,
  year: yearSchema.optional(),
  language: languageCode.optional(),
  /** TMDB genre id; only meaningful for the Films or Series filter. */
  genre: z.number().int().positive().optional(),
}

export const searchRequestSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('search'),
    query: z.string().trim().min(1).max(200),
    ...sharedFilters,
  }),
  z.object({
    mode: z.literal('browse'),
    ...sharedFilters,
    country: countryCode.optional(),
    sort: sortSchema.default('popularity'),
    /** A described search's phrases (see vibes.ts), e.g. ["teen-drama"]. */
    vibes: z
      .array(z.string().regex(/^[a-z0-9-]{1,40}$/))
      .max(8)
      .optional(),
    /** What was typed, so a title with exactly that name still comes first. */
    titled: z.string().trim().min(1).max(200).optional(),
  }),
  z.object({ mode: z.literal('meta') }),
  /** What to watch next, from the signed-in person's own library. */
  z.object({ mode: z.literal('recommended'), mix: z.boolean().optional() }),
  /** Titles for a collection or shelf: what fits its name, and what's like what's in it. */
  z.object({
    mode: z.literal('suggest'),
    kind: kindFilterSchema.default('all'),
    language: languageCode.optional(),
    vibes: z
      .array(z.string().regex(/^[a-z0-9-]{1,40}$/))
      .max(8)
      .optional(),
    seeds: z
      .array(z.object({ key: z.string().max(80), title: z.string().max(300) }))
      .max(20)
      .default([]),
    exclude: z.array(z.string().max(80)).max(500).default([]),
  }),
  /** Everything one person (TMDB) acted in or directed. */
  z.object({
    mode: z.literal('person'),
    personId: z.string().regex(/^\d{1,10}$/),
    kind: kindFilterSchema.default('all'),
    page: pageSchema,
    year: yearSchema.optional(),
    language: languageCode.optional(),
  }),
])
export type SearchRequest = z.input<typeof searchRequestSchema>
export type ParsedSearchRequest = z.output<typeof searchRequestSchema>

export const detailsRequestSchema = z.object({
  provider: providerSchema,
  providerMediaType: providerMediaTypeSchema,
  providerId,
  /** Omit for title details; set to fetch one season's episodes. */
  season: z.number().int().min(0).max(500).optional(),
  /** Episode page (Tenrai pages its episode lists). */
  page: pageSchema,
  /** Set instead of season for the titles around this one. */
  related: z.literal(true).optional(),
})
export type DetailsRequest = z.input<typeof detailsRequestSchema>

export const manualItemSchema = z.object({
  kind: mediaKindSchema,
  category: mediaCategorySchema,
  title: z.string().trim().min(1).max(300),
  originalTitle: z.string().trim().max(300).optional(),
  releaseYear: yearSchema.optional(),
  originalLanguage: languageCode.optional(),
  overview: z.string().trim().max(2000).optional(),
  episodeCount: z.number().int().min(1).max(10000).optional(),
  runtimeMinutes: z.number().int().min(1).max(1000).optional(),
})
export type ManualItem = z.infer<typeof manualItemSchema>

export const saveRequestSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('catalog'),
    provider: providerSchema,
    providerMediaType: providerMediaTypeSchema,
    providerId,
  }),
  z.object({ type: z.literal('manual'), item: manualItemSchema }),
])
export type SaveRequest = z.input<typeof saveRequestSchema>

/* ───────────────────────────── Responses ──────────────────────────── */

const httpsUrl = z.string().regex(/^https:\/\//)

export const catalogItemSchema = z.object({
  /** Stable route id: `${provider}-${providerMediaType}-${providerId}`. */
  key: z.string(),
  provider: providerSchema,
  providerId,
  providerMediaType: providerMediaTypeSchema,
  kind: mediaKindSchema,
  category: mediaCategorySchema,
  title: z.string(),
  originalTitle: z.string().nullable(),
  alternativeTitles: z.array(z.string()),
  overview: z.string().nullable(),
  releaseDate: z.string().nullable(),
  releaseYear: z.number().int().nullable(),
  originalLanguage: z.string().nullable(),
  originCountries: z.array(z.string()),
  genres: z.array(z.string()),
  genreIds: z.array(z.number().int()),
  posterUrl: httpsUrl.nullable(),
  backdropUrl: httpsUrl.nullable(),
  /** Provider score out of 10, when the provider has one. */
  score: z.number().nullable(),
  episodeCount: z.number().int().nullable(),
  externalUrl: httpsUrl.nullable(),
  /** Keys of results from another provider that look like the same work. Never merged. */
  possibleDuplicateOf: z.array(z.string()),
})
export type CatalogItem = z.infer<typeof catalogItemSchema>

export const providerStatusSchema = z.object({
  provider: providerSchema,
  status: z.enum(['ok', 'error', 'rate_limited', 'skipped', 'not_configured']),
  message: z.string().nullable(),
})
export type ProviderStatus = z.infer<typeof providerStatusSchema>

/** Someone whose name matched a search. */
export const personSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** What they're known for, e.g. "Acting". */
  role: z.string().nullable(),
  photoUrl: httpsUrl.nullable(),
})
export type Person = z.infer<typeof personSchema>

export const searchResponseSchema = z.object({
  results: z.array(catalogItemSchema),
  page: z.number().int(),
  hasMore: z.boolean(),
  providers: z.array(providerStatusSchema),
  /** Filters NoQueue applied to the returned results itself, not upstream. */
  localFilters: z.array(z.enum(['year', 'language', 'genre'])),
  /** People whose name matched, on a search's first page. */
  people: z.array(personSchema).default([]),
})
export type SearchResponse = z.infer<typeof searchResponseSchema>

const namedCode = z.object({ code: z.string(), name: z.string() })
const namedId = z.object({ id: z.number().int(), name: z.string() })

export const metaResponseSchema = z.object({
  languages: z.array(namedCode),
  countries: z.array(namedCode),
  genres: z.object({ movie: z.array(namedId), series: z.array(namedId) }),
})
export type MetaResponse = z.infer<typeof metaResponseSchema>

export const seasonSummarySchema = z.object({
  number: z.number().int(),
  name: z.string(),
  episodeCount: z.number().int().nullable(),
  airDate: z.string().nullable(),
})

export const catalogDetailsSchema = catalogItemSchema.extend({
  runtimeMinutes: z.number().int().nullable(),
  seasonCount: z.number().int().nullable(),
  /** Provider's own production/airing status, shown as-is. */
  status: z.string().nullable(),
  tagline: z.string().nullable(),
  credits: z.array(z.object({ name: z.string(), role: z.string() })),
  seasons: z.array(seasonSummarySchema),
  /** A show's next episode with a date, when its provider knows one. */
  nextEpisode: z
    .object({ season: z.number().int(), episode: z.number().int(), airDate: z.string() })
    .nullish(),
})
export type CatalogDetails = z.infer<typeof catalogDetailsSchema>

/** A title next to another one: just enough to show it and add it. */
export const relatedItemSchema = z.object({
  key: z.string(),
  provider: providerSchema,
  providerId,
  providerMediaType: providerMediaTypeSchema,
  /** Unknown for some anime picks, which arrive without a type. */
  kind: mediaKindSchema.nullable(),
  title: z.string(),
  releaseYear: z.number().int().nullable(),
  posterUrl: httpsUrl.nullable(),
  /** How it relates, e.g. "Sequel", when the catalogue says. */
  relation: z.string().nullable(),
})
export type RelatedItem = z.infer<typeof relatedItemSchema>

export const relatedResponseSchema = z.object({
  /** The films of a collection, or an anime's prequels, sequels and side stories. */
  series: z.object({ name: z.string().nullable(), items: z.array(relatedItemSchema) }).nullable(),
  /** What people who liked this one also liked. */
  similar: z.array(relatedItemSchema),
})
export type RelatedResponse = z.infer<typeof relatedResponseSchema>

/** A title someone might like next, and which of their titles point to it. */
export const recommendationSchema = z.object({
  item: relatedItemSchema,
  because: z.array(z.string()),
})
export type Recommendation = z.infer<typeof recommendationSchema>

export const recommendedResponseSchema = z.object({
  recommendations: z.array(recommendationSchema),
  /** How many of their titles were asked about; none means there's nothing to go on yet. */
  basedOn: z.number().int(),
})
export type RecommendedResponse = z.infer<typeof recommendedResponseSchema>

export const suggestResponseSchema = z.object({ suggestions: z.array(recommendationSchema) })
export type SuggestResponse = z.infer<typeof suggestResponseSchema>

export const episodeSchema = z.object({
  number: z.number().int(),
  title: z.string().nullable(),
  originalTitle: z.string().nullable(),
  airDate: z.string().nullable(),
  runtimeMinutes: z.number().int().nullable(),
  overview: z.string().nullable(),
  filler: z.boolean(),
  recap: z.boolean(),
})
export type CatalogEpisode = z.infer<typeof episodeSchema>

export const episodesResponseSchema = z.object({
  season: z.number().int(),
  episodes: z.array(episodeSchema),
  page: z.number().int(),
  hasMore: z.boolean(),
})
export type EpisodesResponse = z.infer<typeof episodesResponseSchema>

export const detailsResponseSchema = z.union([
  z.object({ details: catalogDetailsSchema }),
  z.object({ episodes: episodesResponseSchema }),
  z.object({ related: relatedResponseSchema }),
])

export const saveResponseSchema = z.object({
  mediaItemId: z.string().uuid(),
  created: z.boolean(),
})
export type SaveResponse = z.infer<typeof saveResponseSchema>

export const ERROR_CODES = [
  'unauthorized',
  'invalid_request',
  'method_not_allowed',
  'not_found',
  'rate_limited',
  'provider_unavailable',
  'not_configured',
  'internal',
] as const
export const errorResponseSchema = z.object({
  error: z.object({ code: z.enum(ERROR_CODES), message: z.string() }),
})
export type ErrorCode = (typeof ERROR_CODES)[number]

/** Route id for a catalogue result, e.g. `tmdb-movie-603`, `tenrai-anime-52991`. */
export function catalogKey(provider: Provider, type: ProviderMediaType, id: string) {
  return `${provider}-${type}-${id}`
}

export function parseCatalogKey(
  key: string,
): { provider: Provider; providerMediaType: ProviderMediaType; providerId: string } | null {
  const match = /^(tmdb|tenrai)-(movie|tv|anime)-(\d{1,12})$/.exec(key)
  if (!match) return null
  const [, provider, providerMediaType, id] = match
  if ((provider === 'tmdb') === (providerMediaType === 'anime')) return null
  return {
    provider: provider as Provider,
    providerMediaType: providerMediaType as ProviderMediaType,
    providerId: id as string,
  }
}
