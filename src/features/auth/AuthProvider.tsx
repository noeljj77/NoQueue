import type { Session, User } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { authCallbackUrl } from '@/lib/config'
import { supabase } from '@/lib/supabase'

interface AuthContextValue {
  /** False until the stored session has been read. */
  ready: boolean
  session: Session | null
  user: User | null
  /** True when Supabase env vars are present. */
  configured: boolean
  /** A trial: signed in without an account, walled off and removed after a day. */
  isTrial: boolean
  signInWithGoogle: () => Promise<void>
  /** Starts a trial: no Google account needed. */
  startTrial: () => Promise<void>
  /** Local development only (seeded test accounts). */
  signInWithPassword: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(!supabase)

  useEffect(() => {
    if (!supabase) return
    let active = true
    let currentUser: string | null = null
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setSession(data.session)
      })
      .finally(() => {
        if (active) setReady(true)
      })
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      const nextUser = next?.user.id ?? null
      // Covers sign-outs and account switches made in another tab too: nothing
      // cached for one person may be shown to the next.
      if (currentUser && nextUser !== currentUser) {
        if (nextUser) void queryClient.resetQueries()
        else queryClient.clear()
      }
      currentUser = nextUser
      setSession(next)
      setReady(true)
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [queryClient])

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      session,
      user: session?.user ?? null,
      configured: !!supabase,
      isTrial: session?.user.is_anonymous === true,
      async signInWithGoogle() {
        if (!supabase) throw new Error('Sign-in isn’t connected yet.')
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: authCallbackUrl() },
        })
        if (error) throw error
      },
      async startTrial() {
        if (!supabase) throw new Error('Sign-in isn’t connected yet.')
        const { error } = await supabase.auth.signInAnonymously()
        if (error) throw error
      },
      async signInWithPassword(email, password) {
        if (!supabase) throw new Error('Sign-in isn’t connected yet.')
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      },
      async signOut() {
        if (!supabase) return
        const { error } = await supabase.auth.signOut()
        queryClient.clear()
        if (error) throw error
      },
    }),
    [ready, session, queryClient],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
