import { useCallback, useSyncExternalStore } from 'react'
import type { Visibility } from '@/types/media'

/**
 * User preferences. Stored on this device until sign-in is connected; Milestone 2
 * moves them to the `user_preferences` table with the same shape.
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

function read(): Preferences {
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

export function usePreferences() {
  const preferences = useSyncExternalStore(subscribe, read, () => defaults)

  const update = useCallback((patch: Partial<Preferences>) => {
    cache = { ...read(), ...patch }
    localStorage.setItem(KEY, JSON.stringify(cache))
    listeners.forEach((listener) => listener())
  }, [])

  return [preferences, update] as const
}
