import { useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { deleteAccount } from '@/features/account/data'
import { useMyProfile } from '@/features/account/queries'
import { useAuth } from '@/features/auth/AuthProvider'

// Shared, so the whole app knows a trial is ending wherever it was ended from.
type Stage = 'idle' | 'asking' | 'ending'
let stage: Stage = 'idle'
const listeners = new Set<() => void>()
function setStage(next: Stage) {
  stage = next
  listeners.forEach((l) => l())
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Whether a trial is being asked about or deleted. */
export function useTrialStage() {
  return useSyncExternalStore(subscribe, () => stage)
}

/** Asks before ending a trial; `TrialEnding` shows the question. */
export function askToEndTrial() {
  if (stage === 'idle') setStage('asking')
}

export function keepTrial() {
  if (stage === 'asking') setStage('idle')
}

/** Ends a trial now: everything in it is deleted, as it would be after a day. */
export function useEndTrial() {
  const { signOut } = useAuth()
  const profile = useMyProfile()
  const navigate = useNavigate()

  return async function end() {
    const username = profile.data?.username
    if (!username || stage === 'ending') return
    setStage('ending')
    try {
      await deleteAccount(username)
    } catch (error) {
      setStage('idle')
      toast.error('Couldn’t end the trial', {
        description: error instanceof Error ? error.message : String(error),
      })
      return
    }
    // The sign-in is already gone; this only clears it from the browser.
    await signOut().catch(() => {})
    navigate('/', { replace: true })
    setStage('idle')
    toast.success('Trial ended', { description: 'Everything in it is gone.' })
  }
}
