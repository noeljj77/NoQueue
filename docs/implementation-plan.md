# NoQueue — Implementation Plan

Source spec: `noqueue_claude_build_prompt.md` (v1.0, 28 Nov 2026). This file tracks milestones and
records every assumption made where the spec left a choice open.

## Milestones

### Milestone 0 — Repository audit and plan

- [x] Audit repository (empty, `main` branch, remote `noeljj77/NoQueue`)
- [x] Scaffold React + Vite + TypeScript (strict)
- [x] Tailwind CSS v4, React Router, `@/` path alias
- [x] ESLint (typescript-eslint strict, react-hooks) + Prettier
- [x] Vitest + React Testing Library + jsdom
- [x] Route table for every spec route, with placeholder pages and a 404
- [x] `docs/implementation-plan.md`, `docs/implementation-log.md`, `.env.example`, `README.md`
- [x] Verify dev server, build, typecheck, lint, format and tests

### Milestone 1 — Design foundation and navigation

- [x] Agree the visual direction with the owner — "Tungsten" chosen
- [x] Design tokens, fonts (Gloock + Schibsted Grotesk), Tungsten/Daylight themes, reduced motion
- [x] shadcn/ui primitives, customised: dialog, drawer, toast, menu, tabs, tooltip, switch
- [x] App shell: collapsible desktop rail, mobile header + bottom nav, global search ("/" shortcut)
- [x] Poster card, list row, credit-pair titles, hero/backdrop, skeletons, empty/error states
- [x] Landing, dashboard, search, library, profile and settings shells (fixtures in `src/dev`)
- [ ] Route-level code splitting (bundle is 708 kB) — moved to Milestone 7 performance pass

### Milestone 2 — Supabase, Google auth, database

- [x] Migrations: profiles, preferences, media items/sources, library entries, watch events,
      episode progress, collections, favourites, follows, blocks, reports, catalog cache
- [x] Indexes, constraints, profile-on-signup trigger, RLS on every user-owned table
- [x] Supabase client, auth state, Google OAuth, callback, sign-out, protected routes
- [x] `docs/setup.md` with exact dashboard steps
- [x] RLS tests: user A cannot read or edit user B's private data (32 pgTAP checks)
- [x] Owner: hosted Supabase project + Google OAuth client — done; Google sign-in confirmed working

### Milestone 3 — Catalogue integrations and search

- [x] Provider interface + TMDB adapter + Tenrai adapter (Edge Functions)
- [x] `catalog-search`, `catalog-details`, `save-catalog-item` functions with Zod validation
- [x] Server-side cache with configurable TTL, bounded retries, `Retry-After`
- [x] Debounced/cancellable search, cautious merge, filters, pagination, partial-failure notes
- [x] Manual add fallback; TMDB attribution on `/about`, search and title pages
- [x] Owner: deploy the three functions to the hosted project (`docs/setup.md` step 5)

### Milestone 4 — Library and title detail

- [x] Title detail page; add/edit dialog; one entry per user per media item
- [x] Status, dates, favourite, visibility, optional rating, review with spoiler flag
- [x] Library tabs, grid/list, sort, search and filters

### Milestone 5 — Episode progress and watch diary

- [x] Season/episode browser, mark (un)watched, bulk mark, date edit
- [x] Transactional watch-event + episode-progress triggers; rewatches never inflate unique counts
- [x] Movie watch events and rewatches; history page with filters
- [x] Owner: push the new migration to the hosted project (`npx supabase db push --remote`)

### Milestone 6 — Profiles, collections, friends

- [x] Profile customisation, section reorder, Top 10, stats visibility, view-as-visitor
- [x] Follow / unfollow / private follow requests; block and report
- [x] Collections with covers, ordering, visibility; no private-title leaks

### Milestone 7 — Statistics and polish

- [x] Stats and charts; estimates labelled; ratings stats only when enabled
- [x] Motion, accessibility and performance pass; remove dev fixtures from production paths

### Milestone 8 — QA, deployment, handoff

- [x] All checks green, Playwright flows, secrets absent from the bundle
- [x] Deployment guide, final README, handoff summary

## Assumptions and decisions

