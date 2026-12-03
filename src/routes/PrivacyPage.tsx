import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Wordmark } from '@/components/brand/Wordmark'

const REPOSITORY = 'https://github.com/noeljj77/NoQueue'

/** What NoQueue keeps, who sees it, and how to take it away. */
export function PrivacyPage() {
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-5 py-10 sm:px-8">
      <Link to="/" aria-label="NoQueue home" className="inline-block rounded-lg">
        <Wordmark />
      </Link>
      <h1 className="font-display mt-14 text-5xl">Privacy &amp; terms</h1>
      <div className="text-muted-foreground mt-8 space-y-10 leading-relaxed">
        <p>
          NoQueue is a personal project, free, without advertising or tracking. Nothing about you is
          sold, and nothing is shared except as described here.
        </p>

        <Part title="What is kept">
          <p>
            <Strong>From Google, when you sign in:</Strong> your email address, name and photo
            address, held by the sign-in service. Your email is never shown to anyone. Your name and
            photo appear on your profile only if you choose them.
          </p>
          <p>
            <Strong>From you:</Strong> your username and profile, the titles in your library with
            their status, episodes, ratings and notes, your collections, Top 10 and showcase, your
            settings, who you follow or block, and any report you send.
          </p>
          <p>
            <Strong>If something breaks:</Strong> the error message, the kind of page and the app’s
            version, for up to 30 days. Counts of how much you search are kept briefly to share the
            catalogue’s allowance fairly.
          </p>
          <p>
            <Strong>On a trial:</Strong> nothing about you at all. A trial is walled off from
            everyone else, and it is deleted with everything in it a day after it starts, or as soon
            as you end it.
          </p>
          <p>
            <Strong>In your browser:</Strong> your sign-in and a few display choices. There are no
            advertising or analytics cookies.
          </p>
        </Part>

        <Part title="Who sees what">
          <p>
            Your profile and everything you add start private. You choose, for each title and
            collection, whether followers or everyone may see it. Ratings and notes are only ever
            seen by you. Once you’ve chosen a username, people who are signed in can find it, with
            your display name and photo.
          </p>
          <p>
            A showcase link works for anyone who has it, without an account. It’s off until you turn
            it on, and it only shows titles you’ve made Public.
          </p>
          <p>
            Profile photos and banners you upload can be opened by anyone who has their exact
            address.
          </p>
        </Part>

        <Part title="Who helps run it">
          <p>
            <Strong>Supabase</Strong> stores the data and handles sign-in, <Strong>Google</Strong>{' '}
            confirms who you are, and <Strong>Vercel</Strong> serves the pages. Searches go to{' '}
            <Strong>TMDB</Strong> and the <Strong>Tenrai</Strong> anime API from our server, without
            your name. Posters load straight from TMDB or MyAnimeList, which see your IP address as
            any website would.
          </p>
        </Part>

        <Part title="Your choices">
          <p>
            In Settings you can download everything you’ve added, and delete your account. Deleting
            removes your profile, library, images and sign-in straight away. Copies in our
            providers’ own backups go when those expire.
          </p>
        </Part>

        <Part title="Using NoQueue">
          <p>
            You must be at least 13. Don’t pretend to be someone else, harass people, upload images
            you have no right to, or try to break or overload the site. Accounts that do may be
            removed. You can block anyone, and report a profile or collection from its menu.
          </p>
          <p>
            NoQueue is offered as it is, without guarantees: it may change, be unavailable or end.
            Catalogue details come from others and may be wrong. Posters and titles belong to their
            owners. It does not host, stream or link to any video.
          </p>
        </Part>

        <Part title="Contact">
          <p>
            Questions, or a request about your data: open an issue on{' '}
            <a
              href={`${REPOSITORY}/issues`}
              className="text-foreground underline underline-offset-4"
            >
              GitHub
            </a>
            . Issues are public, so leave personal details out.
          </p>
          <p className="text-sm">Last changed 3 December 2026.</p>
        </Part>
      </div>
    </main>
  )
}

const Strong = ({ children }: { children: ReactNode }) => (
  <span className="text-foreground font-medium">{children}</span>
)

function Part({ title, children }: { title: string; children: ReactNode }) {
  const id = `privacy-${title.toLowerCase().replace(/[^a-z]+/g, '-')}`
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="font-display text-foreground text-2xl">
        {title}
      </h2>
      {children}
    </section>
  )
}
