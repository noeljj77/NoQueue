import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { deleteAccount } from '@/features/account/data'
import { useMyProfile } from '@/features/account/queries'
import { useAuth } from '@/features/auth/AuthProvider'

/** Ends a trial now: everything in it is deleted, as it would be after a day. */
export function useEndTrial() {
  const { signOut } = useAuth()
  const profile = useMyProfile()
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)

  async function end() {
    const username = profile.data?.username
    if (!username || pending) return
    setPending(true)
    try {
      await deleteAccount(username)
    } catch (error) {
      setPending(false)
      toast.error('Couldn’t end the trial', {
        description: error instanceof Error ? error.message : String(error),
      })
      return
    }
    // The sign-in is already gone; this only clears it from the browser.
    await signOut().catch(() => {})
    navigate('/', { replace: true })
    toast.success('Trial ended', { description: 'Everything in it is gone.' })
  }

  return { end, pending }
}
