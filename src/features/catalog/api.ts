import {
  detailsResponseSchema,
  errorResponseSchema,
  metaResponseSchema,
  recommendedResponseSchema,
  saveResponseSchema,
  searchResponseSchema,
  suggestResponseSchema,
  type CatalogDetails,
  type DetailsRequest,
  type EpisodesResponse,
  type RelatedResponse,
  type SaveRequest,
  type SearchRequest,
} from '@catalog/contract'
import { FunctionsHttpError } from '@supabase/supabase-js'
import type { z } from '@/lib/zod'
import { requireSupabase } from '@/lib/supabase'

export class CatalogError extends Error {
  readonly code: string
  constructor(message: string, code: string) {
    super(message)
    this.name = 'CatalogError'
    this.code = code
  }
}

/** Calls an Edge Function and validates the reply against the shared contract. */
async function invoke<T>(
  name: string,
  body: Record<string, unknown>,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
): Promise<T> {
  const { data, error } = await requireSupabase().functions.invoke(name, { body, signal })
  if (error) {
    if (signal?.aborted) throw signal.reason
    if (error instanceof FunctionsHttpError) {
      const payload: unknown = await (error.context as Response).json().catch(() => null)
      const parsed = errorResponseSchema.safeParse(payload)
      if (parsed.success) throw new CatalogError(parsed.data.error.message, parsed.data.error.code)
      throw new CatalogError('The catalogue is unavailable right now.', 'provider_unavailable')
    }
    throw new CatalogError('Couldn’t reach the catalogue. Check your connection.', 'network')
  }
  const parsed = schema.safeParse(data)
  if (!parsed.success)
    throw new CatalogError('The catalogue sent something unexpected.', 'internal')
  return parsed.data
}

export const searchCatalog = (request: SearchRequest, signal?: AbortSignal) =>
  invoke('catalog-search', request, searchResponseSchema, signal)

export const loadCatalogMeta = (signal?: AbortSignal) =>
  invoke('catalog-search', { mode: 'meta' }, metaResponseSchema, signal)

/** Titles for a collection or shelf: what fits its name and what's like what's in it. */
export const loadSuggestions = (
  request: Extract<SearchRequest, { mode: 'suggest' }>,
  signal?: AbortSignal,
) => invoke('catalog-search', request, suggestResponseSchema, signal)

/** What to watch next, from the signed-in person's library. */
export const loadRecommended = (signal?: AbortSignal, mix = false) =>
  invoke('catalog-search', { mode: 'recommended', mix }, recommendedResponseSchema, signal)

export async function loadCatalogDetails(
  request: Omit<DetailsRequest, 'season' | 'page'>,
  signal?: AbortSignal,
): Promise<CatalogDetails> {
  const result = await invoke('catalog-details', request, detailsResponseSchema, signal)
  if (!('details' in result))
    throw new CatalogError('The catalogue sent something unexpected.', 'internal')
  return result.details
}

export async function loadCatalogEpisodes(
  request: DetailsRequest & { season: number },
  signal?: AbortSignal,
): Promise<EpisodesResponse> {
  const result = await invoke('catalog-details', request, detailsResponseSchema, signal)
  if (!('episodes' in result))
    throw new CatalogError('The catalogue sent something unexpected.', 'internal')
  return result.episodes
}

export async function loadCatalogRelated(
  request: Omit<DetailsRequest, 'season' | 'page' | 'related'>,
  signal?: AbortSignal,
): Promise<RelatedResponse> {
  const result = await invoke(
    'catalog-details',
    { ...request, related: true },
    detailsResponseSchema,
    signal,
  )
  if (!('related' in result))
    throw new CatalogError('The catalogue sent something unexpected.', 'internal')
  return result.related
}

export const saveCatalogItem = (request: SaveRequest) =>
  invoke('save-catalog-item', request, saveResponseSchema)
