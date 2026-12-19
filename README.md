# NEOVIDAI

NEOVIDAI is an AI-assisted video creation workspace. This repository contains the current prototype and its API endpoints.

## Current architecture

- `index.html`, `styles.css`, `app.js`, `free-editor.js` — browser-based creator studio, local-first project workspace, and zero-cost scene editor.
- `api/generate.js` — Gemini-powered script and scene-plan generation, with a clearly labelled demo fallback.
- `api/media.js` — Pixabay stock image/video search.
- `api/voice.js` — optional ElevenLabs narration generation for signed-in creator accounts.
- `api/_youtube.js`, `api/auth/youtube.js`, `api/auth/youtube/callback.js`, `api/youtube/status.js`, `api/youtube/upload.js` — encrypted-cookie YouTube OAuth, channel checks, token refresh, and direct publishing from a Cloudinary-hosted MP4.
- `api/cloudinary.js` — authenticated, creator-scoped signed Cloudinary uploads.
- `api/auth/` and `api/_lib/supabase.js` — Supabase email/password authentication, HttpOnly sessions, refresh handling, and shared API helpers.
- `api/projects.js` — user-scoped project persistence through Supabase Postgres and Row Level Security.
- `supabase/schema.sql` — database schema and per-creator access policies.
- `server.js` — local Node.js development server, local `.env` loading, and shared API routing.
- `tests/` — Node.js built-in test-runner API contract tests.

The codebase is currently a small, root-level application. It does **not** yet use the `apps/web`, `apps/api`, or `packages/core` monorepo structure described in an earlier draft of this README.

## Local development

Requirements: Node.js 18 or newer. No package installation is currently required. The local server reads a root `.env` file if present; `.env` is ignored by Git.

Run the local server:

```bash
node server.js
```

Open http://localhost:3000.

Run the API contract tests:

```bash
node --test tests/*.test.js
```

For local or hosted YouTube OAuth, configure `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, and `YOUTUBE_REDIRECT_URI`. The callback must exactly match the URI registered in Google Cloud. For local development use `http://localhost:3000/api/auth/youtube/callback`; for the hosted site use `https://neovidai.vercel.app/api/auth/youtube/callback`. Add the matching URI to the Google OAuth client and set the same value in the hosting environment. OAuth tokens are stored in an encrypted, HttpOnly, Secure, SameSite cookie in the browser session.

## Environment variables for API deployment

Configure these as server-side environment variables in the hosting provider:

| Variable | Used for | Required for |
| --- | --- | --- |
| `GEMINI_API_KEY` | Google Gemini | Live script and scene-plan generation |
| `GEMINI_MODEL` | Optional model override | Defaults to the model configured in `api/generate.js` |
| `PIXABAY_API_KEY` | Pixabay | Stock media search |
| `ELEVENLABS_API_KEY` | ElevenLabs | Narration generation |
| `ELEVENLABS_VOICE_ID` | Optional voice override | Selects a configured ElevenLabs voice |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary | Draft video storage |
| `CLOUDINARY_API_KEY` | Cloudinary | Signed browser upload |
| `CLOUDINARY_API_SECRET` | Cloudinary | Signed browser upload |
| `YOUTUBE_CLIENT_ID` | Google Cloud OAuth | Connect YouTube |
| `YOUTUBE_CLIENT_SECRET` | Google Cloud OAuth | Secure token exchange and refresh |
| `YOUTUBE_REDIRECT_URI` | Google Cloud OAuth | OAuth callback URL registered in Google Cloud |

Never place provider secrets in browser code or commit them to Git.

## Deployment notes

The `api/` directory uses serverless-style Node.js handlers and can be deployed with a compatible platform such as Vercel. The root HTML/CSS/JS files are the static frontend.

YouTube OAuth and upload now use Vercel serverless routes under `api/`. Publishing requires a connected YouTube account, a rendered video saved to Cloudinary, and the creator's explicit click on Publish. The repository still has no Facebook Pages OAuth or direct Facebook publishing implementation.

