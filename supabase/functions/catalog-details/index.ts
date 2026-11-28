/**
 * catalog-details: one title's normalised details, or one season's episodes.
 * Body: DetailsRequest (see _shared/catalog/contract.ts). Signed-in users only.
 */
import { detailsRequestSchema } from '../_shared/catalog/contract.ts'
import { adapters, HttpError, serve } from '../_shared/server.ts'

serve(async (_req, body) => {
  const parsed = detailsRequestSchema.safeParse(body)
  if (!parsed.success) throw new HttpError(400, 'invalid_request', 'Unknown title')
  const { provider, providerMediaType, providerId, season, page } = parsed.data

  const adapter = adapters()[provider]
  if (!adapter) throw new HttpError(503, 'not_configured', `${provider} isn’t configured yet`)

  if (season === undefined) return { details: await adapter.details(providerMediaType, providerId) }
  return { episodes: await adapter.episodes(providerMediaType, providerId, season, page) }
})
