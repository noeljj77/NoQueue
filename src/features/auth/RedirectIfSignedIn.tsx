import { useEffect, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '@/features/auth/AuthProvider'
import { returnPath } from '@/features/auth/returnTo'

/** Signed-in visitors skip the landing page and go straight to the app. */
export function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  if (session) return <ToApp />
  return children
}

function ToApp() {
  const navigate = useNavigate()
  useEffect(() => {
    navigate(returnPath(), { replace: true })
  }, [navigate])
  return null
}