A push to `main` only triggers automatic deployment if the repository is connected to a hosting provider and that provider's deployment integration is enabled. Verify the actual deployment in the hosting dashboard.

## Personal-first account setup

See [`docs/SUPABASE_SETUP.md`](docs/SUPABASE_SETUP.md), the [restoration audit](docs/RESTORATION_AUDIT.md), and the [deployment checklist](docs/DEPLOYMENT_CHECKLIST.md). Create a Supabase project, run `supabase/schema.sql`, create your personal user in Supabase Auth, then set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in your local `.env` and hosting environment. Public registration is intentionally disabled. Sessions use HttpOnly cookies, and project records are protected by Postgres Row Level Security so each creator can access only their own projects.

## Honest feature status

### Present in the code
- Gemini plan generation, plus a demo fallback when the API key is absent.
- Pixabay stock-media search.
- Optional ElevenLabs voiceover generation is available from the scene editor; it requires sign-in and the user's configured ElevenLabs API key/quota. Free local narration recording and upload remain available.
- Browser-side WebM draft rendering with generated ambient tones, adjustable soundtrack volume/mute, uploaded or microphone-recorded local narration audio and optional uploaded background music mixed into the export, adjustable audio levels, and optional burned-in estimated-timing captions. Device speech preview remains separate and is not embedded in the video.
- Local IndexedDB project storage and editor auto-save work without a Supabase account, with editable project names and local workspace backup/restore; cloud project storage is optional and requires the user's own Supabase setup. Cached stock and AI visuals are stored in browser IndexedDB. Local workspace JSON backups include cached visuals up to 50 MB. Visuals are not cloud-synced across devices; narration audio and background music must be re-added after reopening.
- Publishing preparation fields for platform, title, description and hashtags, with a downloadable text package. Direct YouTube connection, channel status, and explicit publishing from a Cloudinary MP4 are restored. Other platforms remain preparation-only.
- Authenticated, creator-scoped Cloudinary draft uploads with render asset metadata saved to each project.
- YouTube OAuth authorization, encrypted browser token storage, channel-status checks, refresh-token handling, and direct video upload endpoint.
- Responsive creator-studio layout and API contract tests.

### Not yet complete
- Public SaaS registration, onboarding, billing, team workspaces, and account recovery.
- Full multitrack editing timeline, audio waveform editing, precision voiceover synchronization, reusable brand kits, and frame-accurate caption timing. The current free editor supports scene text edits, scene ordering, scene addition/removal, per-scene video in/out points, cut/cross-dissolve transitions, local image/video uploads, a local narration audio track, ambient soundtrack controls, estimated-timing burned-in captions, and script/subtitle downloads, plus a PNG thumbnail captured from the first rendered frame, render progress feedback, and repeat rendering after edits.
- AI-generated video provider integration; FLUX image generation is implemented, subject to Cloudflare credentials and free-tier availability.
- A searchable, persistent cloud asset library; current user media and narration uploads are local to the browser session.
- Reliable cross-browser MP4 export; current browser render produces WebM. The current subtitle export uses estimated timing and needs final synchronization against the rendered video.
- YouTube scheduling, custom thumbnail upload, and detailed post-publication status tracking.
- Facebook Pages connection and publishing.
- Production monitoring, rate limiting, abuse protection, and complete deployment checks.

Publishing must remain a separate, explicit approval step. Do not auto-publish a generated video without the creator reviewing and approving it.


## AI-generated scene visuals

Choose **AI-generated visuals** as the media source to create a custom image for each scene. Sign in with your private creator account before generating images. This uses Cloudflare Workers AI (FLUX Schnell). Configure `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in Vercel or your local environment. Provider free-tier limits apply; NEOVIDAI does not enable paid upgrades automatically.
