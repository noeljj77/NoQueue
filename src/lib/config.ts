/** True once the Supabase URL and anon key are set (see .env.example). */
export const isSupabaseConfigured = Boolean(
  import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY,
)

/** Where Google sends the user back after sign-in. */
export function authCallbackUrl(): string {
  return `${window.location.origin}/auth/callback`
}
