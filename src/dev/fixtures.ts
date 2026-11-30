/**
 * DEVELOPMENT SAMPLE DATA for the preview mode without Supabase. Only imported
 * behind `import.meta.env.DEV`, so production builds don't contain it.
 */
import { demoLibrary, demoMedia } from '@/features/landing/demoContent'
import type { MediaSummary } from '@/types/media'

export const sampleMedia = demoMedia
export const sampleLibrary = demoLibrary
const m = demoMedia

/** Sample "popular this week" strip until TMDB trending is connected. */
export const sampleTrending: MediaSummary[] = [
  m.premam,
  m.spiritedAway,
  m.jaiBhim,
  m.dune2,
  m.kumbalangi,
  m.theBear,
  m.threeIdiots,
]

export const sampleProfile = {
  username: 'sample.viewer',
  displayName: 'Sample Viewer',
  bio: 'Malayalam cinema first, anime second, everything else when I can stay awake.',
}
