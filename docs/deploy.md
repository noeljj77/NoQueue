# Deploying NoQueue

Live at <https://no-queue-omega.vercel.app> since 2026-12-01. Pushing to `main` publishes.

Vercel is set up (`vercel.json`): build command, page addresses, security headers and caching. Any
static host works if you copy those settings. About 20 minutes the first time.

## 1. Lock down sign-in (before anyone else has the link)

Supabase dashboard → **Authentication → Sign In / Providers**:

- **Email** → turn **off**. NoQueue only uses Google; with Email on, anyone can make an account.
- Leave **Google** on.

## 2. Bring the database and functions up to date

```powershell
npx supabase db push --remote
```

```powershell
npx supabase functions deploy --remote
```

Do this before every release that adds files under `supabase/`. Migrations first, app second.

## 3. Create the site

1. Sign in at <https://vercel.com> with GitHub and choose **Add New → Project → NoQueue**.
2. Under **Environment Variables** add these two, copied from `.env.local`, and nothing else:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. **Deploy**. Note the address, e.g. `https://noqueue-xyz.vercel.app`.

Both values are public by design: the database decides what each person may read. Never add the
service-role key, the TMDB token or the Google secret here.

## 4. Tell Supabase and Google about the address

Supabase dashboard → **Authentication → URL Configuration**:

- **Site URL**: `https://<your-site>`
- **Redirect URLs**: add `https://<your-site>/auth/callback` (keep the localhost one)

Google Cloud console → **APIs & Services → Credentials → your OAuth client**:

- **Authorized JavaScript origins**: add `https://<your-site>`
- The redirect URI stays the Supabase one; don't change it.

Google Cloud console → **OAuth consent screen → Audience**: in **Testing**, only the addresses under
**Test users** can sign in. **Publish app** opens it to everyone. Under **Branding**, give the home page and
`https://<your-site>/privacy`.

## 5. Check it

1. Open the site in a private window and sign in with Google.
2. Refresh on `/library`: the page loads again instead of a 404.
3. Search a show, add it and choose the last episode watched.
4. Have a friend sign in and check they see only what you marked Public or Followers.
5. Try it on a real phone.

## Later releases

Pushing to `main` deploys automatically. If a release misbehaves, use **Deployments → the previous
one → Promote to Production**. Database migrations don't roll back with it; they are written so that
fixing forward is the way.

## Looking after it

- **Reports and errors** are at `/inbox`, for people listed in `private.admins`. To add one, in Supabase's
  SQL Editor: `insert into private.admins select id from public.profiles where username = '<username>';`
- **Backups**: Supabase's free plan keeps none you can restore yourself. Every so often run
  `npx supabase db dump --remote --data-only -f backup.sql` and keep the file somewhere private.
- **Pausing**: free Supabase projects pause after about a week without use. Vercel calls `/api/awake` once a
  day to prevent it (`vercel.json`); if it happens anyway, unpause in the dashboard.
- **Catalogue trouble**: Supabase → Edge Functions → Logs.