| Topic                               | Decision                                                                                                 | Why                                                                                                       |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Rating scale                        | Integers 1–10; `null` means unrated                                                                      | Spec asks for one consistent choice; integers are quicker to pick on mobile                               |
| "Public" visibility                 | Readable by any **signed-in** user                                                                       | Spec lists `/profile/:username` as an authenticated route; keeps the friend group's data off the open web |
| Media classification                | `kind` (`movie` / `series`) and `category` (`general` / `anime`) stored separately                       | Anime overlaps both formats (spec §6 and §19)                                                             |
| Episode numbering                   | Store provider season/episode numbers as given; season 0 = specials                                      | Avoids silently shifting numbers (spec §8)                                                                |
| UI primitives                       | shadcn/ui (Radix based), Sonner toasts, Vaul drawers                                                     | Spec names shadcn/ui; Sonner and Vaul are what its toast and drawer components use                        |
| React Router                        | v7.18                                                                                                    | v8 needs Node ≥ 22.22; this machine has 22.14. Upgrade Node to move to v8 later                           |
| TypeScript                          | Pinned to `~6.0.3`                                                                                       | typescript-eslint supports `<6.1`; TS 7 would break linting                                               |
| Lint/format                         | ESLint + Prettier (template's oxlint removed)                                                            | Spec §3                                                                                                   |
| Tenrai                              | Optional provider; app works without it                                                                  | Beta API (spec §4)                                                                                        |
| Design direction                    | "Tungsten", chosen by the owner; recorded in `.impeccable/surfaces/` and `DESIGN.md`                     | Visual identity is the owner's call                                                                       |
| Theme switching                     | Small own `ThemeProvider` + inline no-flash script, not next-themes                                      | next-themes renders a `<script>` React 19 warns about in a client-only SPA                                |
| Fonts                               | Dela Gothic One (display) + Zen Kaku Gothic New (UI), self-hosted via Fontsource; Indic system fallbacks | Original-script titles must render on every device                                                        |
| Preferences                         | Signed in: `user_preferences` + `profiles.profile_visibility`; sample mode: `localStorage`               | One hook, two backends                                                                                    |
| "Public" in RLS                     | Signed-in users only; anonymous role has no table access                                                 | Matches the authenticated profile route                                                                   |
| Private profile with public entries | Entries visible only to accepted followers                                                               | A private profile limits everything under it                                                              |
| Local dev sign-in                   | Seeded email/password test accounts, form shown only in dev against localhost Supabase                   | Google OAuth needs the owner's credentials                                                                |
| Anime on TMDB                       | Japanese-language titles in the Animation genre count as anime                                           | TMDB has no anime flag; this is the honest proxy                                                          |
| Type filter                         | Films and Series include anime of that format; Anime shows only anime                                    | Anime is a category that overlaps both formats                                                            |
| Duplicates across providers         | Flagged ("may match another result"), never merged                                                       | Spec: provider IDs are identity; similarity is only a hint                                                |
| Filters search can't apply          | Applied to returned results and labelled "filtered here"                                                 | Never claim a provider applied a filter it didn't                                                         |
| Country and sort                    | Offered only when browsing (empty search box)                                                            | TMDB search endpoints don't support them                                                                  |
| Tenrai content                      | Requests use `sfw=true`; music videos, adverts and promos dropped                                        | Not trackable films or series                                                                             |
| Saving catalogue titles             | Server re-fetches details from the provider; browser input never trusted                                 | Shared catalogue rows can't be tampered with                                                              |
| Manual titles                       | Up to 30 per user per day, visible to signed-in users like any catalogue row                             | Keeps the shared catalogue tidy                                                                           |
| Function auth                       | `verify_jwt` off; each function validates the session itself                                             | Works with legacy and asymmetric JWT signing keys                                                         |
| Dates on status change              | Watching fills an empty start date with today; Completed also fills the finish date                      | Saves typing; never overwrites a date the user entered                                                    |
| Ratings turned off                  | Rating controls, display, filters and sort are hidden; saves leave `rating` untouched                    | Spec: turning ratings off must not delete ratings                                                         |
| Episode position in M4              | Current season and episode are typed in; cards show "S1 · E5" until episodes are logged                  | Episode-by-episode tracking arrives in Milestone 5                                                        |
| Library filtering                   | Whole library loaded once, filtered and sorted in the browser                                            | Personal libraries are small; instant filters, no extra queries                                           |
| Library filter layout               | Search box plus a Filters drawer on every screen size                                                    | Eight controls in a row read as "busy", which the owner ruled out                                         |
| Episode progress source of truth    | `watch_events`; `episode_progress` and rewatch flags derived by triggers, read-only to users             | Consistent totals in one transaction, whatever the client does                                            |
| Rewatch flag                        | The earliest viewing (by date) is the first; every later one is a rewatch, recomputed on edits           | Back-dated logs and date edits stay correct                                                               |
| Specials (season 0)                 | Tracked and logged, but not counted toward the known episode total                                       | Providers exclude specials from episode totals                                                            |
| Unmarking                           | Removes every viewing of that episode; asks first when there is more than one                            | Unmarked means not watched; history loss needs consent                                                    |
| Status suggestions                  | Offered as a toast action (Watching, Completed), never applied automatically                             | Spec: ask before overwriting a manual status                                                              |
| Current position                    | Moves forward to the furthest episode logged (never backward, ignores specials)                          | Keeps the card position useful without fighting manual edits                                              |
| Diary filters                       | Applied in the database query (date range, type, language, title), paged 40 at a time                    | History grows without bound; client-side filtering would not scale                                        |

## Folder structure

```
src/
  app/           router, route table, providers
  routes/        one component per page
  components/    shared UI (primitives in components/ui)
  features/      feature modules: library, search, profile, …
  hooks/         shared hooks
  lib/           utilities, Supabase client
  integrations/  typed client wrappers for Edge Functions
  types/         shared domain types
  styles/        global CSS and tokens
  test/          test setup and helpers
supabase/
  migrations/    SQL migrations (Milestone 2)
  functions/     Edge Functions, Deno (Milestone 3)
docs/            plan, log, setup
```

Folders are created as they are first used.

## Agreed next, in this order (2026-12-01)

1. Safe for strangers: privacy page, account deletion, a search limit per person, staying awake.
2. "Try it first": a temporary account without Google, which can be kept.
3. "How it's built": one short page.
4. Library showcase (owner's idea): once someone has 10 to 12 titles, NoQueue offers to make a showcase:
   their own shelf, which they choose, order and share. Build it on the landing page's `Shelf`, the Top 10
   picker and the profile sections; every title on it stays subject to its own privacy setting.
