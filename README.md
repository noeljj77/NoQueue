# NoQueue

A personal film, series and anime tracker for a small group of friends: track what you've watched
and what you plan to watch, tick off episodes, rate (optionally), curate collections and
share a customisable profile. Private by default.

NoQueue is a catalogue and a personal library. It does not host, embed or link to streams.

> **Status:** live at <https://no-queue-omega.vercel.app>. Start with [`docs/handoff.md`](docs/handoff.md); releases and upkeep are in [`docs/deploy.md`](docs/deploy.md).

## Stack

React 19 · Vite · TypeScript (strict) · Tailwind CSS v4 · shadcn/ui · React Router · TanStack Query ·
Supabase (Postgres, Google auth, Row Level Security, Edge Functions for TMDB and Tenrai) · Vitest +
Testing Library · Playwright + axe · pgTAP · ESLint + Prettier.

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
| `npm run test:db`                 | Database privacy and integrity tests             |
| `npm run test:e2e`                | Browser tests against the local stack            |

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
