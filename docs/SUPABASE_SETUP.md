# NEOVIDAI Supabase setup

NEOVIDAI uses Supabase Auth for creator identity and Postgres with Row Level Security (RLS) for projects. The same user-scoped design works for one personal creator today and multiple creators later.

## 1. Create a Supabase project

Create a project in the Supabase dashboard. In **Project Settings → API**, copy the Project URL and the publishable/anon key.

## 2. Create the projects table

Open **SQL Editor**, paste the contents of `supabase/schema.sql`, and run it. The table uses `auth.uid()` policies so a signed-in creator can only read or change their own rows.

## 3. Create your personal login

In **Authentication → Users**, add your own email address and set a strong password. Keep public sign-ups disabled for this personal-first phase. Do not share the password or put it in GitHub.

## 4. Add server environment variables

Set these in the hosting provider's project settings:

- `SUPABASE_URL` — your Supabase project URL.
- `SUPABASE_ANON_KEY` — the publishable/anon key (safe for server-to-Supabase requests; never use the service-role key in the browser).

For local development, place them in an untracked `.env` file only if your local server is configured to load it; otherwise export them in your shell. Never commit credentials.

## 5. Verify

After deployment, open NEOVIDAI, sign in, create a video plan, and confirm it appears under Projects. Sign out and sign in again to confirm persistence. Create a second test user only when ready to test tenant isolation.

## Security model

- Access and refresh tokens are stored in HttpOnly, SameSite cookies.
- API routes validate the session with Supabase Auth.
- Database requests use the signed-in user's access token, not a service-role key.
- Postgres RLS binds every project row to its owner.
- Public registration remains disabled until the SaaS onboarding and abuse controls are ready.
