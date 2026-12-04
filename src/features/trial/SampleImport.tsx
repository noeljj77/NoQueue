import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/AuthProvider'
import { addTitle, shelfRef } from '@/features/landing/addTitle'
import { loadPicks } from '@/features/landing/picks'
import { requireSupabase } from '@/lib/supabase'
import { importSample, markSampleOffered, sampleOffered, sampleTitles } from './sample'

let running = false

/** A new trial with nothing picked on the landing shelf starts with a small library to try. */
export function SampleImport() {
  const { user, isTrial } = useAuth()
  const queryClient = useQueryClient()
  const userId = user?.id

  useEffect(() => {
    if (!isTrial || !userId || running || sampleOffered(userId)) return
    markSampleOffered(userId)
    // What they marked on the shelf takes its place.
    if (loadPicks().length > 0) return
    running = true
    const refresh = () =>
      Promise.all(
        ['library', 'stats', 'media-item'].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      )
    async function run(id: string) {
      try {
        const db = requireSupabase()
        const { count, error } = await db
          .from('library_entries')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', id)
        if (error || (count ?? 0) > 0) return
        const toastId = toast.loading('Adding a few titles to try with…')
        const { added, failed } = await importSample(
          sampleTitles,
          (title) => addTitle(id, shelfRef(title), title.as),
          () => void refresh(),
        )
        await refresh()
        if (added > 0)
          toast.success('A sample library to try', {
            id: toastId,
            description: 'Change, add or remove anything. It’s yours for a day.',
          })
        else toast.dismiss(toastId)
        if (failed.length > 0)
          toast.error(`Couldn’t add ${failed.join(', ')}`, {
            description: 'Search for anything to add your own.',
          })
      } finally {
        running = false
      }
    }
    void run(userId)
  }, [isTrial, userId, queryClient])

  return null
}
