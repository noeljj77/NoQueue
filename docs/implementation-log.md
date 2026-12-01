# NoQueue — Implementation Log

Newest entries first.

## 2026-11-28 — Milestone 5 complete (hosted migration push pending)

**Done**

- Migration `20261128120000_watch_tracking.sql`: `watch_events` is the record of every viewing;
  triggers derive `episode_progress` (unique episodes, times watched, first/last dates) and the
  rewatch flags in the same transaction, on insert, edit and delete. Users can't write
  `episode_progress` directly. Episode watches must name a season, belong to series (film watches
  to films), and can't be in the future.
- Title page, series: tick episodes, "Mark all up to here", "Mark season watched", log a rewatch,
  unmark (asks first when it removes more than one viewing), "x / n watched" per season, watched
  dates and counts per episode. The entry's position moves forward to the furthest episode logged.
- Title page, films: "Watches" list with log, rewatch, edit date/time/note, delete with confirmation.
- Status suggestions after logging (Planned → Watching; every known episode → Completed; film →
  Completed), offered as a toast button, never applied silently.
- Diary page (`/history`): every viewing newest first, grouped by month and day, rewatch markers,
  notes; search by title, filters for date range, type and language (all applied in the database);
  edit and delete; "Load older watches" paging.
- Library progress now counts unique episodes, excluding specials.

**Verified**

- pgTAP: 49 checks (17 new) — four viewings of three episodes count three; rewatch flags follow
  date edits; deleting a viewing or unmarking recomputes totals; type/season/future-date rules;
  no direct progress writes; another user can't read or log on someone else's entry.
- 59 unit tests (status suggestion rules added), typecheck, lint, format, build.
- Browser (local stack): ticked episode 1, marked up to 5, logged a rewatch of 2 → still 5/28 with
  "2 times"; Diary listed six viewings with the rewatch marked; title search, type and date filters;
  a film logged twice with the second dated earlier became the first viewing, the other a rewatch;
  library card shows the 5/28 bar.

**Owner action** — push the migration to the hosted project: `npx supabase db push --remote`
(and the catalogue functions deploy, if not done yet).

**Next** — Milestone 6: profiles, collections, friends.

## 2026-11-28 — Milestone 4 complete

**Done**

