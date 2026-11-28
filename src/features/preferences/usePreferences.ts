import { useCallback, useSyncExternalStore } from 'react'
import {
  useMyPreferences,
  useMyProfile,
  useUpdatePreferences,
  useUpdateProfile,
} from '@/features/account/queries'
import { useAuth } from '@/features/auth/AuthProvider'
import type { Visibility } from '@/types/media'

/**
 * User preferences. Signed in: `user_preferences` + `profiles.profile_visibility`
 * in Supabase. Sample-preview mode (no Supabase configured): this device only.
 */
export interface Preferences {
  ratingsEnabled: boolean
  defaultEntryVisibility: Visibility
  profileVisibility: 'private' | 'public'
}

const KEY = 'noqueue-preferences'
const defaults: Preferences = {
  ratingsEnabled: true,
  defaultEntryVisibility: 'private',
  profileVisibility: 'private',
}

const listeners = new Set<() => void>()
let cache: Preferences | null = null

function readLocal(): Preferences {
  if (cache) return cache
  try {
    const raw = localStorage.getItem(KEY)
    cache = raw ? { ...defaults, ...(JSON.parse(raw) as Partial<Preferences>) } : defaults
  } catch {
    cache = defaults
  }
  return cache
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Test hook: forget the in-memory copy of local preferences. */
export function resetLocalPreferencesCache() {
  cache = null
}

export function usePreferences() {
  const { user } = useAuth()
  const local = useSyncExternalStore(subscribe, readLocal, () => defaults)
  const prefsQuery = useMyPreferences()
  const profileQuery = useMyProfile()
  const updatePrefs = useUpdatePreferences()
  const updateProfile = useUpdateProfile()

  const remote: Preferences | null =
    user && prefsQuery.data && profileQuery.data
      ? {
          ratingsEnabled: prefsQuery.data.ratings_enabled,
          defaultEntryVisibility: prefsQuery.data.default_entry_visibility,
          profileVisibility: profileQuery.data.profile_visibility,
        }
      : null

  const update = useCallback(
    (patch: Partial<Preferences>) => {
      if (user) {
        const prefsPatch = {
          ...(patch.ratingsEnabled !== undefined && { ratings_enabled: patch.ratingsEnabled }),
          ...(patch.defaultEntryVisibility !== undefined && {
            default_entry_visibility: patch.defaultEntryVisibility,
          }),
        }
        if (Object.keys(prefsPatch).length > 0) updatePrefs.mutate(prefsPatch)
        if (patch.profileVisibility !== undefined) {
          updateProfile.mutate({ profile_visibility: patch.profileVisibility })
        }
        return
      }
      cache = { ...readLocal(), ...patch }
      localStorage.setItem(KEY, JSON.stringify(cache))
      listeners.forEach((listener) => listener())
    },
    [user, updatePrefs, updateProfile],
  )

  const preferences = user ? (remote ?? defaults) : local
  const loading = !!user && !remote
  return [preferences, update, { loading }] as const
}
