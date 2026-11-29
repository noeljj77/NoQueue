import { z } from '@/lib/zod'

const settingsSchema = z.object({
  external: z.record(z.string(), z.boolean()).optional(),
})

let cached: Promise<boolean> | null = null

/**
 * Whether the Supabase project has the Google provider enabled, read from the
 * public auth settings endpoint. Cached for the page's lifetime.
 */
export function isGoogleEnabled(): Promise<boolean> {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) return Promise.resolve(false)
  cached ??= fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
    .then(async (response) => {
      if (!response.ok) throw new Error(`Auth settings returned ${response.status}`)
      const parsed = settingsSchema.parse(await response.json())
      return parsed.external?.google === true
    })
    .catch((error: unknown) => {
      cached = null
      throw error
    })
  return cached
}
