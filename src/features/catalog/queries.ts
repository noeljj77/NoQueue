import type {
  CatalogItem,
  ProviderMediaType,
  Provider,
  SaveRequest,
  SearchRequest,
} from '@catalog/contract'
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { requireSupabase } from '@/lib/supabase'
import type { LibraryStatus, MediaSummary } from '@/types/media'
import {
  loadCatalogDetails,
  loadCatalogEpisodes,
  loadCatalogMeta,
  saveCatalogItem,
  searchCatalog,
} from './api'

export interface CatalogRef {
  provider: Provider
  providerMediaType: ProviderMediaType
  providerId: string
}

type SearchFilters = Exclude<SearchRequest, { mode: 'meta' }>

export const catalogKeys = {
  search: (filters: SearchFilters) => ['catalog', 'search', filters] as const,
  meta: ['catalog', 'meta'] as const,
  details: (ref: CatalogRef) => ['catalog', 'details', ref] as const,
  episodes: (ref: CatalogRef, season: number) => ['catalog', 'episodes', ref, season] as const,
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
  entry: { id: string; status: LibraryStatus } | null
}

async function entryFor(userId: string, mediaItemId: string) {
  const { data, error } = await requireSupabase()
    .from('library_entries')
    .select('id, status')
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
        .select('*, media_sources(provider, provider_item_id, provider_media_type)')
        .eq('id', id as string)
        .maybeSingle()
      if (error) throw error
      if (!data || !user) return null
      return { item: data, entry: await entryFor(user.id, data.id) }
    },
  })
}

/**
 * Saves the title to the shared catalogue (server-side), then adds it to the
 * user's library as Planned with their default visibility.
 */
export function useAddToLibrary() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (request: SaveRequest | { type: 'existing'; mediaItemId: string }) => {
      if (!user) throw new Error('Sign in to add titles')
      const db = requireSupabase()
      const { mediaItemId } = request.type === 'existing' ? request : await saveCatalogItem(request)
      const { data: prefs, error: prefsError } = await db
        .from('user_preferences')
        .select('default_entry_visibility')
        .eq('user_id', user.id)
        .single()
      if (prefsError) throw prefsError
      const { error } = await db.from('library_entries').upsert(
        {
          user_id: user.id,
          media_item_id: mediaItemId,
          status: 'planned',
          visibility: prefs.default_entry_visibility,
        },
        { onConflict: 'user_id,media_item_id', ignoreDuplicates: true },
      )
      if (error) throw error
      return { mediaItemId }
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['library'] }),
        queryClient.invalidateQueries({ queryKey: ['media-item'] }),
      ]),
  })
}
