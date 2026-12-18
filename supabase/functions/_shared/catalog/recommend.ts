/**
 * "What to watch next": TMDB's recommendations for the titles someone liked,
 * pooled. A title several of their favourites point to beats one that only one
 * does. No model of our own: TMDB's lists already come from what its users watch.
 */
import { toRelated, type CatalogAdapter } from './adapter.ts'
import type { CatalogItem, RecommendedResponse, Recommendation } from './contract.ts'

/** One title in someone's library, as far as recommending goes. */
export interface Liked {
  /** Catalogue key, e.g. `tmdb-movie-603`. */
  key: string
  title: string
  status: string
  rating: number | null
  favorite: boolean
  updatedAt: string
}

/** How many titles to ask about, and how many to show. */
export const SEEDS = 20
export const SHOWN = 20
const AT_ONCE = 5

/** Finished or favourite TMDB titles, favourites and the best rated first. Low ratings say "not this". */
export function chooseSeeds(library: Liked[]): Liked[] {
  return library
    .filter(
      (e) =>
        e.key.startsWith('tmdb-') &&
        (e.favorite || (e.status === 'completed' && (e.rating === null || e.rating >= 6))),
    )
    .sort(
      (a, b) =>
        Number(b.favorite) - Number(a.favorite) ||
        (b.rating ?? 0) - (a.rating ?? 0) ||
        b.updatedAt.localeCompare(a.updatedAt),
    )
    .slice(0, SEEDS)
}

/** How much one liked title's word counts: a 10 or a favourite more than a 6. */
export function weightOf(seed: Liked): number {
  return (seed.rating ?? 7) / 7 + (seed.favorite ? 0.5 : 0)
}

/** Pools each seed's recommendations, best agreed on first, minus what's already owned. */
export function rankRecommendations(
  lists: { seed: Liked; items: CatalogItem[] }[],
  owned: ReadonlySet<string>,
): Recommendation[] {
  const pooled = new Map<
    string,
    { item: CatalogItem; score: number; votes: { key: string; title: string; part: number }[] }
  >()
  for (const { seed, items } of lists) {
    const weight = weightOf(seed)
    items.forEach((item, index) => {
      if (owned.has(item.key)) return
      // TMDB lists its closest matches first.
      const part = weight / (1 + index / 10)
      const entry = pooled.get(item.key) ?? { item, score: 0, votes: [] }
      if (entry.votes.some((v) => v.key === seed.key)) return
      entry.score += part
      entry.votes.push({ key: seed.key, title: seed.title, part })
      pooled.set(item.key, entry)
    })
  }
  return [...pooled.values()]
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.votes.length - a.votes.length ||
        (b.item.score ?? 0) - (a.item.score ?? 0),
    )
    .slice(0, SHOWN)
    .map(({ item, votes }) => ({
      item: toRelated(item),
      because: votes
        .sort((a, b) => b.part - a.part)
        .slice(0, 3)
        .map((v) => v.title),
    }))
}

export async function inBatches<T, R>(items: T[], run: (item: T) => Promise<R>) {
  const results: R[] = []
  for (let i = 0; i < items.length; i += AT_ONCE)
    results.push(...(await Promise.all(items.slice(i, i + AT_ONCE).map(run))))
  return results
}

/** Recommendations for one library. Only TMDB is asked: anime from Tenrai would spend its tight allowance. */
export async function runRecommended(
  library: Liked[],
  tmdb: CatalogAdapter,
): Promise<RecommendedResponse> {
  const seeds = chooseSeeds(library)
  if (!tmdb.recommendations || seeds.length === 0)
    return { recommendations: [], basedOn: seeds.length }
  const ask = tmdb.recommendations.bind(tmdb)
  let failure: unknown = null
  const lists = await inBatches(seeds, async (seed) => {
    const [, type, id] = /^tmdb-(movie|tv)-(\d+)$/.exec(seed.key) ?? []
    if (!type || !id) return { seed, items: [] }
    try {
      return { seed, items: await ask(type as 'movie' | 'tv', id) }
    } catch (error) {
      failure = error
      return { seed, items: [] }
    }
  })
  // One title TMDB can't find is fine; nothing at all means TMDB is down.
  if (failure && lists.every((l) => l.items.length === 0)) throw failure
  return {
    recommendations: rankRecommendations(lists, new Set(library.map((e) => e.key))),
    basedOn: seeds.length,
  }
}
