import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useAuth } from '@/features/auth/AuthProvider'
import { DevSignInForm } from '@/features/auth/DevSignInForm'
import { isGoogleEnabled } from '@/features/auth/authSettings'
import { isLocalSupabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'

interface SignInButtonProps {
  label?: string
  size?: 'default' | 'lg' | 'sm'
  variant?: 'default' | 'outline' | 'ghost'
  className?: string
}

type Blocker = 'not-configured' | 'google-disabled' | null

/**
 * "Continue with Google". Checks the Supabase auth settings first so a
 * missing provider shows a clear explanation instead of a raw error page.
 */
export function SignInButton({
  label = 'Continue with Google',
  size = 'lg',
  variant = 'default',
  className,
}: SignInButtonProps) {
  const { configured, signInWithGoogle } = useAuth()
  const [blocker, setBlocker] = useState<Blocker>(null)
  const [pending, setPending] = useState(false)

  async function onClick() {
    if (!configured) {
      setBlocker('not-configured')
      return
    }
    setPending(true)
    try {
      if (!(await isGoogleEnabled())) {
        setBlocker('google-disabled')
        return
      }
      await signInWithGoogle() // navigates away to Google
    } catch (error) {
      toast.error('Couldn’t start Google sign-in', {
        description: error instanceof Error ? error.message : String(error),
      })
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <Button
        size={size}
        variant={variant}
        onClick={onClick}
        disabled={pending}
        className={cn(className)}
      >
        {variant === 'default' && <GoogleMark />}
        {label}
      </Button>
      <Dialog open={blocker !== null} onOpenChange={(open) => !open && setBlocker(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {blocker === 'google-disabled'
                ? 'Google sign-in isn’t switched on yet'
                : 'Sign-in isn’t connected yet'}
            </DialogTitle>
            <DialogDescription>
              {blocker === 'google-disabled'
                ? 'The Supabase project is running, but its Google provider still needs a Google OAuth client (see docs/setup.md).'
                : 'Google sign-in needs the Supabase project and Google OAuth client set up first (see docs/setup.md).' +
                  (import.meta.env.DEV ? ' Until then you can look around with sample data.' : '')}
            </DialogDescription>
          </DialogHeader>
          {blocker === 'google-disabled' && isLocalSupabase && (
            <DevSignInForm onSignedIn={() => setBlocker(null)} />
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setBlocker(null)}>
              Close
            </Button>
            {import.meta.env.DEV && blocker === 'not-configured' && (
              <Button asChild>
                <Link to="/app">Preview with sample data</Link>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Google "G" logo, as required next to Google sign-in buttons. */
function GoogleMark() {
  return (
    <span
      data-icon="inline-start"
      className="grid size-5 place-items-center rounded-full bg-white"
      aria-hidden
    >
      <svg viewBox="0 0 48 48" className="size-3.5">
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </svg>
    </span>
  )
}