- Add/edit entry dialog (`src/features/library/EntryDialog.tsx`): status, started and finished
  dates (filled in when the status implies them, never overwritten), current season and episode
  for series, optional 1–10 rating (only when ratings are on), favourite, notes with a spoiler
  flag, and visibility (Private, Followers, Public; defaults to the user's preference). Validation
  for real, non-future, in-order dates and whole numbers. Remove with confirmation.
- One entry per user per title: creating an entry that already exists (e.g. another tab) updates
  it instead. With ratings off, saves leave the stored rating untouched.
- Title page switches from "Add to library" to status, rating, favourite and "Edit entry"; a "Your
  notes" section shows dates, position and notes, with spoiler notes hidden behind a reveal button.
- Live library page: status tabs with counts that follow the other filters, search (including
  original-script titles), filters for type, language, year, genre, favourites and rating range
  (rating only when enabled), sorting, grid/list toggle, URL-synced, loading/error/empty states.
- Shared `FilterBar` (inline row, phone drawer, removable chips) now used by Search and Library.

**Verified**

- 55 unit tests, including the entry rules (dates, validation, no rating written when ratings are
  off) and library filtering, counting and sorting. Typecheck, lint, format, build.
- Browser (local stack, test account): edit Premam to Completed with rating, favourite, spoiler
  notes and Public; turned ratings off in the database, saved again, rating 9 still stored; added
  Frieren as Watching S1 E5 on a 375 px screen; favourites + title sort from the URL; removed a
  hand-added title with confirmation.
- Fixed during the check: toggle groups not filling the dialog on phones, date fields clipping at
  375 px, unnamed radio groups, and an empty progress bar for series with no logged episodes.

**Known gaps** — episode-by-episode tracking, watch events and the diary are Milestone 5. The
dashboard and profile still show sample data (Milestones 6–7).

**Next** — Milestone 5: episode progress and watch diary.

## 2026-11-28 — Milestone 3 complete (hosted function deploy pending)

**Done**

- Provider adapters behind one interface (`supabase/functions/_shared/catalog/`): TMDB (search,
  discover, details with credits, seasons, genres, languages, countries, image sizes from
  `/configuration`) and Tenrai (anime search, details, paged episodes; no key needed). Raw
  provider shapes and mapping stay inside each adapter, all validated with Zod.
- Shared contract (`contract.ts`) used by both the functions and the app (`@catalog/*` alias), so
  requests and responses are validated on both sides.
- Edge Functions: `catalog-search` (search, browse, filter metadata), `catalog-details` (details or
  one season's episodes), `save-catalog-item` (re-fetches from the provider server-side; handles
  concurrent saves; manual titles capped at 30 a day). Stable `{ error: { code, message } }`
  shape; signed-in users only.
- Reliability: `catalog_cache` memo with configurable TTLs, 8 s timeouts, two retries with
  exponential backoff for transient failures only, `Retry-After` respected (gives up beyond 5 s),
  logs never include tokens, queries or user ids. One provider failing still returns the other's
  results with a note.
- Search page: 300 ms debounce, stale requests cancelled, URL-synced filters (type, original
  language, year, genre, plus country and sort when browsing), filter drawer on phones, active
  filter chips, "Load more" pagination, cross-provider duplicates flagged not merged, source shown
  per result, "filtered here" note for filters search can't apply.
- Title page: live details, credits, external link, expandable seasons with lazily loaded episodes,
  "Add to library" (Planned, default visibility). Saved and hand-added titles open by UUID.
- Manual add dialog from the empty state and the results footer.
- TMDB attribution on `/about`, search results and title pages.

**Verified**

- Live providers through local functions: "Premam" (Malayalam), "விக்ரம்" (Tamil script), "Gangs of
  Wasseypur" (Hindi), "Frieren" (anime, flagged as a likely duplicate across TMDB and MyAnimeList),
  Malayalam language filter, Tamil browse, anime browse by score, details, TMDB seasons, Tenrai
  episodes. Concurrent saves of one title give one row; unknown id → 404; signed-out → 401.
- Browser (local stack, test account): search with filter, title page, add to library, manual add,
  filter drawer and empty state at 375 px. Fixed long single-word titles overflowing on phones.
- `npm run check` (typecheck, lint, format, 45 unit tests incl. 18 for adapters, retries and
  merging), `deno check` on all three functions, build.

**Known gaps** — the hosted project still needs `npx supabase functions deploy --remote` (owner).
The main bundle is 1.13 MB (Supabase and Zod arrived in Milestone 2); code splitting is in
Milestone 7. The approved TMDB logo isn't shown yet, only the required notice; add it before
public deployment (Milestone 8).

**Next** — Milestone 4: library and title detail (add/edit dialog, statuses, dates, rating, review).

## 2026-11-28 — Milestone 2 complete (hosted setup pending)

**Done**

- Local Supabase via the CLI (dev dependency) in Docker; `supabase/config.jsonc` redirects for
  `localhost:5173`; Google provider stub reading secrets from `supabase/.env.local`.
- Migration `20261128100000_core_schema.sql`: all spec tables with UUID keys, check constraints
  (username format, rating 1–10, season ≥ 0, episode-watch needs an episode, favourites 1–10),
  composite FKs so child rows always belong to the entry's owner, indexes, `updated_at` triggers.
- Migration `20261128100100_security.sql`: SECURITY DEFINER privacy helpers with fixed
  `search_path`; profile + preferences created on signup; follow status decided server-side
  (public → accepted, private → pending; requesters can't accept); blocking removes follows;
  `find_profiles` for discovery; RLS on every table; anon has no table access; catalogue and
  `catalog_cache` are service-role only.
- pgTAP suite `supabase/tests/database/rls.test.sql` (32 checks). It caught a real leak — shared
  collections exposed titles whose library entry was private — fixed with `is_title_hidden_from`.
- Frontend: typed Supabase client (PKCE), `AuthProvider`, `RequireAuth`, landing redirect for
  signed-in users, Google sign-in that checks the provider is enabled first, OAuth callback page,
  sign-out (rail, menu, settings), real profile/identity in the shell, profile page via RLS,
  preferences and profile visibility saved to Supabase with optimistic updates and rollback,
  account theme applied after sign-in. Seeded local test accounts + dev-only sign-in form.
- `docs/setup.md` with every local and dashboard step.

**Verified**

- `npx supabase test db`: 32/32. Typecheck, lint, format, build; 24 unit tests (incl. auth guard).
- Browser, local stack: `/library` without a session → landing; test-account sign-in → `/app` with
  the real name; ratings off and profile public saved to the database; sign out → landing; second
  account sees the first's public profile with no edit controls.
- Build contains only the public anon key (no service-role or provider secrets).

**Hosted setup (owner, same day)** — Supabase project created, migrations pushed with
`db push --remote`, Google OAuth client configured, TMDB token stored as a secret. Owner confirmed
Google sign-in works end to end on `localhost:5173` against the hosted project. Production domain
redirects still to add at deploy time.

**Next** — Milestone 3: TMDB + Tenrai adapters behind Edge Functions, universal search.

## 2026-11-28 — Milestone 1 complete

**Done**

- Visual direction "Tungsten" (owner's choice): warm ink surfaces, amber for actions/progress,
  marquee red for favourites. Tokens in `src/styles/index.css`; Daylight light theme; reduced motion.
- Signature "credit pair": every title in the Gloock display serif with its original-script title
  beneath (`TitlePair`), `lang`-tagged so Malayalam, Tamil, Devanagari and Japanese render correctly.
- shadcn/ui (Radix) primitives restyled: button (40–44px targets), dialog, drawer, toast, tabs,
  toggle group, tooltip, dropdown, switch, avatar.
- App shell: collapsible desktop rail with lamp-lit active item, sticky search ("/" shortcut),
  mobile header + account menu + bottom nav, skip link, route transition.
- Media components: `Poster` (stable 2:3 box, shimmer, typeset fallback), `PosterCard`, `MediaRow`,
  `ProgressFilament` (count instead of percentage when the total is unknown), `StatusBadge`
  (icon + label + tone), `BackdropHero`, `PosterRail`.
- Feedback: `EmptyState`, `ErrorState`, `ConfirmDialog`, `SampleDataNote`.
- Pages: landing (end-credits diary + working episode-count and visibility demos), dashboard,
  search (debounced, URL-synced, type filter), library (status tabs from URL, grid/list), profile
  (public entries only), settings (theme, ratings toggle, privacy defaults — stored locally until
  Milestone 2), title shell, about with TMDB notice, auth callback, teaching empty states.
- Sample data isolated in `src/dev/fixtures.ts`; every screen using it shows a sample note.
- Product record `PRODUCT.md`; design direction in `.impeccable/surfaces/`.

**Verified**

- Typecheck, lint, format, build pass; 20 tests (routes, sign-in fallback, status filter, ratings
  preference, credit pair, progress without total, unique-vs-total episode counts).
- Browser check at 1440×900 and 375×812, dark and light; impeccable design detector: no findings.

**Known gaps** — main bundle 708 kB (code splitting in Milestone 7). Sign-in button explains that
Supabase isn't configured and offers the sample preview until Milestone 2.

**Next** — Milestone 2: Supabase schema, RLS, Google sign-in.

## 2026-11-28 — Milestone 0 complete

**Done**

- Scaffolded React 19 + Vite 8 + TypeScript 6 (strict, `noUncheckedIndexedAccess`) from `create-vite`.
- Tailwind CSS v4 through `@tailwindcss/vite`; dark base, visible focus ring, reduced-motion reset.
- React Router v7 with a single route table (`src/app/routes.ts`) covering all 12 spec routes,
  placeholder pages and a 404.
- ESLint (typescript-eslint strict, react-hooks, react-refresh, no `any`) + Prettier with the
  Tailwind class-sorting plugin.
- Vitest + Testing Library + jsdom; router tests for rendering, 404 and route-table integrity.
- `.env.example`, `.gitignore` covering every `.env*` except the example, plan and README.

**Verified**

- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` (6 tests) pass.
- `npm run build` succeeds; `npm run dev` serves the app and every route renders.

**Decisions** — see the assumptions table in `implementation-plan.md` (React Router v7 because of
Node 22.14, TypeScript pinned to 6.0 for typescript-eslint).

**Next** — Milestone 1: propose the visual direction, then build the design system and app shell.

## Milestone 6 — Profiles, collections, friends

**Built**

- Migration `20261129100000_social.sql`: profile layout allowlist check, safe image URLs (https, or
  loopback http for local storage), reserved usernames, going public accepts pending requests,
  `get_profile_card` / `get_follow_list` / `get_my_follow_requests` / `get_my_blocks` /
  `get_profile_stats` / `get_profile_activity` (SECURITY DEFINER, privacy-filtered),
  `set_profile_favorites` / `reorder_collections` / `reorder_collection_items` (invoker), caps on
  collections (100), items (500) and reports (10/day), `profile-media` storage bucket with
  own-folder policies.
- Profile page: sections in the owner's order, Top 10, poster wall, accent theme, stats, activity,
  follower lists, follow/request/unfollow, block, report; private and blocked states; owner
  "view as You / Followers / Everyone else" preview (`asSeenBy` mirrors RLS).
- Settings › Profile editor: name, username, bio, photo and banner upload or library backdrop,
  accent, section order/visibility, shared stats, poster wall, Top 10 order.
- Collections list and page (create, edit, cover, emoji, visibility, add/remove/reorder, delete,
  hidden-title note), "Add to collection" on title pages.
- Friends page: username search, following, followers (remove), requests (accept/decline/cancel).
- Settings: profile links and blocked list with unblock.

**Verified**

- `npx supabase test db`: 90/90 (41 new). 69 unit tests; typecheck, lint, format, build.
- Browser on the local stack with two test accounts: upload (own folder only, images only), Top 10
  add/reorder, collection with a private title hidden from others, follow request → accept →
  follower sees exactly the follower preview, block removes follows and hides everything, unblock.

**Corrected the next day, before pushing**

- Private-title leak: a collection's chosen cover sat on `custom_collections`, readable by anyone who
  could see the collection, even when the owner tracked that title privately. The choice moved to
  `collection_items.is_cover` (`20261129120000_collection_cover.sql`), which the existing policy
  covers. Reproduced first, then tested by scanning every readable column: 95/95 checks.
- Cached data is now dropped when the account changes in another tab, not only on the sign-out button.
- Switches in the profile editor no longer discard unsaved name or bio text.
- The first pass had not exercised these; now checked in the browser: photo picker, rejected file
  type, library backdrop, taken and reserved usernames, poster wall, cover choice, collection delete,
  report, cancel request, decline request.

**Known limit**: anyone allowed to see an entry can read its rating and review through the API, even
when the owner has ratings turned off. The UI never shows them to others.

**Owner action**: run `npx supabase db push --remote` for the cover fix.

## Milestone 7 — Statistics and polish

**Built**

- `get_my_stats` (`20261129140000_statistics.sql`): caller's rights, own rows only, months and years
  in the viewer's time zone, missing runtimes counted so the estimate can say so.
- `/stats`: time watched, completion totals, unique episodes versus viewings, rewatches, monthly
  activity chart (year picker, hover/focus details, table), genres, languages, years, top rated
  (hidden when ratings are off). Chart colours replaced by pairs that pass the palette validator.
- Dashboard on real data: at a glance, continue watching with a "Next episode" button that follows
  the catalogue's season list and never guesses, recent diary, recently added, popular now, manual add.
- Sample data only exists in development builds; the landing page keeps its own labelled demo.
- Every page is its own chunk; React and Supabase are split out; smaller animation build; error page
  for chunks that fail to load.
- Reads that could pass the API's 1000-row limit (library, episode progress, profiles) are paged.

**Fixed along the way**

- Profile activity never showed its dates, and episode dates used the UTC day instead of the local one.
- Light-mode contrast, heading order, search landmarks, library tab panels, About landmark.

**Verified**

- `npx supabase test db`: 114/114 (19 new). 80 unit tests, typecheck, lint, format, build.
- Production build served locally: every route loads; no sample strings, with or without Supabase
  settings; signed-out landing page sends 284 KB of code (the single bundle was 1.13 MB unzipped).
- axe-core (WCAG 2 A/AA and best practice): no findings on 13 signed-in pages and the landing page,
  dark and light, desktop width, with test data. Dialogs and menus were not scanned.
- Phone width (375 px) emulated: dashboard and statistics, no sideways scrolling. No real phone yet.

**Owner action**: `npx supabase db push --remote` (cover fix and statistics).

## API privacy audit (before Milestone 8)

The app never showed these, but the API answered them. Each was reproduced as a stranger first.

- Ratings and notes of shared entries: entry rows are now owner-only; others use `get_shared_entries`.
- "Does X privately track this title?" and "did X block me?": the privacy helpers took any viewer and
  were callable. They moved to a `private` schema the API doesn't expose.
- `media_items.created_by` (set on hand-added titles) is unreadable; hand-added titles are visible
  only to their creator, people tracking them, and people they were shared with.
- `find_profiles` no longer accepts wildcards.
- `api_privacy.test.sql` (24 checks) pins the API surface: a new elevated function that isn't on the
  reviewed list fails the suite. 138/138 database checks pass.

This resolves the "known limit" noted under Milestone 6.

**Owner action**: `npx supabase db push --remote` (`20261129180000_api_privacy`).

## Milestone 8 — QA, deployment, handoff

**Built**

- Playwright suite (`e2e/`): 15 tests mapped to the acceptance criteria, on the production build with
  the production security headers, against the local stack only, with accounts made and deleted per
  test. Uses the installed Edge or Chrome.
- `vercel.json`: page addresses, content security policy and related headers, asset caching.
- `docs/deploy.md`, `docs/handoff.md`, final README.

**Found and fixed by the suite**

- The security policy would have blocked inlined fonts and zod's eval attempt (now jitless, enforced
  by a lint rule), and the inline theme script (now its own file).
- Account menu and dashboard profile link names did not match their visible initials.

**Verified**

- 138/138 database checks, 80 unit tests, 15/15 end to end in Edge and in Chrome, typecheck, lint,
  format, build, Deno check of all three functions.
- The privacy test was checked by reopening two leaks on purpose: it failed both times.
- No secret values in the git history or the bundle. The hosted functions refuse signed-out calls.

**Not verified here**: deployment itself, Google sign-in on the production address, a real phone,
Safari and Firefox, a screen reader by ear.

## After release: how far have you watched, and no dates

- Adding or editing a series asks "How far have you watched?" (not started, up to an episode, all of
  it). Completed preselects "All of it". Numbers come from the catalogue's lists; unaired episodes are
  skipped; a bad answer saves nothing.
- Episodes marked this way carry no date (`watch_events.undated`): they count towards progress, totals
  and hours, and stay out of the diary, activity and the charts by month and year. Going back on an
  answer removes marks only, never a logged viewing.
- Started and Finished dates, and the date on each watched episode, are gone from the screens. Stored
  values are kept; the finish date only orders "Recently finished".
- Fixed: after a watch change, a page load already under way could keep showing the old progress.

**Verified**: 159/159 database checks (21 new), 89 unit tests, 20/20 end to end, including a show of
more than 1,000 episodes. **Owner action**: `npx supabase db push --remote` (`watched_so_far`).

## After release: hours watched for series

- TMDB leaves `episode_run_time` empty for most shows (11 of 13 sampled), so their episodes counted as
  0 minutes. The length now falls back to the middle value of season 1's episodes, read in the same
  request. The latest episode's length was rejected: finales run long.
- Shows saved without a length get it the next time anyone opens them; a known length is never changed.

**Verified**: 91 unit tests, 159 database checks, 21/21 end to end. **Owner action**:
`npx supabase functions deploy --remote`, then open each show once.

## Library first: the diary and every date removed (owner's request, 2026-11-30)

- Gone: the Diary page, Home's diary row, dated film watches, profile Recent activity, the monthly and
  yearly charts, and the date helpers behind them. `/history` leads to the library.
- A completed film counts as watched once; it used to need a logged viewing.
- The library says how much is completed and of what, and each series shows its episode count.
- Database (`20261130100000_library_first.sql`): the activity feed function is dropped, statistics no
  longer take dates, and friends no longer receive any date (`get_shared_entries` now ranks instead).
- Stored viewings are kept, unseen: they carry episode progress and rewatch counts.

**Verified**: 150 database checks, 89 unit tests, 22/22 end to end, one of which searches every screen
and the friend's API answer for dates. **Owner action**: `npx supabase db push --remote`.

## Watched or not, and a library to show

- Search results carry your status and episode count. When the other catalogue lists a title you have,
  it says "Looks like one you have" and never merges the two.
- A profile's Completed row is now its Library: every completed title the viewer may see, by type and
  language. Nothing private shows, not even as a count or a language.

**Verified**: 91 unit tests, 24/24 end to end. No database change.

## TMDB logo

The About page carries TMDB's "Primary short" logo inside the existing notice, as their FAQ asks:
unmodified (SHA-256 matches their file), in the credits, smaller than NoQueue's own mark. A browser test
covers the size and proportions. Downloaded from themoviedb.org/about/logos-attribution with the owner's
approval.

## New fonts: Dela Gothic One and Zen Kaku Gothic New (owner's choice, 2026-11-30)

- Six directions were compared across the real app on `design/fonts` (Arima, Manjari, Yatra One,
  Truculenta, Dela, Federo); the owner chose Dela. Colours, layout and components are unchanged.
- Dela is very wide, so `font-size-adjust` draws it to a size that fits. Japanese is drawn by Dela and
  Zen Kaku; Malayalam, Tamil and Hindi by the system faces, as before.
- The Japanese font list loads after the page (69 kB compressed); the font files load only when a
  character needs them.
- Fixed on the way: a very long word in an original title ran off a phone's title page.

**Verified**: 91 unit tests, 25/25 end to end (accessibility scan, dark and light, 360px), and a pixel
check for cut-off letters in five scripts at 360 and 1280px, in Edge on Windows. **Not tested**: Safari,
Android, a real phone. No database change.

## Last episode watched is a dropdown (owner's request, 2026-11-30)

"Up to…" lists the chosen season's aired episodes, number and name, instead of asking for a number.
Choosing another season clears the episode. A hand-added title without a total, or a list that can't be
reached, still takes a typed number.

**Verified**: 94 unit tests, 26/26 end to end, and One Piece's 1180 episodes checked once by script. No database
change.

## Deployed (2026-12-01)

Live at <https://no-queue-omega.vercel.app>; the owner set up Vercel and the Supabase addresses.

**Verified from outside**: page addresses, security headers, all assets and fonts load, the browser key is
the public one, and Supabase returns sign-ins to this site and to localhost but not to an unknown
address. Hosted migrations and functions match the repository. **Not verified here**: signing in with
a Google account on the live site, a friend's account, a real phone.

## Landing page: the shelf (owner's choice, 2026-12-01)

NoQueue is now open to anyone and on the owner's resume, so the landing page is a piece of the product:
24 real titles as spines, which a visitor opens, filters by language and marks as seen before having an
account. After signing in, those are added as Completed and private. Design:
`docs/superpowers/specs/2026-12-01-landing-shelf-design.md`.

- The list is fixed in the code and the page reads nothing from the database. Posters come from TMDB.
- A title already in the library is left as it is. One that fails is kept and can be tried again; a series
  whose episodes can't be marked is taken back out, so nothing is half saved.
- Gone: the credits roll, the episode grid and privacy demos and the closing pitch.

**Verified**: 98 unit tests, 41/41 end to end, including the accessibility scan at four sizes, the arrow
keys, the mouse, a missing poster, and picks arriving, being skipped and failing. Edge on Windows only.
**Not tested**: a real phone, Safari, a live Google sign-in with picks. No database change.

Went live with a fault, found by testing the live site: with a mouse in a window under 1024px, hovering
opened a spine, the shelf scrolled, and the next spine slid under the mouse and opened too. A shelf that
scrolls now opens on click only; tests cover four narrow widths, and a script swept the wide ones.

The language row under the headline was removed the same day: the owner found it odd. `Shelf` can still
stand one language up, unused for now.
