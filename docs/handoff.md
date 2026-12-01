# NoQueue — handoff

A private-by-default library of the films, series and anime you've watched, open to anyone. It shows what and how much, never when.

## What's implemented

- **Sign-in** with Google; profile and preferences are created on first sign-in.
- **Search** across TMDB (films, series) and Tenrai (anime), any script, with filters; add by hand.
- **Library**: status, how much is completed and of what, optional 1–10 rating, notes with spoiler cover, favourites,
  per-entry visibility, filters and sorting.
- **Watching**: how far you've watched, episode by episode; rewatching never inflates the counts.
- **Collections**: covers, ordering, visibility.
- **Profiles**: photo, banner, accent, section order, Top 10, shared stats, "view as" preview.
- **Friends**: find by username, follow, requests, block, report.
- **Statistics** and a home page on real data.
- Dark and light themes, phone layout, keyboard and screen-reader support.

## Commands

| Task                    | Command                                                |
| ----------------------- | ------------------------------------------------------ |
| Install                 | `npm install`                                          |
| Run                     | `npm run dev`                                          |
| All code checks         | `npm run check`                                        |
| Database tests          | `npx supabase start`, then `npm run test:db`           |
| End-to-end tests        | `npm run test:e2e` (local stack and functions running) |
| Build                   | `npm run build`                                        |
| Update hosted database  | `npx supabase db push --remote`                        |
| Update hosted functions | `npx supabase functions deploy --remote`               |

## Where credentials live

| Credential                  | Where                                                             |
| --------------------------- | ----------------------------------------------------------------- |
| Supabase URL and anon key   | `.env.local`; the host's environment variables (both public)      |
| TMDB read token             | Supabase Edge Function secret (`supabase/functions/.env` locally) |
| Google client ID and secret | Supabase → Authentication → Providers                             |
| Service-role key            | Only inside Edge Functions, provided by Supabase                  |

Scanned: none of the secret ones are in the git history or the built app.

## How privacy is enforced

The database decides, not the screen. Entry rows (rating, notes) are readable only by their owner;
others get the shared columns through `get_shared_entries`. Watch history is owner-only. Privacy
helpers live in the `private` schema, which the API doesn't expose, and `api_privacy.test.sql` fails if
a new elevated function appears without review.

## Tests

- 150 database checks, 99 unit tests, 41 end-to-end tests mapped to the spec's acceptance criteria.
- The privacy end-to-end test reads every response a friend's browser receives. It was checked by
  reopening two leaks on purpose: it caught both.
- Accessibility scan (axe, WCAG 2.1 A/AA) on every page at phone width and on the main dialogs, dark
  and light.

**Not run:** a screen reader by ear; the Google sign-in screen itself automatically (tests
use local accounts; Google sign-in was confirmed by hand, live); Safari and Firefox; load.

## Known limits

- **Profile photos and banners** are public to anyone who has their exact address.
- **Shared statistics** count private titles too (the editor says so).
- **Hours watched** are estimates from catalogue runtimes; viewings without one are left out.
- **Tenrai** is in beta and can be down or slow; search then carries on with TMDB alone.
- **Catalogue coverage**: regional titles missing from TMDB need adding by hand.
- **TMDB** is licensed for personal, non-commercial use.
- **Reports** have no admin screen; read them in Supabase's table editor.
- **Deleting an account** has no button; delete the user in Supabase → Authentication and everything
  they own goes with it, except uploaded images (Storage → `profile-media`).

## Still to do by the owner

Deployed on 2026-12-01: <https://no-queue-omega.vercel.app>. Google sign-in, and picks from the landing page, confirmed on a phone by the owner.

## Suggested next

Account deletion and data export from Settings, then an import from Letterboxd or MyAnimeList.
Deferred by the spec and not started: recommendations, "what should I watch tonight?".
