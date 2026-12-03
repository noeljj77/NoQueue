import { AuthError } from '@supabase/supabase-js'
import { LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthProvider'
import { cn } from '@/lib/utils'

/** In without an account: a trial that is walled off and removed after a day. */
export function TryItButton({
  picked = 0,
  goTo,
  className,
}: {
  picked?: number
  /** Where to go once it has started, on pages that don't move on by themselves. */
  goTo?: string
  className?: string
}) {
  const { configured, startTrial } = useAuth()
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)

  async function onClick() {
    if (!configured) {
      // Without keys, the development build has sample data to look at instead.
      if (import.meta.env.DEV) navigate('/app')
      else toast.error('Sign-in isn’t connected yet')
      return
    }
    setPending(true)
    try {
      await startTrial()
      if (goTo) navigate(goTo)
    } catch (error) {
      setPending(false)
      toast.error('Couldn’t start a trial', {
        description:
          error instanceof AuthError && error.status === 429
            ? 'Too many trials from this network in the last hour. Try again later.'
            : error instanceof Error
              ? error.message
              : String(error),
      })
    }
  }

  return (
    <Button size="lg" onClick={() => void onClick()} disabled={pending} className={cn(className)}>
      {pending && <LoaderCircle data-icon="inline-start" aria-hidden className="animate-spin" />}
      {picked > 0 ? `Try it with my ${picked}` : 'Try it first'}
    </Button>
  )
}
