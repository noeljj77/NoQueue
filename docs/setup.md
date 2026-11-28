# NoQueue — Setup

Exact steps to run NoQueue locally and deploy it. Nothing here needs real credentials committed to
the repository: browser keys live in `.env.local`, server secrets in Supabase.

> Status (2026-11-28): local steps 1–3 verified; hosted project created, migrations pushed, Google
> OAuth working against `localhost:5173`, TMDB token stored as a secret. Remaining: deploy the
> catalogue Edge Functions (step 5) and production domain + deploy (Milestone 8).

## 1. Install dependencies

Requires Node 22+ and, for the local database, Docker Desktop (running).

```powershell
npm install
```

## 2. Local Supabase (no account needed)

The Supabase CLI is a dev dependency. The first start downloads its Docker images (a few minutes).

```powershell
npx supabase start
```

It prints the local **API URL** (`http://127.0.0.1:54321`), a **publishable/anon key** and Studio
(`http://127.0.0.1:54323`). Copy the URL and anon key into `.env.local` (git-ignored):

```dotenv
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=<anon key printed by supabase start>
```

Apply migrations and the local seed (two test accounts) from scratch at any time:

```powershell
npx supabase db reset
```

Run the database access tests (pgTAP, `supabase/tests/database/`):

```powershell
npx supabase test db
```

Local test accounts (seed only, never on the hosted project): `alex@example.test` and
`sam@example.test`, password `noqueue-local-dev`. In dev mode against a localhost Supabase, the sign-in
dialog shows a test-account form when Google isn't enabled.

Stop the stack with `npx supabase stop` (your local data is kept).

If `supabase start` fails pulling a PostgREST image version that doesn't exist, delete
`supabase/.temp/rest-version` (a cache written by `supabase link`) and start again.

## 3. Start the app

```powershell
npm run dev
```

Open <http://localhost:5173>. Without `.env.local` the app runs in sample-preview mode.

## 4. Create the hosted Supabase project — done

1. Sign in at <https://supabase.com/dashboard> and create a project (choose a region near your
   friends; save the database password in your password manager).
2. **Project Settings → API Keys**: note the **Project URL** and the **publishable** (or anon) key.
   These are the only two values the browser ever gets. Use the bare URL
   (`https://<ref>.supabase.co`) — not the REST URL ending in `/rest/v1/`.
3. Link the repo and push the migrations:

   ```powershell
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push --remote
   ```

   Run `db push --remote` again after pulling new migrations (Milestone 5 added
   `20261128120000_watch_tracking.sql`).

   This CLI version targets the **local** stack unless you pass `--remote`. `db push --remote` applies `supabase/migrations/*`. It never runs `seed.sql`, so no test accounts exist on
   the hosted project.

## 5. Deploy Edge Functions — to do

The catalogue functions are `catalog-search`, `catalog-details` and `save-catalog-item`
(`supabase/functions/`). Each one checks the caller's session itself, so `verify_jwt` is off for
them in `supabase/config.jsonc`. Deploy all three to the hosted project:

```powershell
npx supabase functions deploy --remote
```

Then search for a title in the app: results should appear within a second or two. If search says
the catalogue didn't answer, check **Edge Functions → Logs** in the dashboard.

**Run them locally** (needs Docker): put the secrets in `supabase/functions/.env` and serve:

```powershell
npx supabase functions serve --env-file supabase/functions/.env
```

To point the app at the local stack without touching `.env.local`, create
`.env.development.local` (git-ignored) with the local URL and anon key; Vite prefers it in dev.
Delete it to go back to the hosted project.

## 6. Set Edge Function secrets — done (TMDB)

Secrets are stored in Supabase, never in `VITE_*` variables or the repository:

```powershell
# Put the values in supabase/functions/.env (git-ignored), then:
npx supabase secrets set --env-file supabase/functions/.env --remote
```

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided to Edge Functions automatically. Never
put the service-role key in `.env.local` or any frontend file.

Optional secrets: `TENRAI_SERVER_KEY` (higher Tenrai rate limit), `TENRAI_DISABLED=true` (turn the
anime supplement off), and cache lifetimes in minutes — `CATALOG_SEARCH_TTL_MINUTES` (default 30),
`CATALOG_DETAILS_TTL_MINUTES` (720) and `CATALOG_META_TTL_MINUTES` (1440).

## 7. Create a Google OAuth web client — done (localhost)

1. Open <https://console.cloud.google.com/>, create (or pick) a project.
2. **APIs & Services → OAuth consent screen**: user type **External**; app name "NoQueue"; your
   support email; add the scopes `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
   While in **Testing** mode, add each friend's Google address under **Test users** (or publish the
   app).
3. **APIs & Services → Credentials → Create credentials → OAuth client ID → Web application**.
4. **Authorized JavaScript origins**:
   - `http://localhost:5173`
   - `https://<your-production-domain>`
5. **Authorized redirect URIs** — these point at Supabase, not at the app, and must match exactly
   (`https`, no trailing slash) or Google shows `Error 400: redirect_uri_mismatch`:
   - Hosted: `https://<your-project-ref>.supabase.co/auth/v1/callback`
   - Local stack (optional): `http://127.0.0.1:54321/auth/v1/callback`
6. Save and copy the **Client ID** and **Client secret** into your password manager.

## 8. Enable Google in Supabase Auth — done

**Hosted project:** Dashboard → **Authentication → Sign In / Providers → Google** → enable, paste the
Client ID and Client secret, save.

**Local stack (optional):** create `supabase/.env.local` (git-ignored):

```dotenv
SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID=<client id>
SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET=<client secret>
```

then set `"enabled": true` under `auth.external.google` in `supabase/config.jsonc` and restart:
`npx supabase stop` then `npx supabase start`.

## 9. Redirect URLs in Supabase — done (localhost; add production later)

Dashboard → **Authentication → URL Configuration**:

- **Site URL**: `https://<your-production-domain>`
- **Redirect URLs**: `http://localhost:5173/auth/callback` and
  `https://<your-production-domain>/auth/callback`

(The local stack's equivalents are already in `supabase/config.jsonc`.)

## 10. TMDB credential — done

1. Create an account at <https://www.themoviedb.org/> and open **Settings → API**.
2. Request an API key (personal, non-commercial use) and copy the **API Read Access Token**.
3. Store it only as the `TMDB_READ_ACCESS_TOKEN` Edge Function secret (step 6).

Tenrai (anime supplement): no key needed. Public access allows 120 requests a minute per IP and the
app caches results. A server key (offered to Tenrai supporters) raises that; store it as
`TENRAI_SERVER_KEY`. Tenrai is in beta: when it is down, search carries on with TMDB alone.

## 11. Deploy the frontend — pending (Milestone 8)

Any static host works (Vercel, Netlify, Cloudflare Pages). Build command `npm run build`, output
`dist/`, and set only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the host's environment.
Configure the host to serve `index.html` for unknown paths (SPA fallback) so `/auth/callback` works.
Full deployment notes arrive in Milestone 8.
