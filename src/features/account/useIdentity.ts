import { useMyProfile } from '@/features/account/queries'
import { useAuth } from '@/features/auth/AuthProvider'
import { sampleProfile } from '@/dev/fixtures'

export interface Identity {
  displayName: string
  username: string
  avatarUrl: string | null
  /** True when showing the sample persona (no Supabase configured). */
  isSample: boolean
}

/** Who the shell shows: the signed-in profile, or the sample persona in preview mode. */
export function useIdentity(): Identity | null {
  const { configured, user } = useAuth()
  const profile = useMyProfile()

  if (!configured) {
    return {
      displayName: sampleProfile.displayName,
      username: sampleProfile.username,
      avatarUrl: null,
      isSample: true,
    }
  }
  if (!user || !profile.data) return null
  return {
    displayName: profile.data.display_name,
    username: profile.data.username,
    avatarUrl: profile.data.avatar_url,
    isSample: false,
  }
}
