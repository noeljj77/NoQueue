import { Link } from 'react-router'
import { Wordmark } from '@/components/brand/Wordmark'
import { isSupabaseConfigured } from '@/lib/config'

/** OAuth return page. Completes the Supabase session in Milestone 2. */
export function AuthCallbackPage() {
  return (
    <main className="lamp grid min-h-dvh place-items-center px-5">
      <div className="flex max-w-sm flex-col items-center text-center">
        <Wordmark />
        <h1 className="font-display mt-8 text-3xl">
          {isSupabaseConfigured ? 'Signing you in…' : 'Sign-in isn’t connected yet'}
        </h1>
        <p className="text-muted-foreground mt-3 text-sm">
          {isSupabaseConfigured
            ? 'This takes a moment.'
            : 'Google sign-in needs the project setup in docs/setup.md first.'}
        </p>
        <Link to="/" className="mt-6 text-sm underline underline-offset-4">
          Back to the start
        </Link>
      </div>
    </main>
  )
}
