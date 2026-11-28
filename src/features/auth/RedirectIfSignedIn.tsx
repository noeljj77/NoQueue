import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '@/features/auth/AuthProvider'

/** Signed-in visitors skip the landing page and go straight to the app. */
export function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  if (session) return <Navigate to="/app" replace />
  return children
}
