/**
 * "How far have you watched?" turned into a list of episodes. Numbers come from
 * the catalogue's own lists, so nothing is guessed or shifted, and episodes
 * that haven't aired are never marked.
 */
import type { EpisodesResponse } from '@catalog/contract'
import type { CatalogRef } from '@/features/catalog/queries'
import type { EpisodeRef } from './queries'

export interface SoFarSeason {
  number: number
  name: string
  episodeCount: number | null
  airDate: string | null
}

/** Where a series' episodes come from. `ref` is null for titles added by hand. */
export interface EpisodeSource {
  ref: CatalogRef | null
  seasons: SoFarSeason[]
  total: number | null
}

export type SoFar =
  | { type: 'keep' }
  | { type: 'none' }
  | { type: 'all' }
  | { type: 'upTo'; season: number; episode: number }

export type LoadEpisodes = (
  ref: CatalogRef,
  season: number,
  page: number,
) => Promise<EpisodesResponse>

/** A problem to show next to the question, in plain words. */
export class SoFarError extends Error {}

export interface Listed {
  number: number
  airDate: string | null
  title?: string | null
}

/** Drops what hasn't aired: future dates, and undated episodes listed after one. */
export function aired(list: Listed[], today: string): Listed[] {
  const sorted = [...list].sort((a, b) => a.number - b.number)
  const firstFuture = sorted.findIndex((e) => e.airDate != null && e.airDate > today)
  return sorted.filter(
    (e, i) =>
      !(e.airDate != null && e.airDate > today) &&
      !(e.airDate == null && firstFuture !== -1 && i > firstFuture),
  )
}

export function regularSeasons(source: EpisodeSource): SoFarSeason[] {
  return source.seasons.filter((s) => s.number > 0).sort((a, b) => a.number - b.number)
}

async function seasonEpisodes(ref: CatalogRef, season: number, load: LoadEpisodes) {
  const list: Listed[] = []
  for (let page = 1; ; page++) {
    const result = await load(ref, season, page)
    list.push(...result.episodes)
    if (!result.hasMore) return list
  }
}

/** One season's episodes, or its plain 1…n count where numbering can only be that. */
async function listSeason(source: EpisodeSource, season: SoFarSeason | null, load: LoadEpisodes) {
  const { ref } = source
  const number = season?.number ?? 1
  if (ref && season) {
    const list = await seasonEpisodes(ref, number, load)
    if (list.length > 0) return list
  }
  // Hand-added titles and anime entries are a single run numbered from 1. A TMDB
  // season without a list could be numbered any way, so it isn't assumed.
  const count = season?.episodeCount ?? source.total
  if (count && ref?.provider !== 'tmdb')
    return Array.from({ length: count }, (_, i) => ({ number: i + 1, airDate: null }))
  return null
}

/** The aired episodes of one season, to choose from. Null when there is nothing to list. */
export async function availableEpisodes(
  source: EpisodeSource,
  seasonNumber: number,
  load: LoadEpisodes,
  today: string,
): Promise<Listed[] | null> {
  const seasons = regularSeasons(source)
  const season = seasons.find((s) => s.number === seasonNumber) ?? null
  if (seasons.length > 0 && !season) return null
  const list = await listSeason(source, season, load)
  return list && aired(list, today)
}

/** How many seasons are asked for at once: quick for a long show, gentle on the catalogue. */
const AT_ONCE = 8

/** Each item through `run`, a few at a time, with the results in the original order. */
export async function inBatches<T, R>(items: T[], run: (item: T) => Promise<R>, size = AT_ONCE) {
  const results: R[] = []
  for (let i = 0; i < items.length; i += size)
    results.push(...(await Promise.all(items.slice(i, i + size).map(run))))
  return results
}

const plural = (n: number) => `${n} ${n === 1 ? 'episode' : 'episodes'}`

/** The episodes an answer means. Throws SoFarError when it can't be worked out. */
export async function episodesSoFar(
  source: EpisodeSource,
  answer: Exclude<SoFar, { type: 'keep' }>,
  load: LoadEpisodes,
  today: string,
): Promise<EpisodeRef[]> {
  if (answer.type === 'none') return []
  const seasons = regularSeasons(source)
  const dated = seasons.some((s) => s.airDate != null)
  const wanted = seasons.filter((s) =>
    answer.type === 'upTo'
      ? s.number <= answer.season
      : // A season with no date next to dated ones, or a future one, hasn't started.
        s.airDate != null
        ? s.airDate <= today
        : !dated || s.episodeCount !== 0,
  )

  // By hand, "up to 7" is all there is to go on when no total was entered.
  if (seasons.length === 0 && answer.type === 'upTo' && !source.total) {
    if (source.ref) throw new SoFarError('The catalogue has no episode list for this yet.')
    return Array.from({ length: answer.episode }, (_, i) => ({ season: 1, episode: i + 1 }))
  }

  // A long show has dozens of seasons: their lists are fetched together, then read in order.
  const toList = seasons.length > 0 ? wanted : [null]
  const lists = await inBatches(toList, (season) => listSeason(source, season, load))
  const result: EpisodeRef[] = []
  for (const [i, season] of toList.entries()) {
    const number = season?.number ?? 1
    const list = lists[i] ?? null
    if (!list) {
      // An announced season without a date or list is fine to pass over. One that has
      // aired isn't: marking only part of the show would look like all of it.
      if (answer.type === 'all' && result.length > 0 && season?.airDate == null) continue
      throw new SoFarError('The catalogue has no episode list for this yet.')
    }
    const available = aired(list, today)
    if (answer.type === 'upTo' && number === answer.season) {
      const last = available.at(-1)?.number ?? 0
      if (!available.some((e) => e.number === answer.episode))
        throw new SoFarError(
          last === 0
            ? 'None of that season has aired yet.'
            : available[0]?.number === 1 && answer.episode > last
              ? `That season has ${plural(last)} so far.`
              : `Episode ${answer.episode} isn’t in that season (it runs ${available[0]?.number}–${last}).`,
        )
    }
    for (const e of available) {
      if (answer.type === 'upTo' && number === answer.season && e.number > answer.episode) break
      result.push({ season: number, episode: e.number })
    }
  }
  if (
    answer.type === 'upTo' &&
    seasons.length > 0 &&
    !seasons.some((s) => s.number === answer.season)
  )
    throw new SoFarError('That season isn’t in the catalogue.')
  if (result.length === 0) throw new SoFarError('The catalogue lists no aired episodes yet.')
  return result
}
