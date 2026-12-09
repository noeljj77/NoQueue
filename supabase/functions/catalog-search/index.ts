/**
 * catalog-search: universal search, filtered browsing, one person's work and filter metadata.
 * Body: SearchRequest (see _shared/catalog/contract.ts). Signed-in users only.
 */
import { searchRequestSchema } from '../_shared/catalog/contract.ts'
import { runCatalogQuery, runPersonQuery } from '../_shared/catalog/search.ts'
import { loadTmdbMeta } from '../_shared/catalog/tmdb.ts'
import { adapters, dbCached, env, HttpError, serve } from '../_shared/server.ts'

serve({ name: 'search', perMinute: 60, perDay: 2000 }, async (_req, body) => {
  const parsed = searchRequestSchema.safeParse(body)
  if (!parsed.success)
    throw new HttpError(400, 'invalid_request', 'Check the search filters and try again')
  const request = parsed.data

  if (request.mode === 'meta') {
    const token = env('TMDB_READ_ACCESS_TOKEN')
    if (!token)
      throw new HttpError(503, 'not_configured', 'The TMDB catalogue isn’t configured yet')
    return loadTmdbMeta({ token, cached: dbCached })
  }

  if (request.mode === 'person') return runPersonQuery(request, adapters())
  return runCatalogQuery(request, adapters())
})
