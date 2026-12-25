import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useMyProfile } from '@/features/account/queries'
import { canBeUsername, tidyUsername } from '@/features/account/username'
import { useAuth } from '@/features/auth/AuthProvider'
import { refreshEntries } from '@/lib/refreshEntries'
import { requireSupabase } from '@/lib/supabase'
import { readShowcase, writeShelves, type ShelfOf, type Showcase } from './showcase'

/** The viewer is part of the key: signing in or out changes what's shown. */
const key = (username: string, viewer: string | undefined) =>
  ['showcase', username.toLowerCase(), viewer ?? 'anon'] as const

/** A showcase as whoever is asking may see it. Works signed out. */
export function useShowcase(asked: string) {
  const { ready, user } = useAuth()
  const username = tidyUsername(asked)
  return useQuery({
    queryKey: key(username, user?.id),
    enabled: ready && username.length > 0,
    queryFn: async () => {
      if (!canBeUsername(username)) return null
      const { data, error } = await requireSupabase().rpc('get_showcase', {
        target_username: username,
      })
      if (error) throw error
      return readShowcase(data)
    },
  })
}

export function useMyShowcase() {
  const profile = useMyProfile()
  return useShowcase(profile.data?.username ?? '')
}

export async function saveShelves(shelves: ShelfOf[]) {
  const { error } = await requireSupabase().rpc('save_showcase', { shelves: writeShelves(shelves) })
  if (error) throw error
}

/** Keeps the cached copy in step with what was just saved. */
export function rememberShelves(
  queryClient: QueryClient,
  username: string,
  displayName: string,
  userId: string,
  shelves: ShelfOf[],
) {
  queryClient.setQueryData<Showcase | null>(key(username, userId), (old) => ({
    username,
    displayName,
    linkEnabled: old?.linkEnabled ?? false,
    shelves,
  }))
}

export function useSetShowcaseLink() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (enabled: boolean) => {
      if (!user) throw new Error('Sign in first')
      const { error } = await requireSupabase()
        .from('showcases')
        .update({ link_enabled: enabled })
        .eq('user_id', user.id)
        .select('user_id')
        .single()
      if (error) throw error
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['showcase'] }),
  })
}

export function useMakePublic() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (entries: string[]) => {
      if (!user) throw new Error('Sign in first')
      const { error } = await requireSupabase()
        .from('library_entries')
        .update({ visibility: 'public' })
        .eq('user_id', user.id)
        .in('id', entries)
      if (error) throw error
    },
    onSettled: () => refreshEntries(queryClient),
  })
}
