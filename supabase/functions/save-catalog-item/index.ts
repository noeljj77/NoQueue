/**
 * save-catalog-item: turns a catalogue result (or a hand-entered title) into
 * a canonical `media_items` row the user can put in their library.
 *
 * Catalogue items are re-fetched from the provider here, never taken from the
 * browser, so nobody can plant edited metadata in the shared catalogue.
 * Body: SaveRequest (see _shared/catalog/contract.ts). Signed-in users only.
 */
import {
  saveRequestSchema,
  type CatalogDetails,
  type ManualItem,
} from '../_shared/catalog/contract.ts'
import { admin, adapters, HttpError, serve } from '../_shared/server.ts'

const MANUAL_PER_DAY = 30
const UNIQUE_VIOLATION = '23505'

const clip = (text: string | null | undefined, max: number) => (text ? text.slice(0, max) : null)
const validYear = (year: number | null | undefined) =>
  year != null && year >= 1870 && year <= 2100 ? year : null
const validLanguage = (code: string | null | undefined) =>
  code && /^[a-z]{2,3}$/.test(code) ? code : null
const positive = (n: number | null | undefined) => (n != null && n > 0 ? Math.round(n) : null)

function rowFromDetails(d: CatalogDetails) {
  return {
    kind: d.kind,
    category: d.category,
    title: d.title.slice(0, 300),
    original_title: clip(d.originalTitle, 300),
    overview: clip(d.overview, 5000),
    release_date: d.releaseDate,
    release_year: validYear(d.releaseYear),
    original_language: validLanguage(d.originalLanguage),
    origin_countries: d.originCountries.filter((c) => /^[A-Z]{2}$/.test(c)),
    genres: d.genres.slice(0, 20),
    poster_url: d.posterUrl,
    backdrop_url: d.backdropUrl,
    runtime_minutes: positive(d.runtimeMinutes),
    known_season_count: d.seasonCount,
    known_episode_count: d.episodeCount,
    metadata: {
      score: d.score,
      status: d.status,
      alternativeTitles: d.alternativeTitles.slice(0, 10),
    },
  }
}

function rowFromManual(item: ManualItem, userId: string) {
  return {
    kind: item.kind,
    category: item.category,
    title: item.title,
    original_title: item.originalTitle || null,
    overview: item.overview || null,
    release_year: item.releaseYear ?? null,
    original_language: item.originalLanguage ?? null,
    runtime_minutes: item.runtimeMinutes ?? null,
    known_episode_count: item.episodeCount ?? null,
    is_manual: true,
    created_by: userId,
  }
}

serve({ name: 'save', perMinute: 60, perDay: 1500 }, async (_req, body, userId) => {
  const parsed = saveRequestSchema.safeParse(body)
  if (!parsed.success)
    throw new HttpError(400, 'invalid_request', 'Check the title details and try again')
  const request = parsed.data
  const db = admin()

  if (request.type === 'manual') {
    const since = new Date(Date.now() - 86_400_000).toISOString()
    const { count, error: countError } = await db
      .from('media_items')
      .select('id', { count: 'exact', head: true })
      .eq('created_by', userId)
      .eq('is_manual', true)
      .gte('created_at', since)
    if (countError) throw countError
    if ((count ?? 0) >= MANUAL_PER_DAY)
      throw new HttpError(
        429,
        'rate_limited',
        'You’ve added a lot of titles by hand today. Try again tomorrow.',
      )

    const { data, error } = await db
      .from('media_items')
      .insert(rowFromManual(request.item, userId))
      .select('id')
      .single()
    if (error) throw error
    return { mediaItemId: data.id, created: true }
  }

  const { provider, providerMediaType, providerId } = request
  const findExisting = async () => {
    const { data, error } = await db
      .from('media_sources')
      .select('media_item_id')
      .eq('provider', provider)
      .eq('provider_item_id', providerId)
      .eq('provider_media_type', providerMediaType)
      .maybeSingle()
    if (error) throw error
    return data?.media_item_id as string | undefined
  }

  const existing = await findExisting()
  if (existing) return { mediaItemId: existing, created: false }

  const adapter = adapters()[provider]
  if (!adapter) throw new HttpError(503, 'not_configured', `${provider} isn’t configured yet`)
  const details = await adapter.details(providerMediaType, providerId)

  const { data: item, error: itemError } = await db
    .from('media_items')
    .insert(rowFromDetails(details))
    .select('id')
    .single()
  if (itemError) throw itemError

  const { error: sourceError } = await db.from('media_sources').insert({
    media_item_id: item.id,
    provider,
    provider_item_id: providerId,
    provider_media_type: providerMediaType,
    external_url: details.externalUrl,
  })
  if (sourceError) {
    // Someone saved the same title a moment ago: use theirs, drop ours.
    await db.from('media_items').delete().eq('id', item.id)
    if (sourceError.code !== UNIQUE_VIOLATION) throw sourceError
    const winner = await findExisting()
    if (!winner) throw sourceError
    return { mediaItemId: winner, created: false }
  }
  return { mediaItemId: item.id, created: true }
})
