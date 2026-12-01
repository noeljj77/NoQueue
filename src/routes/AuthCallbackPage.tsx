import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Wordmark } from '@/components/brand/Wordmark'
import { useAuth } from '@/features/auth/AuthProvider'
import { returnPath } from '@/features/auth/returnTo'

/**
 * OAuth return page. supabase-js exchanges the PKCE code from the URL on load;
 * this page waits for the session, then continues to the app.
 */
export function AuthCallbackPage() {
  const { configured, ready, session } = useAuth()
  const navigate = useNavigate()
  const [error] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    const hash = new URLSearchParams(window.location.hash.slice(1))
    return params.get('error_description') ?? hash.get('error_description')
  })
  const [timedOut, setTimedOut] = useState(false)

  useEffect(() => {
    if (session) navigate(returnPath(), { replace: true })
  }, [session, navigate])

  useEffect(() => {
    const timer = window.setTimeout(() => setTimedOut(true), 10_000)
    return () => window.clearTimeout(timer)
  }, [])

  let title = 'Signing you in…'
  let message = 'This takes a moment.'
  if (!configured) {
    title = 'Sign-in isn’t connected yet'
    message = 'Google sign-in needs the project setup in docs/setup.md first.'
  } else if (error) {
    title = 'Sign-in didn’t finish'
    message = error
  } else if (ready && !session && timedOut) {
    title = 'Sign-in didn’t finish'
    message = 'No session came back from Google. Try signing in again.'
  }

  return (
    <main className="lamp grid min-h-dvh place-items-center px-5">
      <div className="flex max-w-sm flex-col items-center text-center" role="status">
        <Wordmark />
        <h1 className="font-display mt-8 text-3xl">{title}</h1>
        <p className="text-muted-foreground mt-3 text-sm">{message}</p>
        <Link to="/" className="mt-6 text-sm underline underline-offset-4">
          Back to the start
        </Link>
      </div>
    </main>
  )
}
