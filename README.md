# NEOVIDAI

NEOVIDAI is an AI-assisted video creation workspace. This repository contains the current prototype and its API endpoints.

## Current architecture

- `index.html`, `styles.css`, `app.js`, `free-editor.js` — browser-based creator studio, local-first project workspace, and zero-cost scene editor.
- `api/generate.js` — Gemini-powered script and scene-plan generation, with a clearly labelled demo fallback.
- `api/tts.js` — authenticated Gemini 3.8 Flash TTS narration, guarded by a dedicated Free Tier API key and an explicit Free-Tier-only switch.
- `api/media.js` — Pixabay stock image/video search.
- `api/voice.js` — ElevenLabs narration generation.
- `api/cloudinary.js` — authenticated, creator-scoped signed Cloudinary uploads.
- `api/auth/` and `api/_lib/supabase.js` — Supabase email/password authentication, HttpOnly sessions, refresh handling, and shared API helpers.
- `api/projects.js` — user-scoped project persistence through Supabase Postgres and Row Level Security.
- `supabase/schema.sql` — database schema and per-creator access policies.
- `server.js` — local Node.js development server, local `.env` loading, static asset serving, and shared API routing.
- `tests/` — Node.js built-in test-runner API contract tests.

The codebase is currently a small, root-level application. It does **not** yet use the `apps/web`, `apps/api`, or `packages/core` monorepo structure described in an earlier draft of this README.

## Local development

Requirements: Node.js 26.x (matching `package.json`). No package installation is currently required. The local server reads a root `.env` file if present; `.env` is ignored by Git.

Run the local server:

```bash
node server.js
```

Open http://localhost:3000.

Run the API contract tests:

```bash
node --test tests/*.test.js
```

