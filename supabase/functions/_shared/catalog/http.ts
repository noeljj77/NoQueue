/**
 * Provider HTTP: timeouts, bounded retries with exponential backoff for
 * transient failures only, and `Retry-After` on 429/503. Never logs tokens,
 * query strings (they hold what people searched for) or user identities.
 */
import type { Provider } from './contract.ts'

export type ProviderErrorCode = 'rate_limited' | 'unavailable' | 'not_found' | 'bad_response'

export class ProviderError extends Error {
  constructor(
    readonly provider: Provider,
    readonly code: ProviderErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'ProviderError'
  }
}

/** Seconds to wait from a `Retry-After` header (delta-seconds or HTTP date). */
export function parseRetryAfter(value: string | null, now = Date.now()): number | null {
  if (!value) return null
  const trimmed = value.trim()
  if (/^\d+$/.test(trimmed)) return Number(trimmed)
  const date = Date.parse(trimmed)
  if (Number.isNaN(date)) return null
  return Math.max(0, Math.ceil((date - now) / 1000))
}

export interface FetchJsonOptions {
  headers?: Record<string, string>
  /** Extra attempts after the first. */
  retries?: number
  timeoutMs?: number
  /** Give up instead of waiting longer than this for a `Retry-After`. */
  maxRetryAfterSeconds?: number
  baseDelayMs?: number
  fetchImpl?: typeof fetch
  sleep?: (ms: number) => Promise<void>
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export async function fetchJson(
  provider: Provider,
  url: URL,
  {
    headers,
    retries = 2,
    timeoutMs = 8000,
    maxRetryAfterSeconds = 5,
    baseDelayMs = 300,
    fetchImpl = fetch,
    sleep = defaultSleep,
  }: FetchJsonOptions = {},
): Promise<unknown> {
  const path = url.pathname
  for (let attempt = 0; ; attempt++) {
    const canRetry = attempt < retries
    const backoff = () => sleep(baseDelayMs * 2 ** attempt + Math.random() * 100)
    let response: Response
    try {
      response = await fetchImpl(url, {
        headers: { Accept: 'application/json', ...headers },
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch (error) {
      const reason = error instanceof Error ? error.name : 'network error'
      console.warn(`[catalog] ${provider} ${path} failed: ${reason} (attempt ${attempt + 1})`)
      if (canRetry) {
        await backoff()
        continue
      }
      throw new ProviderError(provider, 'unavailable', `${provider} did not respond`)
    }

    if (response.ok) {
      try {
        return await response.json()
      } catch {
        throw new ProviderError(provider, 'bad_response', `${provider} sent an unreadable response`)
      }
    }

    // Drain the body so the connection can be reused.
    await response.body?.cancel()
    const status = response.status
    console.warn(`[catalog] ${provider} ${path} -> ${status} (attempt ${attempt + 1})`)

    if (status === 404) throw new ProviderError(provider, 'not_found', 'Title not found')

    if (status === 429 || status === 503) {
      const wait = parseRetryAfter(response.headers.get('Retry-After'))
      if (canRetry && (wait ?? 0) <= maxRetryAfterSeconds) {
        await (wait != null ? sleep(wait * 1000) : backoff())
        continue
      }
      throw new ProviderError(
        provider,
        status === 429 ? 'rate_limited' : 'unavailable',
        status === 429 ? `${provider} is busy right now` : `${provider} is unavailable`,
      )
    }

    if (status >= 500) {
      if (canRetry) {
        await backoff()
        continue
      }
      throw new ProviderError(provider, 'unavailable', `${provider} is unavailable`)
    }

    // Other 4xx: our request or credentials are wrong; retrying won't help.
    throw new ProviderError(provider, 'bad_response', `${provider} refused the request (${status})`)
  }
}
