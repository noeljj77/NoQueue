/**
 * Deno-only helpers for the Edge Functions: env, CORS, stable JSON/error
 * responses, auth, the service-role client and the catalog_cache.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Cached, TtlKind } from './catalog/adapter.ts'
import type { ErrorCode } from './catalog/contract.ts'
import { ProviderError } from './catalog/http.ts'
import { createTenraiAdapter } from './catalog/tenrai.ts'
import { createTmdbAdapter } from './catalog/tmdb.ts'
import type { Adapters } from './catalog/search.ts'

export const env = (name: string): string | undefined => Deno.env.get(name)?.trim() || undefined

function minutes(name: string, fallback: number): number {
  const value = Number(env(name))
  return Number.isFinite(value) && value > 0 ? value : fallback
}

/** Cache lifetimes in minutes; override with Edge Function secrets. */
export const TTL: Record<TtlKind, number> = {
  search: minutes('CATALOG_SEARCH_TTL_MINUTES', 30),
  details: minutes('CATALOG_DETAILS_TTL_MINUTES', 720),
  meta: minutes('CATALOG_META_TTL_MINUTES', 1440),
}

// Auth is a bearer token, not a cookie, so any origin is safe to allow.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message)
  }
}

function errorResponse(error: unknown): Response {
  if (error instanceof HttpError)
    return json({ error: { code: error.code, message: error.message } }, error.status)
  if (error instanceof ProviderError) {
    const [status, code]: [number, ErrorCode] =
      error.code === 'not_found'
        ? [404, 'not_found']
        : error.code === 'rate_limited'
          ? [429, 'rate_limited']
          : [502, 'provider_unavailable']
    return json({ error: { code, message: error.message } }, status)
  }
  console.error('[catalog] unhandled error:', error instanceof Error ? error.message : error)
  return json({ error: { code: 'internal', message: 'Something went wrong' } }, 500)
}

let adminClient: SupabaseClient | null = null

/** Service-role client. Server-side only; bypasses RLS. */
export function admin(): SupabaseClient {
  if (adminClient) return adminClient
  const url = env('SUPABASE_URL')
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key)
    throw new HttpError(500, 'not_configured', 'Server is missing Supabase settings')
  adminClient = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  return adminClient
}

/** The signed-in user's id, from the `Authorization: Bearer <access token>` header. */
export async function requireUser(req: Request): Promise<string> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) throw new HttpError(401, 'unauthorized', 'Sign in to search the catalogue')
  const { data, error } = await admin().auth.getUser(token)
  if (error || !data.user)
    throw new HttpError(401, 'unauthorized', 'Your session has expired. Sign in again.')
  return data.user.id
}

export interface Limit {
  /** Counted separately for each name. */
  name: string
  perMinute: number
  perDay: number
}

/** Everyone shares the providers' allowance, so each person has a share of it. */
async function enforce(limit: Limit, userId: string) {
  const { data, error } = await admin().rpc('take_catalog_quota', {
    target: userId,
    bucket_name: limit.name,
    per_minute: limit.perMinute,
    per_day: limit.perDay,
  })
  // A counter that can't be read shouldn't close the site.
  if (error) console.warn('[limits]', error.message)
  else if (data === false)
    throw new HttpError(
      429,
      'rate_limited',
      'That’s a lot in a short time. Wait a minute and try again.',
    )
}

/** POST-only handler wrapper with CORS, auth, a limit per person and a stable error shape. */
export function serve(
  limit: Limit,
  handler: (req: Request, body: unknown, userId: string) => Promise<unknown>,
) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
    try {
      if (req.method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Use POST')
      const userId = await requireUser(req)
      await enforce(limit, userId)
      let body: unknown
      try {
        body = await req.json()
      } catch {
        throw new HttpError(400, 'invalid_request', 'Body must be JSON')
      }
      return json(await handler(req, body, userId))
    } catch (error) {
      return errorResponse(error)
    }
  })
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** catalog_cache-backed memo. Cache trouble is logged and never fails a request. */
export const dbCached: Cached = async (provider, parts, ttl, load) => {
  // Bumped when what's stored gains a field, so older entries aren't served without it.
  const key = `v2:${provider}:${ttl}:${await sha256(JSON.stringify(parts))}`
  const db = admin()
  try {
    const { data } = await db
      .from('catalog_cache')
      .select('response')
      .eq('cache_key', key)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle()
    if (data) return data.response as Awaited<ReturnType<typeof load>>
  } catch (error) {
    console.warn('[catalog] cache read failed:', error instanceof Error ? error.message : error)
  }

  const value = await load()
  const expiresAt = new Date(Date.now() + TTL[ttl] * 60_000).toISOString()
  const { error } = await db
    .from('catalog_cache')
    .upsert({ cache_key: key, provider, response: value, expires_at: expiresAt })
  if (error) console.warn('[catalog] cache write failed:', error.message)
  // Occasionally sweep expired rows so the table stays small.
  if (Math.random() < 0.02) {
    const { error: sweepError } = await db
      .from('catalog_cache')
      .delete()
      .lt('expires_at', new Date().toISOString())
    if (sweepError) console.warn('[catalog] cache sweep failed:', sweepError.message)
  }
  return value
}

export function adapters(): Adapters {
  const token = env('TMDB_READ_ACCESS_TOKEN')
  return {
    tmdb: token ? createTmdbAdapter({ token, cached: dbCached }) : null,
    tenrai:
      env('TENRAI_DISABLED') === 'true'
        ? null
        : createTenraiAdapter({ serverKey: env('TENRAI_SERVER_KEY'), cached: dbCached }),
  }
}
