/**
 * catalog-details: one title's normalised details, one season's episodes, or the
 * titles around it (its series and what's like it).
 * Body: DetailsRequest (see _shared/catalog/contract.ts). Signed-in users only.
 */
import { detailsRequestSchema, type CatalogDetails } from '../_shared/catalog/contract.ts'
import { savedChanges, type SavedFacts } from '../_shared/catalog/saved.ts'
import { admin, adapters, HttpError, serve } from '../_shared/server.ts'

/**
 * Keeps a saved title in step with the catalogue the next time anyone opens it: a
 * length it was saved without, and how many seasons and episodes a show has now.
 * Trouble here never fails the request.
 */
async function updateSaved(d: CatalogDetails) {
  const db = admin()
  const { data, error } = await db
    .from('media_sources')
    .select(
      'media_item_id, media_items!inner(runtime_minutes, known_season_count, known_episode_count)',
    )
    .eq('provider', d.provider)
    .eq('provider_item_id', d.providerId)
    .eq('provider_media_type', d.providerMediaType)
    .maybeSingle()
  if (error) return console.warn('[catalog] could not check a saved title:', error.message)
  if (!data) return
  const changes = savedChanges(data.media_items as unknown as SavedFacts, d)
  if (!changes) return
  const { error: updateError } = await db
    .from('media_items')
    .update(changes)
    .eq('id', data.media_item_id)
  if (updateError) console.warn('[catalog] could not update a saved title:', updateError.message)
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
    await updateSaved(details)
    return { details }
  }
  return { episodes: await adapter.episodes(providerMediaType, providerId, season, page) }
})