For local YouTube channel connection, configure `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, and `YOUTUBE_REDIRECT_URI`. Register the exact callback URI in your Google Cloud OAuth client. Tokens are encrypted in an HttpOnly cookie and bound to the signed-in NEOVIDAI creator; they are not written to a local token file. NEOVIDAI can upload a Cloudinary MP4 to the connected channel after the creator explicitly clicks Publish. Upload visibility defaults to Private; Public requires a second confirmation.

## Environment variables for API deployment

Configure these as server-side environment variables in the hosting provider:

| Variable | Used for | Required for |
| --- | --- | --- |
| `GEMINI_API_KEY` | Google Gemini | Live script and scene-plan generation |
| `GEMINI_MODEL` | Optional model override | Defaults to the model configured in `api/generate.js` |
| `GEMINI_TTS_API_KEY` | Dedicated Google Gemini API key | AI narration; use a project verified as Free Tier only |
| `GEMINI_TTS_FREE_TIER_ONLY` | Safety switch | Must be set to `true` after verifying the TTS key's project is Free Tier; defaults off |
| `GEMINI_TTS_MODEL` | Optional TTS model override | Defaults to `gemini-3.8-flash-tts` |
| `PIXABAY_API_KEY` | Pixabay | Stock media search |
| `ELEVENLABS_API_KEY` | ElevenLabs | Narration generation |
| `ELEVENLABS_VOICE_ID` | Optional voice override | Selects a configured ElevenLabs voice |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary | Draft video storage |
| `CLOUDINARY_API_KEY` | Cloudinary | Signed browser upload |
| `CLOUDINARY_API_SECRET` | Cloudinary | Signed browser upload |
| `YOUTUBE_CLIENT_ID` | Google OAuth | Connect a YouTube channel |
| `YOUTUBE_CLIENT_SECRET` | Google OAuth | Server-side token exchange and encryption key |
| `YOUTUBE_REDIRECT_URI` | Google OAuth | Must exactly match the callback registered in Google Cloud |

Never place provider secrets in browser code or commit them to Git.

## Deployment notes

The `api/` directory uses serverless-style Node.js handlers and can be deployed with a compatible platform such as Vercel. The root HTML/CSS/JS files are the static frontend.

YouTube channel connection uses serverless routes under `api/auth/youtube/` and `api/youtube/status.js`, so it can run on Vercel when the three OAuth environment variables are configured. Video uploads use the YouTube Data API and the creator's explicit approval; no video is published automatically. The current repository also has no Facebook Pages OAuth or publishing implementation.

A push to `main` only triggers automatic deployment if the repository is connected to a hosting provider and that provider's deployment integration is enabled. Verify the actual deployment in the hosting dashboard.

## Personal-first account setup

See [`docs/SUPABASE_SETUP.md`](docs/SUPABASE_SETUP.md). Create a Supabase project, run `supabase/schema.sql`, create your personal user in Supabase Auth, then set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in your local `.env` and hosting environment. Public registration is intentionally disabled. Sessions use HttpOnly cookies, and project records are protected by Postgres Row Level Security so each creator can access only their own projects.

## Honest feature status

### Present in the code
- Gemini plan generation, plus a demo fallback when the API key is absent.
- Pixabay stock-media search.
- Topic/script generation can automatically request a Gemini 3.8 Flash TTS WAV narration track when the dedicated Free Tier key and explicit safety switch are configured. The endpoint has no paid-provider fallback; when the Free Tier quota is unavailable or exhausted, it returns an error and leaves manual upload/recording available. Free Tier prompts and outputs may be used by Google to improve its products.
- The older ElevenLabs endpoint remains separate and is not called by the zero-cost creator workflow.
- Browser-side WebM draft rendering with generated ambient tones, adjustable soundtrack volume/mute, uploaded or microphone-recorded local narration audio and optional uploaded background music mixed into the export, adjustable audio levels, and optional burned-in captions. Uploaded narration can be transcribed from the actual audio in the browser; users can review and edit the transcript and its word-level timing before rendering. Device speech preview remains separate and is not embedded in the video.
- Local IndexedDB project storage and editor auto-save work without a Supabase account, with editable project names and local workspace backup/restore; cloud project storage is optional and requires the user's own Supabase setup. Local visuals, narration audio and background music must be re-added after reopening a project.
- Publishing preparation packages for YouTube, TikTok and Instagram. Direct publishing is currently YouTube-only; Facebook direct publishing is not connected; downloadable publishing preparation is available.
- Authenticated, creator-scoped Cloudinary draft uploads with render asset metadata saved to each project.
- Secure YouTube channel connection with encrypted HttpOnly tokens, creator binding, token refresh, channel status, and explicit Cloudinary-MP4 upload. Publishing defaults to Private; public visibility requires confirmation.
- Responsive creator-studio layout and API contract tests.

### Not yet complete
- Public SaaS registration, onboarding, billing, team workspaces, and account recovery.
- Full multitrack editing timeline, audio waveform editing, reusable brand kits, and frame-accurate video-frame caption timing. The current free editor supports scene text edits, scene ordering, scene addition/removal, per-scene video in/out points, cut/cross-dissolve transitions, local image/video uploads, a local narration audio track, timestamp-based captions when an audio transcript is available (estimated timing remains the fallback), ambient soundtrack controls, script/subtitle downloads, a PNG thumbnail captured from the first rendered frame, render progress feedback, and repeat rendering after edits.
- AI-generated video generation is not yet integrated. AI-generated still scene visuals are available through Cloudflare Workers AI (FLUX Schnell), subject to the account's provider limits.
- A searchable, persistent cloud asset library; current user media and narration uploads are local to the browser session.
- Reliable cross-browser MP4 export; current browser render produces WebM. Caption timing is audio-derived when a reviewed audio transcript is available; otherwise it uses estimated scene timing.
- YouTube upload/publishing is available for Cloudinary MP4 drafts after explicit creator approval. YouTube scheduling and custom thumbnail uploads are supported; scheduling uses the creator-selected time and thumbnails are uploaded after the video is available.
- TikTok and Instagram direct publishing; Facebook Pages connection and publishing is intentionally on hold.
- Production monitoring, rate limiting, abuse protection, and complete deployment checks.

Publishing must remain a separate, explicit approval step. Do not auto-publish a generated video without the creator reviewing and approving it.


## Current workflow notes

- Jingle Studio is available from the main navigation alongside Creator Studio. The scene editor also exposes the AI video clip request control; generation remains unavailable until a free provider is configured.
- TikTok, Instagram and Facebook support downloadable publishing-preparation packages. YouTube is the only connected direct-publishing integration.
- The Settings page in the app contains a plain-language feature guide covering demo-plan limitations, local media persistence, WebM export, provider requirements and publishing boundaries.

## AI-generated scene visuals

Choose **AI-generated visuals** as the media source to create a custom image for each scene. This uses Cloudflare Workers AI (FLUX Schnell). Configure `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in Vercel or your local environment. Provider free-tier limits apply; NEOVIDAI does not enable paid upgrades automatically.
