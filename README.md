# NoQueue

A personal film, series and anime tracker for a small group of friends: track what you've watched
and what you plan to watch, log episodes and rewatches, rate (optionally), curate collections and
share a customisable profile. Private by default.

NoQueue is a catalogue and diary. It does not host, embed or link to streams.

> **Status:** Milestone 7 (statistics, a live dashboard and polish, on top of profiles, friends, collections, the library, watch diary and live search). See [`docs/implementation-plan.md`](docs/implementation-plan.md).

## Stack

React 19 · Vite · TypeScript (strict) · Tailwind CSS v4 · shadcn/ui · React Router · TanStack Query ·
Supabase (Postgres, Google auth, Row Level Security) · Vitest + Testing Library · pgTAP · ESLint +
Prettier. Coming next: TMDB and Tenrai catalogue adapters in Edge Functions.

## Getting started

Requires Node 22+.

```bash
npm install
npm run dev        # http://localhost:5173
```

## Scripts

| Command                           | What it does                                     |
| --------------------------------- | ------------------------------------------------ |
| `npm run dev`                     | Start the Vite dev server                        |
| `npm run build`                   | Type-check and build to `dist/`                  |
| `npm run preview`                 | Serve the production build                       |
| `npm run typecheck`               | TypeScript project check                         |
| `npm run lint`                    | ESLint                                           |
| `npm run format` / `format:check` | Prettier write / check                           |
| `npm test` / `test:watch`         | Vitest once / watch                              |
| `npm run check`                   | Typecheck, lint, format check and tests together |

## Environment

Copy `.env.example` to `.env.local`. Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` belong in
the browser; provider tokens and the service-role key are Supabase Edge Function secrets. Full local and
hosted setup: [`docs/setup.md`](docs/setup.md).

```bash
npx supabase start      # local database (Docker)
npx supabase test db    # privacy/RLS tests
```

## Credits

This product uses the TMDB API but is not endorsed or certified by TMDB.
