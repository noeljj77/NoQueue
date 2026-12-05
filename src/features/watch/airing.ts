import type { CatalogDetails } from '@catalog/contract'

export type Airing = NonNullable<CatalogDetails['nextEpisode']>

/** The next episode still to come out, counting one out today. */
export function upcoming(details: Pick<CatalogDetails, 'nextEpisode'>, today: string) {
  const next = details.nextEpisode
  return next && next.airDate >= today ? next : null
}

/** "today", "tomorrow", "Fri 12 Dec", or with the year when it isn't this one. */
export function airsOn(airDate: string, today: string): string {
  const day = (iso: string) => new Date(`${iso}T00:00:00`)
  const days = Math.round((day(airDate).getTime() - day(today).getTime()) / 86_400_000)
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  return day(airDate)
    .toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      ...(airDate.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }),
    })
    .replace(',', '')
}

/** e.g. "S2 E5 out Fri 12 Dec". */
export const airingLine = (next: Airing, today: string) =>
  `S${next.season} E${next.episode} out ${airsOn(next.airDate, today)}`
