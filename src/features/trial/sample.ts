/**
 * What a trial starts with when nothing was marked on the landing shelf: a
 * small library that shows each status and each kind of visibility.
 */
import type { AddAs } from '@/features/landing/addTitle'
import type { ShelfTitle } from '@/features/landing/shelfTitles'

export interface SampleTitle extends Pick<ShelfTitle, 'type' | 'providerId' | 'title'> {
  as: AddAs
}

const done = (visibility: AddAs['visibility']): AddAs => ({
  status: 'completed',
  visibility,
  soFar: { type: 'all' },
})
const later: AddAs = { status: 'planned', visibility: 'private', soFar: { type: 'none' } }

export const sampleTitles: SampleTitle[] = [
  { type: 'movie', providerId: '129', title: 'Spirited Away', as: done('public') },
  { type: 'tv', providerId: '209867', title: 'Frieren', as: done('public') },
  { type: 'movie', providerId: '1069945', title: 'Manjummel Boys', as: done('public') },
  {
    type: 'tv',
    providerId: '95396',
    title: 'Severance',
    as: {
      status: 'watching',
      visibility: 'followers',
      soFar: { type: 'upTo', season: 1, episode: 5 },
    },
  },
  { type: 'movie', providerId: '496243', title: 'Parasite', as: done('public') },
  { type: 'movie', providerId: '157336', title: 'Interstellar', as: done('followers') },
  { type: 'movie', providerId: '372058', title: 'Your Name.', as: done('followers') },
  { type: 'movie', providerId: '244786', title: 'Whiplash', as: done('private') },
  { type: 'movie', providerId: '693134', title: 'Dune: Part Two', as: later },
  { type: 'tv', providerId: '101352', title: 'Panchayat', as: later },
]

const KEY = 'noqueue-sample'

/** Whether this trial has had its sample already. Kept per account, in this browser. */
export function sampleOffered(userId: string): boolean {
  try {
    return localStorage.getItem(`${KEY}:${userId}`) === '1'
  } catch {
    return false
  }
}

export function markSampleOffered(userId: string) {
  try {
    localStorage.setItem(`${KEY}:${userId}`, '1')
  } catch {
    // No storage: the empty-library check still keeps it from coming back.
  }
}

/**
 * Adds every title, a few at a time. One failure doesn't stop the rest, and
 * `onEach` runs after every title so the library can fill in as it goes.
 */
export async function importSample(
  titles: SampleTitle[],
  add: (title: SampleTitle) => Promise<unknown>,
  onEach: () => void = () => {},
  atOnce = 3,
): Promise<{ added: number; failed: string[] }> {
  const failed: string[] = []
  let added = 0
  for (let i = 0; i < titles.length; i += atOnce) {
    await Promise.all(
      titles.slice(i, i + atOnce).map(async (title) => {
        try {
          await add(title)
          added++
        } catch {
          failed.push(title.title)
        }
        onEach()
      }),
    )
  }
  return { added, failed }
}
