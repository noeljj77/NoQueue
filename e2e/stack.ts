import { execSync } from 'node:child_process'

export interface Stack {
  url: string
  anonKey: string
  serviceKey: string
}

let cached: Stack | null = null

/**
 * Keys of the running local stack, read from the CLI at run time. Refuses
 * anything that isn't this machine, so tests can never touch real data.
 */
export function localStack(): Stack {
  if (cached) return cached
  let out: string
  try {
    out = execSync('npx supabase status -o json', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch {
    throw new Error('The local Supabase stack isn’t running. Start it with: npx supabase start')
  }
  const status = JSON.parse(out.slice(out.indexOf('{'))) as Record<string, string>
  const { API_URL: url, ANON_KEY: anonKey, SERVICE_ROLE_KEY: serviceKey } = status
  if (!url || !anonKey || !serviceKey) throw new Error('Unexpected output from supabase status')
  if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url))
    throw new Error(`Refusing to run end-to-end tests against ${url}`)
  cached = { url, anonKey, serviceKey }
  return cached
}
