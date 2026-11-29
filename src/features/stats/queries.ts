import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { z } from '@/lib/zod'
import { useAuth } from '@/features/auth/AuthProvider'
import { requireSupabase } from '@/lib/supabase'

const count = z.number().int()

/** Shape of `get_my_stats` (the function returns untyped JSON). */
export const statsSchema = z.object({
  year: count,
  titles: count,
  watching: count,
  planned: count,
  filmsCompleted: count,
  seriesCompleted: count,
  animeCompleted: count,
  uniqueEpisodes: count,
  episodeWatches: count,
  filmWatches: count,
  rewatches: count,
  watches: count,
  timedWatches: count,
  minutes: count,
  years: z.array(z.object({ year: count, watches: count })),
  months: z.array(z.object({ month: count, films: count, episodes: count })),
  genres: z.array(z.object({ name: z.string(), count })),
  languages: z.array(z.object({ code: z.string(), count })),
  topRated: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      original_title: z.string().nullable(),
      original_language: z.string().nullable(),
      kind: z.enum(['movie', 'series']),
      category: z.enum(['general', 'anime']),
      release_year: count.nullable(),
      poster_url: z.string().nullable(),
      rating: count,
      media_sources: z.array(
        z.object({
          provider: z.string(),
          provider_item_id: z.string(),
          provider_media_type: z.string(),
        }),
      ),
    }),
  ),
})
export type Stats = z.infer<typeof statsSchema>

/** The signed-in user's own numbers. Months and years follow this device's time zone. */
export function useMyStats(year?: number) {
  const { user } = useAuth()
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  return useQuery({
    // Under ['library'] so every library or watch change refreshes it.
    queryKey: ['library', 'stats', user?.id ?? 'anon', tz, year ?? 'now'],
    enabled: !!user,
    placeholderData: keepPreviousData,
    // Opening a show can fill in its length, so look again on every visit.
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('get_my_stats', {
        tz,
        ...(year !== undefined && { for_year: year }),
      })
      if (error) throw error
      return statsSchema.parse(data)
    },
  })
}
