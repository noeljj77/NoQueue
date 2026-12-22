import type { CatalogItem, ProviderMediaType, Provider, SearchRequest } from '@catalog/contract'
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { requireSupabase } from '@/lib/supabase'
import type { EntryRow } from '@/features/library/entry'
import type { MediaSummary } from '@/types/media'
import {
  loadCatalogDetails,
  loadCatalogEpisodes,
  loadCatalogMeta,
  loadCatalogRelated,
  loadRecommended,
  searchCatalog,
} from './api'

export interface CatalogRef {
  provider: Provider
  providerMediaType: ProviderMediaType
  providerId: string
}

type SearchFilters = Exclude<SearchRequest, { mode: 'meta' | 'recommended' | 'suggest' }>

export const catalogKeys = {
  search: (filters: SearchFilters) => ['catalog', 'search', filters] as const,
  meta: ['catalog', 'meta'] as const,
  recommended: (userId: string | undefined) => ['catalog', 'recommended', userId] as const,
  details: (ref: CatalogRef) => ['catalog', 'details', ref] as const,
  episodes: (ref: CatalogRef, season: number) => ['catalog', 'episodes', ref, season] as const,
  related: (ref: CatalogRef) => ['catalog', 'related', ref] as const,
  entryForSource: (ref: CatalogRef) => ['library', 'by-source', ref] as const,
  mediaItem: (id: string) => ['media-item', id] as const,
}

/** UI shape for a catalogue result; `id` is the route key. */
export function toMediaSummary(item: CatalogItem): MediaSummary {
  return {
    id: item.key,
    title: item.title,
    originalTitle: item.originalTitle,
    originalLanguage: item.originalLanguage,
    releaseYear: item.releaseYear,
    kind: item.kind,
    category: item.category,
    posterUrl: item.posterUrl,
    backdropUrl: item.backdropUrl,
    overview: item.overview,
    genres: item.genres,
    episodeCount: item.episodeCount,
  }
}

/** Debounced input in, pages out. Changing filters cancels the in-flight request. */
export function useCatalogSearch(filters: SearchFilters) {
  return useInfiniteQuery({
    queryKey: catalogKeys.search(filters),
    queryFn: ({ pageParam, signal }) => searchCatalog({ ...filters, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore && last.page < 50 ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    // Kept a while after leaving, so Back returns to every page already scrolled through.
    gcTime: 30 * 60_000,
  })
}

export function useCatalogMeta() {
  return useQuery({
    queryKey: catalogKeys.meta,
    queryFn: ({ signal }) => loadCatalogMeta(signal),
    staleTime: 60 * 60_000,
  })
}

export function useCatalogDetails(ref: CatalogRef | null) {
  return useQuery({
    queryKey: ref ? catalogKeys.details(ref) : ['catalog', 'details', 'none'],
    enabled: !!ref,
    queryFn: ({ signal }) => loadCatalogDetails(ref as CatalogRef, signal),
    staleTime: 30 * 60_000,
  })
}

/** A title's series and what's like it. Asked for once, and never retried: it's extra. */
export function useCatalogRelated(ref: CatalogRef) {
  return useQuery({
    queryKey: catalogKeys.related(ref),
    queryFn: ({ signal }) => loadCatalogRelated(ref, signal),
    staleTime: 60 * 60_000,
    retry: false,
  })
}

/**
 * What to watch next. Titles added since drop out on screen, so it's asked for again
 * only now and then: each ask fans out to TMDB for up to twenty titles.
 */
export function useRecommended() {
  const { user } = useAuth()
  return useQuery({
    queryKey: catalogKeys.recommended(user?.id),
    enabled: !!user,
    queryFn: ({ signal }) => loadRecommended(signal),
    staleTime: 30 * 60_000,
    gcTime: 60 * 60_000,
    retry: false,
  })
}

/** Asks again from a different mix of liked titles, and shows that everywhere. */
export function useRefreshRecommended() {
  const { user } = useAuth()
  const client = useQueryClient()
  const queryKey = catalogKeys.recommended(user?.id)
  return useMutation({
    // An ordinary load finishing later would put the old ones back.
    onMutate: () => client.cancelQueries({ queryKey }),
    mutationFn: () => loadRecommended(undefined, true),
    onSuccess: (data) => client.setQueryData(queryKey, data),
  })
}

export function useCatalogEpisodes(ref: CatalogRef, season: number, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: catalogKeys.episodes(ref, season),
    enabled,
    queryFn: ({ pageParam, signal }) =>
      loadCatalogEpisodes({ ...ref, season, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    staleTime: 30 * 60_000,
  })
}

export interface LibraryMembership {
  mediaItemId: string | null
  entry: EntryRow | null
}

async function entryFor(userId: string, mediaItemId: string) {
  const { data, error } = await requireSupabase()
    .from('library_entries')
    .select('*')
    .eq('user_id', userId)
    .eq('media_item_id', mediaItemId)
    .maybeSingle()
  if (error) throw error
  return data
}

/** Whether a catalogue title is already in the signed-in user's library. */
export function useLibraryEntryForSource(ref: CatalogRef | null) {
  const { user } = useAuth()
  return useQuery({
    queryKey: ref ? catalogKeys.entryForSource(ref) : ['library', 'by-source', 'none'],
    enabled: !!ref && !!user,
    queryFn: async (): Promise<LibraryMembership> => {
      const source = ref as CatalogRef
      const { data, error } = await requireSupabase()
        .from('media_sources')
        .select('media_item_id')
        .eq('provider', source.provider)
        .eq('provider_item_id', source.providerId)
        .eq('provider_media_type', source.providerMediaType)
        .maybeSingle()
      if (error) throw error
      if (!data || !user) return { mediaItemId: null, entry: null }
      return { mediaItemId: data.media_item_id, entry: await entryFor(user.id, data.media_item_id) }
    },
  })
}

/** Named, not `*`: who added a title isn't readable. */
const ITEM_COLUMNS = `id, kind, category, title, original_title, overview, release_date, release_year,
  original_language, origin_countries, genres, poster_url, backdrop_url, runtime_minutes,
  known_season_count, known_episode_count, is_manual,
  media_sources(provider, provider_item_id, provider_media_type)`

/** A saved catalogue row (manual titles have no provider source). */
export function useMediaItem(id: string | null) {
  const { user } = useAuth()
  return useQuery({
    queryKey: id ? catalogKeys.mediaItem(id) : ['media-item', 'none'],
    enabled: !!id && !!user,
    queryFn: async () => {
      const db = requireSupabase()
      const { data, error } = await db
        .from('media_items')
        .select(ITEM_COLUMNS)
        .eq('id', id as string)
        .maybeSingle()
      if (error) throw error
      if (!data || !user) return null
      return { item: data, entry: await entryFor(user.id, data.id) }
    },
  })
}
