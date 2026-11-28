import { useQuery } from '@tanstack/react-query'
import { requireSupabase } from '@/lib/supabase'

/**
 * A profile by username, as RLS allows the viewer to see it. Returns null when
 * it doesn't exist or isn't visible (private, or blocked) — the two cases are
 * deliberately indistinguishable.
 */
export function useProfileByUsername(username: string) {
  return useQuery({
    queryKey: ['profile-by-username', username.toLowerCase()],
    enabled: username.length > 0,
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('profiles')
        .select('*')
        .eq('username', username.toLowerCase())
        .maybeSingle()
      if (error) throw error
      return data
    },
  })
}
