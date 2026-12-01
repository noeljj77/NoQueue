import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { Mark } from '@/components/brand/Wordmark'
import { useAuth } from '@/features/auth/AuthProvider'
import { forgetReturn, rememberReturn } from '@/features/auth/returnTo'

/**
 * Guards the signed-in app. With Supabase configured, visitors without a
 * session go to the landing page. In development without configuration the
 * app stays in sample-preview mode; a production build never does.
 */
export function RequireAuth() {
  const { configured, ready, session } = useAuth()
  const location = useLocation()

  if (!configured) return import.meta.env.DEV ? <Outlet /> : <Navigate to="/" replace />
  if (!ready) return <FullScreenLoader />
  if (!session) return <ToLanding from={location.pathname + location.search} />
  return <SignedIn />
}

// Signing out also ends here, and isn't a request to come back.
let wasSignedIn = false

function SignedIn() {
  useEffect(() => {
    wasSignedIn = true
    forgetReturn()
  }, [])
  return <Outlet />
}

/** To the landing page, remembering where they were heading. */
function ToLanding({ from }: { from: string }) {
  useEffect(() => {
    if (!wasSignedIn) rememberReturn(from)
  }, [from])
  return <Navigate to="/" replace />
}

export function FullScreenLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="lamp grid min-h-dvh place-items-center">
      <div className="flex flex-col items-center gap-4">
        <Mark className="size-10 animate-pulse" />
        <span className="text-muted-foreground text-sm">{label}</span>
      </div>
    </div>
  )
}
