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

/** How many of the best-liked titles stay when the rest are mixed. */
export const KEPT = 5

/**
 * Finished or favourite TMDB titles, favourites and the best rated first. Low ratings say "not this".
 * Given `random`, only the top few stay and the rest are drawn from everything else liked, so asking
 * again turns up other titles.
 */
export function chooseSeeds(library: Liked[], random?: () => number): Liked[] {
  const liked = library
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
  if (!random || liked.length <= SEEDS) return liked.slice(0, SEEDS)
  const rest = liked.slice(KEPT)
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[rest[i], rest[j]] = [rest[j], rest[i]]
  }
  return [...liked.slice(0, KEPT), ...rest.slice(0, SEEDS - KEPT)]
}

/** How much one liked title's word counts: a 10 or a favourite more than a 6. */
export function weightOf(seed: Liked): number {
  return (seed.rating ?? 7) / 7 + (seed.favorite ? 0.5 : 0)
}

/** Pools each seed's recommendations, best agreed on first, minus what's already owned. */
export function rankRecommendations(
  lists: { seed: Liked; items: CatalogItem[] }[],
  owned: ReadonlySet<string>,
  random?: () => number,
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
  const ranked = [...pooled.values()].sort(
    (a, b) =>
      b.score - a.score ||
      b.votes.length - a.votes.length ||
      (b.item.score ?? 0) - (a.item.score ?? 0),
  )
  return (random ? draw(ranked, random) : ranked.slice(0, SHOWN)).map(({ item, votes }) => ({
    item: toRelated(item),
    because: votes
      .sort((a, b) => b.part - a.part)
      .slice(0, 3)
      .map((v) => v.title),
  }))
}

/** Asked again: SHOWN drawn from the best three times as many, kept in ranked order. */
function draw<T>(ranked: T[], random: () => number): T[] {
  const pool = ranked.slice(0, SHOWN * 3).map((item, rank) => ({ item, rank }))
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool
    .slice(0, SHOWN)
    .sort((a, b) => a.rank - b.rank)
    .map((p) => p.item)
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
  mix = false,
): Promise<RecommendedResponse> {
  const random = mix ? Math.random : undefined
  const seeds = chooseSeeds(library, random)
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
    recommendations: rankRecommendations(lists, new Set(library.map((e) => e.key)), random),
    basedOn: seeds.length,
  }
}
