# NEOVIDAI deployment and feature-readiness checklist

This checklist is for the planned deployment from `neovidai/restore-original-features` to `main`. It is deliberately split into required personal setup and optional provider integrations. Do not enable a paid provider plan or upgrade Vercel.

## Before merging

- [ ] Latest GitHub Actions push and pull-request checks both pass.
- [ ] Review draft PR #2 and confirm the restoration diff.
- [ ] Confirm the backup branch `backup/main-before-neovidai-deploy-2026-12-19` remains available.
- [ ] Check Vercel deployment rate limit has reset. If it has not, wait; do not upgrade the plan.
- [ ] Merge only during the agreed deployment window.

## Personal cloud workspace (required only if using cloud projects)

- [ ] Create or select the private Supabase project.
- [ ] Run `supabase/schema.sql` in the Supabase SQL Editor.
- [ ] Create the personal creator user manually under Supabase Authentication → Users. Public registration remains disabled.
- [ ] Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in Vercel. Never use the service-role key.
- [ ] Confirm sign-in, project creation, project reopen, update and delete work under the personal account.

## Optional AI and media providers

| Environment variables | Enables | Cost guard |
|---|---|---|
| `GEMINI_API_KEY` | Live AI topic/script planning | Without it, the planner returns a clearly marked demo plan. Check provider allowance before use. |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | FLUX scene images | Sign-in required; the UI asks before generation and warns about quota/possible charges. Do not upgrade or enable paid usage. |
| `PIXABAY_API_KEY` | Pixabay stock search | Optional; only signed-in creators can use the configured search endpoint. |
| `ELEVENLABS_API_KEY`, optional `ELEVENLABS_VOICE_ID` | Generated narration | Optional; the UI asks before use because provider credits or charges may apply. Free recording and uploaded narration remain available. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Save rendered video and prepare a Cloudinary MP4 for YouTube | Signed-in creator only. Stay within the provider's free allowance. |

## YouTube publishing (optional)

- [ ] Enable YouTube Data API v3 in the Google Cloud project.
- [ ] Configure an OAuth client with the production redirect URI exactly:
  `https://neovidai.vercel.app/api/auth/youtube/callback`
- [ ] Set `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, and `YOUTUBE_REDIRECT_URI` in Vercel. The redirect URI must match Google Cloud exactly.
- [ ] Sign in to NEOVIDAI before connecting YouTube.
- [ ] Test channel status, token refresh and a private/unlisted test upload before public publishing.
- [ ] Confirm the rendered Cloudinary MP4 plays before uploading. The current upload route has a 128 MB ceiling.
- [ ] Remember that YouTube tokens are bound to the creator account that authorised them; an old pre-binding connection may need one reconnect.

## After deployment

- [ ] Confirm Vercel reports a successful Production deployment and the site loads.
- [ ] Confirm the AI-generated visuals option appears.
- [ ] Sign in, create a long-form plan, and save a project with more than 8 scenes.
- [ ] Reopen the project and verify the source mode, media source, voice, and cached visuals restore.
- [ ] Generate a test AI image only if the Cloudflare free allowance is confirmed.
- [ ] Confirm local workspace export/import retains cached AI and stock visuals.
- [ ] Verify YouTube connection only if Google OAuth credentials are configured.
- [ ] Keep the browser-local media limitation in mind: visual caches are not cloud-synced across devices; local backups can include cached visuals up to 50 MB.


## Jingle Studio verification

- [ ] Confirm the Jingle Studio navigation opens the dedicated workspace.
- [ ] Enter a sample jingle script and confirm the storyboard is generated and readable.
- [ ] Upload a voiceover track, background music, and multiple image/video assets; confirm accepted media loads into the preview.
- [ ] Check each creative direction and landscape, vertical, and square output format.
- [ ] Render a short WebM draft, preview it, download it, and verify that both voiceover and background music are present at usable levels.
- [ ] Save a storyboard draft and confirm it appears in this browser's local draft storage; note that drafts and uploaded source media are not cloud-synced.
- [ ] Keep the current scope clear: the initial version uses an uploaded voiceover track; built-in voice selection/text-to-speech and cloud/server rendering are not included yet.
- [ ] Confirm the Jingle Studio works alongside the restored Creator Studio, AI-generated visuals option, timeline/editor, and project backup features.

## Never do automatically

- Upgrade Vercel or any AI/media provider.
- Turn on public registration.
- Publish a video publicly without the creator selecting Public.
- Expose, commit, or paste provider secrets into GitHub or chat.
- Claim a feature is live until it has been exercised on the deployed website.
