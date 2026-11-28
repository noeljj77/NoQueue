# NoQueue — Implementation Log

Newest entries first.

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
