<div align="center">

# NoQueue

**Everything you've watched, on one shelf.**

A private library for films, series and anime in any language.

[**Open the live site**](https://no-queue-omega.vercel.app) &nbsp;&nbsp; [How it works](#how-it-works) &nbsp;&nbsp; [Run it yourself](#run-it-yourself)

<a href="https://no-queue-omega.vercel.app"><img src="docs/images/landing.webp" alt="The NoQueue landing page: films standing on a shelf as coloured spines, each lettered in English and its own script, with Spirited Away pulled out to show its poster" width="100%"></a>

</div>

"Have I seen this?" is harder to answer than it should be, more so when half of what you watch is in Malayalam, Tamil,
Hindi or Japanese. NoQueue remembers for you, treats every language as an equal, and lets you show friends what you've
watched without showing them everything.

You can use the landing page before making an account: pull films off the shelf, mark the ones you've seen, and they
are waiting in your library when you sign in.

## What it does

- **Search in any script.** Films and series from TMDB, anime from a second catalogue, searched together. If neither
  has a title, add it by hand.
- **Exact episode tracking.** Mark one episode, a season, or how far you've got. Rewatching never inflates a count, and
  a show that is still airing is never given a made-up percentage.
- **A library that says what you've completed,** with filters, optional ratings, notes and favourites.
- **Privacy per title.** Every entry and collection is private, for followers, or public, whatever your profile is.
- **Profiles and friends.** Follow requests, a Top 10, collections, sections you can reorder, and blocking.

<table>
  <tr>
    <td width="50%"><img src="docs/images/library.webp" alt="The library: posters with English and original titles, status and episode progress"></td>
    <td width="50%"><img src="docs/images/title.webp" alt="The page for Severance, with its backdrop, status and credits"></td>
  </tr>
  <tr>
    <td><img src="docs/images/home.webp" alt="Home: totals, and series in progress with a button for the next episode"></td>
    <td><img src="docs/images/phones.webp" alt="The landing page, library and a title page on a phone"></td>
  </tr>
</table>

## How it works

```mermaid
flowchart LR
  B[React app<br/>on Vercel] -- "only rows you may read" --> P[(Postgres<br/>row-level security)]
  B -- "Google sign-in" --> A[Supabase Auth]
  B -- "search and details" --> F[Edge Functions]
  F --> T[TMDB]
  F --> N[Tenrai anime API]
  F -- "cache, saved titles" --> P
```

**The database decides who sees what, not the interface.** Ratings, notes and watch history can only be read by their
owner. Friends get a fixed set of shared columns through reviewed functions, so a bug on a screen can't expose a private
title. Provider keys stay inside the Edge Functions.

Some problems that were more interesting than they look:

- **Two catalogues, one answer.** TMDB and the anime API disagree about titles, seasons and numbering. Each sits behind
  the same adapter contract, likely duplicates are pointed out but never merged on a guess, and search carries on when
  one of them is down.
- **Counting episodes honestly.** Seasons that continue numbering from the last one, shows with no announced length, and
  series past the API's 1000-row limit all have to come out right. Episodes that haven't aired are never marked.
- **Privacy tested by trying to break it.** An end-to-end test reads every response a friend's browser receives, looking
  for private titles. It was checked by reopening two leaks on purpose, and caught both.
- **Six writing systems on one shelf.** Malayalam, Tamil, Devanagari, Japanese, Korean and Latin, turned on their side,
  without clipping a vowel sign.

## Quality

| Layer         | What is checked                                                                               |
| ------------- | --------------------------------------------------------------------------------------------- |
| Database      | 150 pgTAP checks on privacy, blocking, limits and integrity                                   |
| Code          | 99 unit tests, strict TypeScript, ESLint                                                      |
| Whole app     | 41 Playwright tests on a production build, with the production security headers               |
| Accessibility | axe scans (WCAG 2.1 A and AA) of the pages at phone size and the main dialogs, dark and light |

The landing page works by keyboard alone and respects reduced motion. Not yet tested: Safari, and a screen reader by ear.

## Built with

**Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui, TanStack Query, React Router, Motion<br>
**Backend:** Supabase (Postgres, Auth, Storage, Edge Functions on Deno)<br>
**Testing:** Vitest, Testing Library, Playwright, axe-core, pgTAP<br>
**Hosting:** Vercel

## Run it yourself

You need Node 22 or newer. Without any keys, the app opens on sample data:

```bash
git clone https://github.com/noeljj77/NoQueue.git
cd NoQueue
npm install
npm run dev
```

For the real thing you also need Docker and a free TMDB token: follow [docs/setup.md](docs/setup.md).

```bash
npx supabase start   # local database, sign-in and storage
npm run check        # types, lint, formatting and unit tests
npm run test:db      # database checks
npm run test:e2e     # browser tests against the local stack
```

## Finding your way around

```
src/features/     one folder per area: library, catalog, watch, social, landing...
src/components/   shared interface pieces
src/routes/       one file per page
supabase/         migrations, Edge Functions and database tests
e2e/              browser tests
docs/             setup, deployment, design decisions and a build log
```

[DESIGN.md](DESIGN.md) covers the visual system and [docs/implementation-log.md](docs/implementation-log.md) how it was
built, including what went wrong.

## What's next

- A library showcase: your own shelf, arranged your way, to share
- Trying it without an account
- Account deletion and data export from Settings

## Credits

<img src="src/assets/tmdb.svg" alt="TMDB" height="14">

This product uses the TMDB API but is not endorsed or certified by TMDB. Anime details come from MyAnimeList through the
unofficial Tenrai API. Posters and titles belong to their owners. NoQueue is a catalogue and a personal library: it does
not host, embed or link to streams.

Set in [Dela Gothic One](https://fonts.google.com/specimen/Dela+Gothic+One) and
[Zen Kaku Gothic New](https://fonts.google.com/specimen/Zen+Kaku+Gothic+New), both under the SIL Open Font License.
