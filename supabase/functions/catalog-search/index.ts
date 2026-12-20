/**
 * catalog-search: universal search, filtered browsing, one person's work, filter
 * metadata and what to watch next. Body: SearchRequest (see _shared/catalog/contract.ts).
 * Signed-in users only.
 */
import {
  catalogKey,
  searchRequestSchema,
  type Provider,
  type ProviderMediaType,
} from '../_shared/catalog/contract.ts'
import { runRecommended, type Liked } from '../_shared/catalog/recommend.ts'
import { runCatalogQuery, runPersonQuery, withExactTitles } from '../_shared/catalog/search.ts'
import { runSuggest } from '../_shared/catalog/suggest.ts'
import { loadTmdbMeta } from '../_shared/catalog/tmdb.ts'
import { adapters, admin, dbCached, env, HttpError, serve } from '../_shared/server.ts'

interface LibraryRow {
  status: string
  rating: number | null
  is_favorite: boolean
  updated_at: string
  media_items: {
    title: string
    media_sources: { provider: string; provider_item_id: string; provider_media_type: string }[]
  }
}

const PAGE = 1000

/** Everything in one person's library that came from a catalogue, keyed like search results. */
async function libraryOf(userId: string): Promise<Liked[]> {
  const rows: LibraryRow[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await admin()
      .from('library_entries')
      .select(
        'status, rating, is_favorite, updated_at, media_items!inner ( title, media_sources ( provider, provider_item_id, provider_media_type ) )',
      )
      .eq('user_id', userId)
      .order('id')
      .range(from, from + PAGE - 1)
      .returns<LibraryRow[]>()
    if (error) throw new HttpError(500, 'internal', 'Couldn’t read your library')
    rows.push(...data)
    if (data.length < PAGE) break
  }
  return rows.flatMap((row) =>
    row.media_items.media_sources.map((s) => ({
      key: catalogKey(
        s.provider as Provider,
        s.provider_media_type as ProviderMediaType,
        s.provider_item_id,
      ),
      title: row.media_items.title,
      status: row.status,
      rating: row.rating,
      favorite: row.is_favorite,
      updatedAt: row.updated_at,
    })),
  )
}

serve({ name: 'search', perMinute: 60, perDay: 2000 }, async (_req, body, userId) => {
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

  if (request.mode === 'recommended') {
    const tmdb = adapters().tmdb
    if (!tmdb) throw new HttpError(503, 'not_configured', 'The TMDB catalogue isn’t configured yet')
    return runRecommended(await libraryOf(userId), tmdb, request.mix)
  }

  if (request.mode === 'person') return runPersonQuery(request, adapters())
  if (request.mode === 'suggest') return runSuggest(request, adapters())
  if (request.mode === 'browse' && request.vibes?.length && request.titled && request.page === 1) {
    // A description that is also a title's name: ask for both, the title first.
    const providers = adapters()
    const { titled, ...browse } = request
    const [described, searched] = await Promise.all([
      runCatalogQuery(browse, providers),
      runCatalogQuery(
        { mode: 'search', query: titled, kind: browse.kind, page: 1, language: browse.language },
        providers,
      ).catch(() => null),
    ])
    return withExactTitles(described, searched, titled)
  }
  return runCatalogQuery(request, adapters())
})
