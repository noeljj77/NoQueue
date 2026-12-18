/**
 * Suggestions for a collection or shelf: titles that fit what its name is
 * about ("Anime", "Korean thrillers"), and titles like the ones already in
 * it. With a few titles in, "more like these" leads; with none, the topic.
 */
import { toRelated } from './adapter.ts'
import type { CatalogItem, KindFilter, Recommendation, SuggestResponse } from './contract.ts'
import { inBatches, rankRecommendations, type Liked } from './recommend.ts'
import { runCatalogQuery, type Adapters } from './search.ts'

export interface SuggestParams {
  kind: KindFilter
  language?: string
  vibes?: string[]
  /** Titles already in the collection, most recently added first. */
  seeds: { key: string; title: string }[]
  /** Everything already in it, by catalogue key, so nothing comes back twice. */
  exclude: string[]
}

/** How many suggestions to send, and how many of a collection's titles to ask about. */
export const SUGGESTED = 20
export const SEEDS_ASKED = 10
/** From this many titles in, what's like them leads over what fits the name. */
const LEAD_AT = 3

/** Whether a catalogue title is the kind and language a collection is about. */
export function fitsKindAndLanguage(
  item: CatalogItem,
  p: Pick<SuggestParams, 'kind' | 'language'>,
) {
  if (p.kind === 'movie' && item.kind !== 'movie') return false
  if (p.kind === 'series' && (item.kind !== 'series' || item.category === 'anime')) return false
  if (p.kind === 'anime' && item.category !== 'anime') return false
  if (p.language && item.originalLanguage !== p.language) return false
  return true
}

/** Takes turns from two lists, the leader first, without repeats or excluded titles. */
export function blend(
  leader: Recommendation[],
  other: Recommendation[],
  exclude: ReadonlySet<string>,
  limit = SUGGESTED,
): Recommendation[] {
  const out: Recommendation[] = []
  const seen = new Set(exclude)
  const queues = [leader, other].map((list) => list.filter((r) => !exclude.has(r.item.key)))
  for (let turn = 0; out.length < limit && queues.some((q) => q.length > 0); turn++) {
    const queue = queues[turn % 2] as Recommendation[]
    // Skip what the other list already gave, so each list still gets its turn.
    let next = queue.shift()
    while (next && seen.has(next.item.key)) next = queue.shift()
    if (!next) continue
    seen.add(next.item.key)
    out.push(next)
  }
  return out
}

export async function runSuggest(p: SuggestParams, adapters: Adapters): Promise<SuggestResponse> {
  const exclude = new Set(p.exclude)
  const hasTopic = (p.vibes?.length ?? 0) > 0 || p.kind !== 'all' || !!p.language
  const seeds = p.seeds.filter((s) => /^tmdb-(movie|tv)-\d+$/.test(s.key)).slice(0, SEEDS_ASKED)
  const tmdb = adapters.tmdb

  const [fitting, alike] = await Promise.all([
    hasTopic
      ? runCatalogQuery(
          {
            mode: 'browse',
            kind: p.kind,
            language: p.language,
            vibes: p.vibes,
            sort: 'popularity',
            page: 1,
          },
          adapters,
        )
          .then((page) => page.results)
          .catch(() => [] as CatalogItem[])
      : Promise.resolve([] as CatalogItem[]),
    tmdb?.recommendations && seeds.length > 0
      ? inBatches(seeds, async (seed) => {
          const [, type, id] = /^tmdb-(movie|tv)-(\d+)$/.exec(seed.key) ?? []
          const liked: Liked = {
            key: seed.key,
            title: seed.title,
            status: 'completed',
            rating: null,
            favorite: false,
            updatedAt: '',
          }
          try {
            const items = await tmdb.recommendations?.(type as 'movie' | 'tv', id as string)
            // Like what's in it, and still what it's about.
            return { seed: liked, items: (items ?? []).filter((i) => fitsKindAndLanguage(i, p)) }
          } catch {
            return { seed: liked, items: [] }
          }
        }).then((lists) => rankRecommendations(lists, exclude))
      : Promise.resolve([] as Recommendation[]),
  ])

  const fits: Recommendation[] = fitting.map((item) => ({ item: toRelated(item), because: [] }))
  const suggestions =
    seeds.length >= LEAD_AT ? blend(alike, fits, exclude) : blend(fits, alike, exclude)
  return { suggestions }
}
