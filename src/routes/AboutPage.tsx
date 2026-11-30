import { Link } from 'react-router'
import { Wordmark } from '@/components/brand/Wordmark'

export function AboutPage() {
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-5 py-10 sm:px-8">
      <Link to="/" aria-label="NoQueue home" className="inline-block rounded-lg">
        <Wordmark />
      </Link>
      <h1 className="font-display mt-14 text-5xl">About &amp; credits</h1>
      <div className="text-muted-foreground mt-8 space-y-6 leading-relaxed">
        <p>
          <span className="text-foreground">NoQueue</span> is a personal library for films, series
          and anime. It is a catalogue and tracker — it does not host, stream or link to any video.
        </p>

        <section aria-labelledby="data-heading" className="space-y-3">
          <h2 id="data-heading" className="font-display text-foreground text-2xl">
            Catalogue data
          </h2>
          <p>
            Film and TV information and images are provided by{' '}
            <a
              href="https://www.themoviedb.org/"
              target="_blank"
              rel="noreferrer"
              className="text-foreground underline"
            >
              The Movie Database (TMDB)
            </a>
            .
          </p>
          <p className="bg-card text-foreground rounded-xl border p-4">
            This product uses the TMDB API but is not endorsed or certified by TMDB.
          </p>
          <p>
            Additional anime information may come from{' '}
            <a
              href="https://api.tenrai.org/documentation"
              target="_blank"
              rel="noreferrer"
              className="text-foreground underline"
            >
              Tenrai
            </a>
            , an unofficial MyAnimeList catalogue API. Catalogues are never complete; titles can be
            added manually.
          </p>
        </section>

        <p className="text-sm">Version {__APP_VERSION__}</p>
      </div>
    </main>
  )
}
