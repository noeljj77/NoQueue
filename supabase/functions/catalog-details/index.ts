/**
 * catalog-details: one title's normalised details, one season's episodes, or the
 * titles around it (its series and what's like it).
 * Body: DetailsRequest (see _shared/catalog/contract.ts). Signed-in users only.
 */
import { detailsRequestSchema, type CatalogDetails } from '../_shared/catalog/contract.ts'
import { admin, adapters, HttpError, serve } from '../_shared/server.ts'

/**
 * Titles saved before their length was known get it the next time anyone opens
 * them. Only ever fills a blank, and trouble here never fails the request.
 */
async function fillMissingLength(d: CatalogDetails) {
  if (!d.runtimeMinutes || d.runtimeMinutes <= 0) return
  const db = admin()
  const { data, error } = await db
    .from('media_sources')
    .select('media_item_id, media_items!inner(id)')
    .eq('provider', d.provider)
    .eq('provider_item_id', d.providerId)
    .eq('provider_media_type', d.providerMediaType)
    .is('media_items.runtime_minutes', null)
    .maybeSingle()
  if (error) return console.warn('[catalog] could not check a length:', error.message)
  if (!data) return
  const { error: updateError } = await db
    .from('media_items')
    .update({ runtime_minutes: d.runtimeMinutes })
    .eq('id', data.media_item_id)
    .is('runtime_minutes', null)
  if (updateError) console.warn('[catalog] could not fill a length:', updateError.message)
}

serve({ name: 'details', perMinute: 180, perDay: 6000 }, async (_req, body) => {
  const parsed = detailsRequestSchema.safeParse(body)
  if (!parsed.success) throw new HttpError(400, 'invalid_request', 'Unknown title')
  const { provider, providerMediaType, providerId, season, page, related } = parsed.data

  const adapter = adapters()[provider]
  if (!adapter) throw new HttpError(503, 'not_configured', `${provider} isn’t configured yet`)

  if (related) return { related: await adapter.related(providerMediaType, providerId) }
  if (season === undefined) {
    const details = await adapter.details(providerMediaType, providerId)
    await fillMissingLength(details)
    return { details }
  }
  return { episodes: await adapter.episodes(providerMediaType, providerId, season, page) }
})
