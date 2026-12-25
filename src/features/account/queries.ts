import { problem } from '@/lib/problem'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/AuthProvider'
import { requireSupabase } from '@/lib/supabase'
import type { Database } from '@/types/database'

export type ProfileRow = Database['public']['Tables']['profiles']['Row']
export type ProfileUpdate = Database['public']['Tables']['profiles']['Update']
export type PreferencesRow = Database['public']['Tables']['user_preferences']['Row']
export type PreferencesUpdate = Database['public']['Tables']['user_preferences']['Update']

export const accountKeys = {
  profile: (userId: string) => ['profile', userId] as const,
  preferences: (userId: string) => ['preferences', userId] as const,
}

/** The signed-in user's own profile (created by the signup trigger). */
export function useMyProfile() {
  const { user } = useAuth()
  return useQuery({
    queryKey: accountKeys.profile(user?.id ?? 'anon'),
    enabled: !!user,
    queryFn: async () => {
      if (!user) throw new Error('Not signed in')
      const { data, error } = await requireSupabase()
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single()
      if (error) throw error
      return data
    },
  })
}

export function useMyPreferences() {
  const { user } = useAuth()
  return useQuery({
    queryKey: accountKeys.preferences(user?.id ?? 'anon'),
    enabled: !!user,
    queryFn: async () => {
      if (!user) throw new Error('Not signed in')
      const { data, error } = await requireSupabase()
        .from('user_preferences')
        .select('*')
        .eq('user_id', user.id)
        .single()
      if (error) throw error
      return data
    },
  })
}

/** Optimistic update with rollback and an error toast. */
export function useUpdatePreferences() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const key = accountKeys.preferences(user?.id ?? 'anon')
  return useMutation({
    mutationFn: async (patch: PreferencesUpdate) => {
      if (!user) throw new Error('Not signed in')
      const { data, error } = await requireSupabase()
        .from('user_preferences')
        .update(patch)
        .eq('user_id', user.id)
        .select()
        .single()
      if (error) throw error
      return data
    },
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<PreferencesRow>(key)
      if (previous) queryClient.setQueryData<PreferencesRow>(key, { ...previous, ...patch })
      return { previous }
    },
    onError: (error, _patch, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
      toast.error('Couldn’t save that setting', { description: problem(error) })
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}

export function useUpdateProfile() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const key = accountKeys.profile(user?.id ?? 'anon')
  return useMutation({
    mutationFn: async (patch: ProfileUpdate) => {
      if (!user) throw new Error('Not signed in')
      const { data, error } = await requireSupabase()
        .from('profiles')
        .update(patch)
        .eq('id', user.id)
        .select()
        .single()
      if (error) throw error
      return data
    },
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<ProfileRow>(key)
      if (previous) queryClient.setQueryData<ProfileRow>(key, { ...previous, ...patch })
      return { previous }
    },
    onError: (error, _patch, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
      toast.error('Couldn’t save your profile', { description: problem(error) })
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}

/** Whether the signed-in user runs the site. */
export function useIsAdmin() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['admin', 'is', user?.id ?? 'anon'],
    enabled: !!user,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('is_admin')
      if (error) throw error
      return data
    },
  })
}
