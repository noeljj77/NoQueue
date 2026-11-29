import { Navigate, Outlet, useLocation } from 'react-router'
import { Mark } from '@/components/brand/Wordmark'
import { useAuth } from '@/features/auth/AuthProvider'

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
  if (!session) return <Navigate to="/" replace state={{ from: location.pathname }} />
  return <Outlet />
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
