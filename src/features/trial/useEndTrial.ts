import { useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { deleteAccount } from '@/features/account/data'
import { useMyProfile } from '@/features/account/queries'
import { useAuth } from '@/features/auth/AuthProvider'

// Shared, so the whole app knows a trial is ending wherever it was ended from.
let ending = false
const listeners = new Set<() => void>()
function setEnding(next: boolean) {
  ending = next
  listeners.forEach((l) => l())
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** True while a trial is being deleted. */
export function useTrialEnding() {
  return useSyncExternalStore(subscribe, () => ending)
}

/** Ends a trial now: everything in it is deleted, as it would be after a day. */
export function useEndTrial() {
  const { signOut } = useAuth()
  const profile = useMyProfile()
  const navigate = useNavigate()
  const pending = useTrialEnding()

  async function end() {
    const username = profile.data?.username
    if (!username || ending) return
    setEnding(true)
    try {
      await deleteAccount(username)
    } catch (error) {
      setEnding(false)
      toast.error('Couldn’t end the trial', {
        description: error instanceof Error ? error.message : String(error),
      })
      return
    }
    // The sign-in is already gone; this only clears it from the browser.
    await signOut().catch(() => {})
    navigate('/', { replace: true })
    setEnding(false)
    toast.success('Trial ended', { description: 'Everything in it is gone.' })
  }

  return { end, pending }
}
