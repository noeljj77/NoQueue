import { GalleryVerticalEnd } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { Wordmark } from '@/components/brand/Wordmark'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { NotConnected } from '@/components/feedback/NotConnected'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/AuthProvider'
import { SignInButton } from '@/features/auth/SignInButton'
import { useShowcase } from '@/features/showcase/queries'
import { ShowcaseView } from '@/features/showcase/ShowcaseView'

/** Someone's showcase at its public link, for people without an account too. Always dark. */
export function SharedShowcasePage() {
  const { username = '' } = useParams()
  const { configured, session } = useAuth()
  useUnlisted()

  return (
    <div className="dark bg-background text-foreground flex min-h-dvh flex-col [color-scheme:dark]">
      <header className="flex items-center justify-between gap-4 px-5 pt-5 pb-4 sm:px-10 sm:pt-6">
        <Link to="/" aria-label="NoQueue home" className="rounded-lg">
          <Wordmark />
        </Link>
        {session ? (
          <Button asChild variant="outline">
            <Link to="/app">Your library</Link>
          </Button>
        ) : (
          <SignInButton label="Sign in" size="default" variant="outline" />
        )}
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-5 pt-6 pb-16 sm:px-10">
        {configured ? <Shared username={username} signedIn={!!session} /> : <NotConnected />}
      </main>
      <footer className="text-muted-foreground flex flex-col gap-x-8 gap-y-2 px-5 pb-5 text-xs sm:px-10 lg:flex-row lg:justify-between">
        <p>
          <Link to="/" className="hover:text-foreground underline underline-offset-4">
            Make your own on NoQueue
          </Link>{' '}
          <Link to="/privacy" className="hover:text-foreground ml-3 underline underline-offset-4">
            Privacy &amp; terms
          </Link>
        </p>
        <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      </footer>
    </div>
  )
}

function Shared({ username, signedIn }: { username: string; signedIn: boolean }) {
  const showcase = useShowcase(username)
  const name = showcase.data?.displayName
  useEffect(() => {
    if (!name) return
    const before = document.title
    document.title = `${name}’s showcase · NoQueue`
    return () => {
      document.title = before
    }
  }, [name])

  if (showcase.isError)
    return (
      <>
        <h1 className="sr-only">Showcase</h1>
        <ErrorState message={showcase.error.message} onRetry={() => void showcase.refetch()} />
      </>
    )
  if (showcase.isPending)
    return (
      <div role="status" aria-label="Loading the showcase" className="space-y-8">
        <Skeleton className="h-14 w-80 max-w-full" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    )
  if (!showcase.data)
    return (
      <>
        <h1 className="sr-only">Showcase</h1>
        <EmptyState icon={GalleryVerticalEnd} title="Nothing to see here">
          There’s no showcase at this address, or its owner isn’t sharing it.
        </EmptyState>
      </>
    )
  return (
    <>
      <h1 className="font-display text-[clamp(2.1rem,5vw,4.5rem)] leading-[1.06] [overflow-wrap:anywhere]">
        {showcase.data.displayName}’s showcase
      </h1>
      <p className="text-muted-foreground mt-3">@{showcase.data.username}</p>
      <div className="mt-10">
        <ShowcaseView showcase={showcase.data} links={signedIn} />
      </div>
    </>
  )
}

/** Shared with people, not with search engines. */
function useUnlisted() {
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex'
    document.head.append(meta)
    return () => meta.remove()
  }, [])
}
