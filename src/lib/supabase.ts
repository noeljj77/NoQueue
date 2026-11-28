import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

/**
 * Browser client. Uses only the public URL and anon key; every query is
 * subject to Row Level Security. Null until the env vars are set, in which
 * case the app runs in sample-preview mode.
 */
export const supabase: SupabaseClient<Database> | null =
  url && anonKey
    ? createClient<Database>(url, anonKey, {
        auth: {
          flowType: 'pkce',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null

/** True when pointed at a local Supabase stack (enables the dev test-account form). */
export const isLocalSupabase =
  import.meta.env.DEV && !!url && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(url)

export function requireSupabase(): SupabaseClient<Database> {
  if (!supabase) throw new Error('Supabase is not configured. See docs/setup.md.')
  return supabase
}
