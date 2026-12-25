import { isUuid } from '@/lib/uuid'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import {
  COLLECTION_COLUMNS,
  invalidateSocial,
  toCollection,
  type CollectionLoaded,
} from '@/features/social/queries'
import { requireSupabase } from '@/lib/supabase'
import type { Visibility } from '@/types/media'

export const collectionKeys = {
  mine: (userId: string) => ['collections', 'mine', userId] as const,
  one: (id: string) => ['collections', 'one', id] as const,
}

/** The signed-in user's collections, in their order, with items. */
export function useMyCollections() {
  const { user } = useAuth()
  return useQuery({
    queryKey: collectionKeys.mine(user?.id ?? 'anon'),
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('custom_collections')
        .select(COLLECTION_COLUMNS)
        .eq('user_id', user?.id ?? '')
        .order('position')
      if (error) throw error
      return (data as unknown as CollectionLoaded[]).map(toCollection)
    },
  })
}

/** One collection as RLS lets this viewer see it, plus its owner's public card. */
export function useCollection(id: string) {
  return useQuery({
    queryKey: collectionKeys.one(id),
    enabled: id.length > 0,
    queryFn: async () => {
      if (!isUuid(id)) return null
      const db = requireSupabase()
      const { data, error } = await db
        .from('custom_collections')
        .select(COLLECTION_COLUMNS)
        .eq('id', id)
        .maybeSingle()
      if (error) throw error
      if (!data) return null
      const row = data as unknown as CollectionLoaded
      const { data: owner } = await db
        .from('profiles')
        .select('id, username, display_name, avatar_url')
        .eq('id', row.user_id)
        .maybeSingle()
      return { ...toCollection(row), ownerId: row.user_id, owner }
    },
  })
}

function useInvalidate() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['collections'] }),
      invalidateSocial(queryClient),
    ])
}

export interface CollectionFields {
  name: string
  description: string | null
  emoji: string | null
  visibility: Visibility
}

export function useSaveCollection() {
  const { user } = useAuth()
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({
      id,
      fields,
      cover,
    }: {
      id: string | null
      fields: CollectionFields
      /** A title in the collection, null for the collage; omit to leave it alone. */
      cover?: string | null
    }) => {
      if (!user) throw new Error('Sign in first')
      const db = requireSupabase()
      if (id) {
        const { error } = await db.from('custom_collections').update(fields).eq('id', id)
        if (error) throw error
        if (cover !== undefined) {
          const { error: coverError } = await db.rpc('set_collection_cover', {
            target_collection: id,
            ...(cover && { media_id: cover }),
          })
          if (coverError) throw coverError
        }
        return id
      }
      const { data, error } = await db
        .from('custom_collections')
        .insert({ ...fields, user_id: user.id })
        .select('id')
        .single()
      if (error) throw error
      return data.id
    },
    onSettled: invalidate,
  })
}

export function useDeleteCollection() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await requireSupabase().from('custom_collections').delete().eq('id', id)
      if (error) throw error
    },
    onSettled: invalidate,
  })
}

/** Adds or removes one title. Adding goes to the end (database trigger). */
export function useToggleCollectionItem() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({
      collectionId,
      mediaItemId,
      add,
    }: {
      collectionId: string
      mediaItemId: string
      add: boolean
    }) => {
      const db = requireSupabase()
      if (add) {
        const { error } = await db
          .from('collection_items')
          .insert({ collection_id: collectionId, media_item_id: mediaItemId })
        if (error && error.code !== '23505') throw error
      } else {
        const { error } = await db
          .from('collection_items')
          .delete()
          .eq('collection_id', collectionId)
          .eq('media_item_id', mediaItemId)
        if (error) throw error
      }
    },
    onSettled: invalidate,
  })
}

/** Several titles into a collection in one request, in the order given. Any already there are skipped. */
export function useAddCollectionItems() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({
      collectionId,
      mediaItemIds,
    }: {
      collectionId: string
      mediaItemIds: string[]
    }) => {
      const { error } = await requireSupabase()
        .from('collection_items')
        .upsert(
          mediaItemIds.map((id) => ({ collection_id: collectionId, media_item_id: id })),
          { onConflict: 'collection_id,media_item_id', ignoreDuplicates: true },
        )
      if (error) throw error
    },
    onSettled: invalidate,
  })
}

export function useReorderCollectionItems() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({
      collectionId,
      mediaIds,
    }: {
      collectionId: string
      mediaIds: string[]
    }) => {
      const { error } = await requireSupabase().rpc('reorder_collection_items', {
        target_collection: collectionId,
        media_ids: mediaIds,
      })
      if (error) throw error
    },
    onSettled: invalidate,
  })
}

export function useReorderCollections() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await requireSupabase().rpc('reorder_collections', { collection_ids: ids })
      if (error) throw error
    },
    onSettled: invalidate,
  })
}
