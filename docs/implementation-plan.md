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

- [ ] Agree the visual direction (palette, type, motion) with the owner before building
- [ ] Design tokens, fonts, light/dark themes, reduced-motion handling
- [ ] shadcn/ui primitives, customised: dialog, drawer, toast, menu, tabs, tooltip
- [ ] App shell: desktop sidebar, mobile bottom nav, global search entry
- [ ] Poster card, list row, hero/backdrop panel, skeletons, empty/error states
- [ ] Landing, dashboard, search, library, profile and settings shells (fixtures clearly isolated)

### Milestone 2 — Supabase, Google auth, database

- [ ] Migrations: profiles, preferences, media items/sources, library entries, watch events,
      episode progress, collections, favourites, follows, blocks, reports, catalog cache
- [ ] Indexes, constraints, profile-on-signup trigger, RLS on every user-owned table
- [ ] Supabase client, auth state, Google OAuth, callback, sign-out, protected routes
- [ ] `docs/setup.md` with exact dashboard steps
- [ ] RLS tests: user A cannot read or edit user B's private data

### Milestone 3 — Catalogue integrations and search

- [ ] Provider interface + TMDB adapter + Tenrai adapter (Edge Functions)
- [ ] `catalog-search`, `catalog-details`, `save-catalog-item` functions with Zod validation
- [ ] Server-side cache with configurable TTL, bounded retries, `Retry-After`
- [ ] Debounced/cancellable search, cautious merge, filters, pagination, partial-failure notes
- [ ] Manual add fallback; TMDB attribution on `/about`

### Milestone 4 — Library and title detail

- [ ] Title detail page; add/edit dialog; one entry per user per media item
- [ ] Status, dates, favourite, visibility, optional rating, review with spoiler flag
- [ ] Library tabs, grid/list, sort, search and filters

### Milestone 5 — Episode progress and watch diary

- [ ] Season/episode browser, mark (un)watched, bulk mark, date edit
- [ ] Transactional watch-event + episode-progress function; rewatches never inflate unique counts
- [ ] Movie watch events and rewatches; history page with filters

### Milestone 6 — Profiles, collections, friends

- [ ] Profile customisation, section reorder, Top 10, stats visibility, view-as-visitor
- [ ] Follow / unfollow / private follow requests; block and report
- [ ] Collections with covers, ordering, visibility; no private-title leaks

### Milestone 7 — Statistics and polish

- [ ] Stats and charts; estimates labelled; ratings stats only when enabled
- [ ] Motion, accessibility and performance pass; remove dev fixtures from production paths

### Milestone 8 — QA, deployment, handoff

- [ ] All checks green, Playwright flows, secrets absent from the bundle
- [ ] Deployment guide, final README, handoff summary

## Assumptions and decisions

| Topic                | Decision                                                                           | Why                                                                                                       |
| -------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Rating scale         | Integers 1–10; `null` means unrated                                                | Spec asks for one consistent choice; integers are quicker to pick on mobile                               |
| "Public" visibility  | Readable by any **signed-in** user                                                 | Spec lists `/profile/:username` as an authenticated route; keeps the friend group's data off the open web |
| Media classification | `kind` (`movie` / `series`) and `category` (`general` / `anime`) stored separately | Anime overlaps both formats (spec §6 and §19)                                                             |
| Episode numbering    | Store provider season/episode numbers as given; season 0 = specials                | Avoids silently shifting numbers (spec §8)                                                                |
| UI primitives        | shadcn/ui (Radix based), Sonner toasts, Vaul drawers                               | Spec names shadcn/ui; Sonner and Vaul are what its toast and drawer components use                        |
| React Router         | v7.18                                                                              | v8 needs Node ≥ 22.22; this machine has 22.14. Upgrade Node to move to v8 later                           |
| TypeScript           | Pinned to `~6.0.3`                                                                 | typescript-eslint supports `<6.1`; TS 7 would break linting                                               |
| Lint/format          | ESLint + Prettier (template's oxlint removed)                                      | Spec §3                                                                                                   |
| Tenrai               | Optional provider; app works without it                                            | Beta API (spec §4)                                                                                        |
| Design direction     | Proposed to the owner before Milestone 1                                           | Visual identity is the owner's call                                                                       |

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
