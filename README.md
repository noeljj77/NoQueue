<div align="center">

# NoQueue

**Everything you've watched, on one shelf.**

A private library for films, series and anime in any language.

[![Tests](https://github.com/noeljj77/NoQueue/actions/workflows/tests.yml/badge.svg)](https://github.com/noeljj77/NoQueue/actions/workflows/tests.yml)

[**Try it, no account needed**](https://no-queue-omega.vercel.app) &nbsp;&nbsp; [How it's built](https://no-queue-omega.vercel.app/how) &nbsp;&nbsp; [Run it yourself](#run-it-yourself)

<a href="https://no-queue-omega.vercel.app"><img src="docs/images/landing.webp" alt="The NoQueue landing page: films standing on a shelf as coloured spines, each lettered in English and its own script, with Spirited Away pulled out to show its poster" width="100%"></a>

</div>

"Have I seen this?" is harder to answer than it should be, more so when half of what you watch is in Malayalam, Tamil,
Hindi or Japanese. NoQueue remembers for you, treats every language as an equal, and lets you show friends what you've
watched without showing them everything.

**Try it first, without an account.** Pull films off the shelf on the landing page, mark the ones you've seen, and
press _Try it first_: you get a library of your own, filled with what you marked or with a sample to play with. A trial
is walled off from everyone else by the database itself and deleted a day later. Google sign-in is open to invited
testers for now.

## What it does

- **Search in any script.** Films and series from TMDB, anime from a second catalogue, searched together. If neither
  has a title, add it by hand. Seen it already? One tap on the result adds it as completed, and the + beside it puts
  it on your watchlist. Back returns to the same place in the results. Type a language ("malayalam", "tamil
  movies") to browse it, or an actor's or director's name to see everything they're in. Describe what you're after
  ("teen drama", "korean thriller", "90s anime") and it browses that, showing what it understood. Letters like ş, ı
  or é can be typed plainly: "kis uykusu" finds Kış Uykusu.
- **Every title shows its neighbours.** A film lists the rest of its collection in order, an anime its prequels and
  sequels, and anything shows more like it, each ready to add from there.
- **Pick up where you left off.** Home opens on what you're watching, one show at a time in its own colour, with the
  next ones waiting on a shelf beside it. One tap logs the next episode; an arrow or a swipe brings the next show
  forward.
- **What to watch next.** Home suggests titles from what you've finished or favourited, and says which of yours each
  comes from. No model of its own: TMDB's recommendations for up to twenty of your titles are pooled, so something
  several of them point to comes first. Below that, what's popular now, narrowed to a language or genre if you like.
- **Exact episode tracking.** Mark one episode, a season, or how far you've got. Rewatching never inflates a count, and
  a show that is still airing is never given a made-up percentage. Home says when the next episode comes out, and a
  tap logged by mistake is undone from the same message.
- **A library that says what you've completed,** with filters, optional ratings, notes and favourites.
- **Statistics.** Hours watched, worked out from each film's and episode's length, what you've finished, and your top
  genres and languages. Only you see them unless you choose to show the numbers on your profile.
- **A showcase.** Arrange what you've finished on shelves of your own: drag, colour, turn posters out, name each shelf,
  and share it with a link.
- **Collections that fill themselves.** Name one "Anime" or "Korean thrillers" and it suggests titles: first what's
  in your library that fits, then new finds like what's in it, added to both in one tap. Tick several from your library
  and add them at once. A shelf's name puts the titles that fit it first.
- **Privacy per title.** Every entry and collection is private, for followers, or public, whatever your profile is.
- **Many at once.** Select titles, or everything the current filters show, and make them Private, Followers or Public
  in one go. It works with a thumb on a phone, and can be undone.
- **Made for a phone as much as a laptop.** Add it to your home screen from Safari or Chrome and it opens full screen
  with its own icon; dialogs rise from the bottom where a thumb can reach them.
- **Dark by default,** lit like a cinema, with a light theme for daytime.
- **Profiles and friends.** Follow requests, a Top 10, collections, sections you can reorder, and blocking.

<table>
  <tr>
    <td width="50%"><img src="docs/images/library.webp" alt="The library: posters with English and original titles, favourites, status and episode progress"></td>
    <td width="50%"><img src="docs/images/title.webp" alt="The page for Severance on a band in its colour, with its status, facts, episodes and credits"></td>
  </tr>
  <tr>
    <td><img src="docs/images/home.webp" alt="Home: a greeting with totals, Frieren in progress with a button to mark episode 19 watched, and the next three shows waiting on a shelf beside it"></td>
    <td><img src="docs/images/showcase.webp" alt="A showcase: two named shelves of spines, some turned to show their posters"></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/images/phones.webp" alt="On a phone: Home with the show in progress and the next ones beside it, three titles selected in the library with buttons to make them Private, Followers or Public, and the page for Severance"></td>
  </tr>
</table>

## How it works

```mermaid
flowchart LR
  B[React app<br/>on Vercel] -- "only rows you may read" --> P[(Postgres<br/>row-level security)]
  B -- "Google sign-in or a trial" --> A[Supabase Auth]
  B -- "search and details" --> F[Edge Functions]
  F --> T[TMDB]
  F --> N[Tenrai anime API]
  F -- "cache, saved titles" --> P
```

**The database decides who sees what, not the interface.** Ratings, notes and watch history can only be read by their
owner. Friends get a fixed set of shared columns through reviewed functions, so a bug on a screen can't expose a private
title. Provider keys stay inside the Edge Functions. Signed-out visitors can call exactly two functions, and a test fails
if anyone adds a third. Trial accounts go through the same rules: nobody can find, follow or see one, and a job inside
Postgres removes each a day after it starts.

Some problems that were more interesting than they look:

- **Two catalogues, one answer.** TMDB and the anime API disagree about titles, seasons and numbering. Each sits behind
  the same adapter contract, likely duplicates are pointed out but never merged on a guess, and search carries on when
  one of them is down.
- **Counting episodes honestly.** Seasons that continue numbering from the last one, shows with no announced length, and
  series past the API's 1000-row limit all have to come out right. Episodes that haven't aired are never marked.
- **Privacy tested by trying to break it.** An end-to-end test reads every response a friend's browser receives, looking
  for private titles. It was checked by reopening two leaks on purpose, and caught both.
- **Sharing without leaking.** A showcase link works without an account and shows only titles marked Public. Making one
  private, or turning the link off, takes effect at once, and followers, strangers and blocked people are each tested.
- **Six writing systems on one shelf.** Malayalam, Tamil, Devanagari, Japanese, Korean and Latin, turned on their side,
  without clipping a vowel sign.

## Quality

| Layer         | What is checked                                                                               |
| ------------- | --------------------------------------------------------------------------------------------- |
| Database      | 268 pgTAP checks on privacy, blocking, trials, limits and integrity                           |
| Code          | 201 unit tests, strict TypeScript, ESLint                                                     |
| Whole app     | 84 Playwright tests on a production build, with the production security headers               |
| Accessibility | axe scans (WCAG 2.1 A and AA) of the pages at phone size and the main dialogs, dark and light |

The landing page, the Home band and the showcase work by keyboard alone and respect reduced motion. Not yet tested: Safari, and a screen reader by ear.

## Built with

**Frontend:** React 19, TypeScript 6, Vite 8, Tailwind CSS 4, shadcn/ui, TanStack Query 5, React Router 7, Motion<br>
**Backend:** Supabase (Postgres, Auth, Storage, Edge Functions on Deno)<br>
**Testing:** Vitest 5, Testing Library, Playwright, axe-core, pgTAP<br>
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
docs/             setup and deployment
```

[DESIGN.md](DESIGN.md) covers the visual system, [docs/setup.md](docs/setup.md) the local and hosted setup, and
[docs/deploy.md](docs/deploy.md) releases and upkeep.

## What's next

- Importing from other trackers

## Credits

<img src="src/assets/tmdb.svg" alt="TMDB" height="14">

This product uses the TMDB API but is not endorsed or certified by TMDB. Anime details come from MyAnimeList through the
unofficial Tenrai API. Posters and titles belong to their owners. NoQueue is a catalogue and a personal library: it does
not host, embed or link to streams.

Set in [Dela Gothic One](https://fonts.google.com/specimen/Dela+Gothic+One) and
[Zen Kaku Gothic New](https://fonts.google.com/specimen/Zen+Kaku+Gothic+New), both under the SIL Open Font License.
