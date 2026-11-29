import { RedirectIfSignedIn } from '@/features/auth/RedirectIfSignedIn'
import { Link } from 'react-router'
import { Wordmark } from '@/components/brand/Wordmark'
import { SignInButton } from '@/features/auth/SignInButton'
import { CreditsRoll } from '@/features/landing/CreditsRoll'
import { EpisodeGridDemo } from '@/features/landing/EpisodeGridDemo'
import { VisibilityDemo } from '@/features/landing/VisibilityDemo'

export function LandingPage() {
  return (
    <div className="relative min-h-dvh overflow-x-clip">
      {/* The lamp: one warm pool of light over the opening. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[42rem]"
        style={{
          backgroundImage:
            'radial-gradient(55% 60% at 50% -12%, oklch(0.8 0.145 72 / 0.2), transparent 70%)',
        }}
      />

      <header className="relative mx-auto flex h-20 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link to="/" aria-label="NoQueue home" className="rounded-lg">
          <Wordmark />
        </Link>
        <nav aria-label="Site" className="flex items-center gap-1 sm:gap-2">
          <Link
            to="/about"
            className="text-muted-foreground hover:text-foreground inline-flex h-10 items-center rounded-lg px-3 text-sm"
          >
            About
          </Link>
          <SignInButton label="Sign in" size="default" variant="outline" />
        </nav>
      </header>

      <main>
        <section className="relative mx-auto max-w-4xl px-5 pt-10 text-center sm:px-8 sm:pt-16">
          <h1 className="font-display text-[clamp(2.6rem,7.2vw,5.25rem)] leading-[1.02] tracking-[-0.02em]">
            Every film, series and anime you watch, in one diary.
          </h1>
          <p className="text-muted-foreground mx-auto mt-6 max-w-2xl text-base leading-relaxed sm:text-lg">
            Log what you’ve seen in Malayalam, Tamil, Hindi, English, Japanese — any language. Track
            every episode, keep it private, and share only what you choose.
          </p>
          <div className="mt-9 flex flex-col items-center gap-3">
            <SignInButton />
            <p className="text-muted-foreground text-sm">Private by default.</p>
          </div>

          <div className="mt-14 sm:mt-16">
            <CreditsRoll />
          </div>
        </section>

        <section
          aria-labelledby="episodes-heading"
          className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-24 sm:px-8 md:grid-cols-[1fr_1.1fr] md:gap-16 md:py-32"
        >
          <div>
            <h2 id="episodes-heading" className="font-display text-4xl leading-tight sm:text-5xl">
              Every episode, exactly.
            </h2>
            <p className="text-muted-foreground mt-5 max-w-md leading-relaxed">
              Mark one episode or a whole season. Rewatch one and it’s logged again without counting
              twice. Shows that are still airing get a count, never a guessed percentage.
            </p>
          </div>
          <EpisodeGridDemo />
        </section>

        <section
          aria-labelledby="privacy-heading"
          className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-24 sm:px-8 md:grid-cols-[1.1fr_1fr] md:gap-16 md:pb-32"
        >
          <div className="md:order-2">
            <h2 id="privacy-heading" className="font-display text-4xl leading-tight sm:text-5xl">
              Private until you say otherwise.
            </h2>
            <p className="text-muted-foreground mt-5 max-w-md leading-relaxed">
              Each entry and collection has its own setting. Make your profile public and your
              library still stays yours — follow friends and see only what they chose to share.
            </p>
          </div>
          <div className="md:order-1">
            <VisibilityDemo />
          </div>
        </section>

        <section className="relative overflow-hidden border-t">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'radial-gradient(50% 90% at 50% 0%, oklch(0.8 0.145 72 / 0.14), transparent 70%)',
            }}
          />
          <div className="relative mx-auto flex max-w-3xl flex-col items-center px-5 py-24 text-center sm:py-28">
            <h2 className="font-display text-4xl leading-tight sm:text-6xl">
              Start your diary tonight.
            </h2>
            <p className="text-muted-foreground mt-4">
              One Google account. Your first entry takes a few seconds.
            </p>
            <SignInButton className="mt-8" />
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="text-muted-foreground mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
          <Link to="/about" className="hover:text-foreground underline-offset-4 hover:underline">
            About &amp; credits
          </Link>
        </div>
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
