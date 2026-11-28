# NoQueue — Implementation Log

Newest entries first.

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
