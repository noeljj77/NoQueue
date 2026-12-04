import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/AuthProvider'
import { addTitle, shelfRef } from './addTitle'
import { importPicks, loadPicks } from './picks'
import type { ShelfTitle } from './shelfTitles'

/** One pick, as Completed and private. */
const addPick = (userId: string, title: ShelfTitle) =>
  addTitle(userId, shelfRef(title), {
    status: 'completed',
    visibility: 'private',
    soFar: { type: 'all' },
  })

// One import at a time, however often the app shell mounts.
let running = false

/** After signing in, what was marked on the landing page is added to the library. */
export function PickImport() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const userId = user?.id

  useEffect(() => {
    if (!userId || running || loadPicks().length === 0) return
    async function run(id: string) {
      running = true
      try {
        const { added, failed } = await importPicks((title) => addPick(id, title))
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['library'] }),
          queryClient.invalidateQueries({ queryKey: ['stats'] }),
          queryClient.invalidateQueries({ queryKey: ['media-item'] }),
        ])
        if (added.length > 0)
          toast.success(
            added.length === 1
              ? `${added[0]} added to your library`
              : `${added.length} titles added to your library`,
            { description: 'From the shelf. Only you can see them.' },
          )
        if (failed.length > 0)
          toast.error(`Couldn’t add ${failed.join(', ')}`, {
            description: 'Still remembered here.',
            action: { label: 'Try again', onClick: () => void run(id) },
          })
      } finally {
        running = false
      }
    }
    void run(userId)
  }, [userId, queryClient])

  return null
}
