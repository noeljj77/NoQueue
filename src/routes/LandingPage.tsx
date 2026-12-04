import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Wordmark } from '@/components/brand/Wordmark'
import { RedirectIfSignedIn } from '@/features/auth/RedirectIfSignedIn'
import { SignInButton } from '@/features/auth/SignInButton'
import { loadPicks, savePicks } from '@/features/landing/picks'
import { Shelf } from '@/features/landing/Shelf'
import { shelfTitles } from '@/features/landing/shelfTitles'
import { TryItButton } from '@/features/trial/TryItButton'

const items = shelfTitles.map((t) => ({
  ...t,
  posterUrl: `https://image.tmdb.org/t/p/w500/${t.poster}`,
}))
// Manjummel Boys: a poster that reads at a glance, a third of the way along.
const FIRST_OPEN = 'tmdb-movie-1069945'

/** One screen: a shelf to play with, what it is, and the way in. Always dark. */
export function LandingPage() {
  const [picked, setPicked] = useState(() => loadPicks().map((t) => t.id))
  const seen = useMemo(() => new Set(picked), [picked])

  function toggleSeen(id: string) {
    const next = seen.has(id) ? picked.filter((p) => p !== id) : [...picked, id]
    setPicked(next)
    savePicks(next)
  }

  return (
    <div className="dark bg-background text-foreground flex min-h-dvh flex-col [color-scheme:dark]">
      <header className="flex items-center justify-between gap-4 px-5 pt-5 pb-4 sm:px-10 sm:pt-6">
        <Link to="/" aria-label="NoQueue home" className="rounded-lg">
          <Wordmark />
        </Link>
        <nav aria-label="Site" className="flex items-center gap-1 sm:gap-3">
          <Link
            to="/how"
            className="text-muted-foreground hover:text-foreground inline-flex h-11 items-center rounded-lg px-2 text-[0.9375rem] sm:px-3"
          >
            How it’s built
          </Link>
          <a
            href="https://github.com/noeljj77/NoQueue"
            className="text-muted-foreground hover:text-foreground hidden h-11 items-center rounded-lg px-3 text-[0.9375rem] sm:inline-flex"
          >
            GitHub
          </a>
          <SignInButton label="Sign in" size="default" variant="outline" />
        </nav>
      </header>

      <main className="flex flex-1 flex-col">
        <div className="relative min-h-[18rem] flex-1 lg:min-h-[20rem]">
          <Shelf
            label="A shelf of films and series"
            items={items}
            seen={seen}
            onToggleSeen={toggleSeen}
            initialId={FIRST_OPEN}
          />
        </div>

        <div className="flex flex-col gap-7 px-5 pt-7 pb-6 sm:px-10 lg:flex-row lg:items-end lg:justify-between">
          <h1 className="font-display text-[clamp(2.1rem,min(4.7vw,8.4vh),4.75rem)] leading-[1.06]">
            Everything you’ve watched, <span className="sm:block">on one shelf.</span>
          </h1>
          <div className="flex flex-col gap-2.5 max-lg:w-full max-lg:max-w-sm lg:items-end">
            <TryItButton picked={picked.length} className="w-full lg:w-auto lg:min-w-56" />
            <p className="text-muted-foreground text-sm">No account needed. Yours for a day.</p>
          </div>
        </div>
      </main>

      <footer className="text-muted-foreground flex flex-col gap-x-8 gap-y-2 px-5 pb-5 text-xs sm:px-10 lg:flex-row lg:justify-between">
        <p>
          Private by default.{' '}
          <Link to="/privacy" className="hover:text-foreground underline underline-offset-4">
            Privacy &amp; terms
          </Link>{' '}
          <Link to="/about" className="hover:text-foreground ml-3 underline underline-offset-4">
            About &amp; credits
          </Link>
        </p>
        <p>
          Made by{' '}
          <a
            href="https://github.com/noeljj77"
            className="hover:text-foreground underline underline-offset-4"
          >
            Noel John Jacob
          </a>
        </p>
        <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      </footer>
    </div>
  )
}

/** The landing page, skipped for people who are already signed in. */
export function LandingRoute() {
  return (
    <RedirectIfSignedIn>
      <LandingPage />
    </RedirectIfSignedIn>
  )
}
