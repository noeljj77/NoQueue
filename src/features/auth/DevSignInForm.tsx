import { problem } from '@/lib/problem'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/features/auth/AuthProvider'

/**
 * LOCAL DEVELOPMENT ONLY — rendered only when the app runs in dev mode against
 * a localhost Supabase. Signs in with the test accounts from supabase/seed.sql.
 */
export function DevSignInForm({ onSignedIn }: { onSignedIn?: () => void }) {
  const { signInWithPassword } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      await signInWithPassword(email.trim(), password)
      onSignedIn?.()
      navigate('/app')
    } catch (err) {
      setError(problem(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-dashed p-4">
      <p className="text-muted-foreground text-xs">
        Local development: sign in with a test account from{' '}
        <code className="text-foreground">supabase/seed.sql</code>.
      </p>
      <div className="space-y-1.5">
        <Label htmlFor="dev-email">Email</Label>
        <Input
          id="dev-email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="dev-password">Password</Label>
        <Input
          id="dev-password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'dev-signin-error' : undefined}
        />
      </div>
      {error && (
        <p id="dev-signin-error" role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? 'Signing in…' : 'Sign in with test account'}
      </Button>
    </form>
  )
}
