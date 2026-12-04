import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Wordmark } from '@/components/brand/Wordmark'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthProvider'
import { TryItButton } from '@/features/trial/TryItButton'

const REPOSITORY = 'https://github.com/noeljj77/NoQueue'

const stack: [string, ReactNode][] = [
  ['Interface', 'React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query, React Router'],
  ['Data and sign-in', 'Supabase: Postgres with row-level security, Auth and Storage'],
  [
    'Catalogue',
    'Edge Functions on Deno that ask TMDB and the Tenrai anime API, cache what they find and keep each person to a fair share',
  ],
  ['Hosting', 'Vercel, with a daily call that keeps the free database from pausing'],
  ['Tests', 'pgTAP, Vitest, Testing Library, Playwright and axe, on every push to GitHub'],
]

/** For the curious, and for anyone reading the code: what NoQueue is made of and why. */
export function HowPage() {
  const { session } = useAuth()
  return (
    <div className="dark bg-background text-foreground min-h-dvh [color-scheme:dark]">
      <main className="mx-auto max-w-2xl px-5 py-10 sm:px-8">
        <Link to="/" aria-label="NoQueue home" className="inline-block rounded-lg">
          <Wordmark />
        </Link>
        <h1 className="font-display mt-14 text-5xl leading-[1.05]">How it’s built</h1>
        <p className="text-muted-foreground mt-6 text-lg leading-relaxed">
          NoQueue is a library of what you’ve watched, made by one person. Most of the work you
          can’t see: it goes into making sure a private title stays private, whatever the screen
          does.
        </p>

        <dl className="mt-12 divide-y border-y">
          {stack.map(([term, detail]) => (
            <div key={term} className="grid gap-1 py-4 sm:grid-cols-[11rem_1fr] sm:gap-6">
              <dt className="text-sm font-medium">{term}</dt>
              <dd className="text-muted-foreground text-[0.9375rem] leading-relaxed">{detail}</dd>
            </div>
          ))}
        </dl>

        <div className="text-muted-foreground mt-14 space-y-12 leading-relaxed">
          <Part title="The database decides who sees what">
            <p>
              Every rule about privacy lives in Postgres, not in the interface. Your library rows,
              ratings and notes can be read by you alone. Anyone else gets a fixed set of columns,
              through a handful of reviewed functions that check follows, blocks and each title’s
              own setting.
            </p>
            <p>
              A test lists every function the API lets people call. Adding one without meaning to
              fails it. Signed-out visitors can call exactly two: one that keeps the database awake,
              and one that opens a shared showcase.
            </p>
          </Part>

          <Part title="Trying it without an account">
            <p>
              <Strong>Try it first</Strong> signs you in without a name or an email. It’s a real
              account with a library of its own, but the same database rules wall it off: nobody can
              find it, follow it or see anything in it, and it can’t reach anyone else. A job inside
              Postgres removes each trial, with everything in it, a day after it starts.
            </p>
            <p>
              Google sign-in is open to invited testers for now, so a trial is how most people get
              in.
            </p>
          </Part>

          <Part title="Two catalogues, one search">
            <p>
              Films and series come from TMDB, anime from a second catalogue. They disagree about
              titles, seasons and numbering, so each sits behind the same small contract. Likely
              duplicates are pointed out and never merged on a guess, episodes that haven’t aired
              are never marked, and search carries on when one catalogue is down.
            </p>
          </Part>

          <Part title="Tested by trying to break it">
            <p>
              The database has its own tests for privacy, blocking, limits and trials. The app is
              tested in a real browser on a production build, with an accessibility scan at phone
              size, in dark and light. One test reads every response a friend’s browser receives,
              looking for private titles.
            </p>
            <p>
              To check the tests themselves, privacy rules are broken on purpose, one at a time, to
              make sure something fails.
            </p>
          </Part>
        </div>

        <div className="mt-16 flex flex-wrap items-center gap-3 border-t pt-8">
          {session ? (
            <Button asChild size="lg">
              <Link to="/app">Back to your library</Link>
            </Button>
          ) : (
            <TryItButton goTo="/app" />
          )}
          <Button asChild size="lg" variant="outline">
            <a href={REPOSITORY}>Read the code</a>
          </Button>
        </div>
        <p className="text-muted-foreground mt-8 text-sm">
          Made by{' '}
          <a
            href="https://github.com/noeljj77"
            className="text-foreground underline underline-offset-4"
          >
            Noel John Jacob
          </a>
          .
        </p>
      </main>
    </div>
  )
}

const Strong = ({ children }: { children: ReactNode }) => (
  <span className="text-foreground font-medium">{children}</span>
)

function Part({ title, children }: { title: string; children: ReactNode }) {
  const id = `how-${title.toLowerCase().replace(/[^a-z]+/g, '-')}`
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="font-display text-foreground text-2xl">
        {title}
      </h2>
      {children}
    </section>
  )
}
