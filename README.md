# NEOVIDAI

NEOVIDAI is an AI-assisted video creation workspace. This repository contains the current prototype and its API endpoints.

## Current architecture

- `index.html`, `styles.css`, `app.js`, `free-editor.js` — browser-based creator studio, local-first project workspace, and zero-cost scene editor.\n- `jingle-studio.js`, `jingle-studio.css` — separate script-led Jingle Studio with local media ingestion, branded scene cards, browser-side WebM rendering, and local storyboard saves.
- `api/generate.js` — Gemini-powered script and scene-plan generation, with a clearly labelled demo fallback.
- `api/media.js` — Pixabay stock image/video search.
- `api/voice.js` — ElevenLabs narration generation.
- `api/cloudinary.js` — authenticated, creator-scoped signed Cloudinary uploads.
- `api/auth/` and `api/_lib/supabase.js` — Supabase email/password authentication, HttpOnly sessions, refresh handling, and shared API helpers.
- `api/projects.js` — user-scoped project persistence through Supabase Postgres and Row Level Security.
- `supabase/schema.sql` — database schema and per-creator access policies.
- `server.js` — local Node.js development server, local `.env` loading, shared API routing, and local YouTube OAuth connection flow.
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

For local YouTube OAuth, configure:

- `YOUTUBE_CLIENT_ID`
- `YOUTUBE_CLIENT_SECRET`
- Optional: `YOUTUBE_REDIRECT_URI` (defaults to the localhost callback)

The local callback is `/api/auth/youtube/callback`. The local server writes the OAuth token response to `storage/youtube-token.json`; do not commit or publish this file. The local OAuth flow currently obtains authorization but does not yet implement video upload/publishing, refresh-token lifecycle management, or a secure multi-user token store.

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

Never place provider secrets in browser code or commit them to Git.

## Deployment notes

The `api/` directory uses serverless-style Node.js handlers and can be deployed with a compatible platform such as Vercel. The root HTML/CSS/JS files are the static frontend.

Important: the YouTube OAuth routes currently live in `server.js`, not in serverless `api/` routes. Therefore the YouTube connect button is not yet a complete Vercel-hosted integration. The current repository also has no Facebook Pages OAuth or publishing implementation.

A push to `main` only triggers automatic deployment if the repository is connected to a hosting provider and that provider's deployment integration is enabled. Verify the actual deployment in the hosting dashboard.

## Personal-first account setup

See [`docs/SUPABASE_SETUP.md`](docs/SUPABASE_SETUP.md). Create a Supabase project, run `supabase/schema.sql`, create your personal user in Supabase Auth, then set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in your local `.env` and hosting environment. Public registration is intentionally disabled. Sessions use HttpOnly cookies, and project records are protected by Postgres Row Level Security so each creator can access only their own projects.

## Honest feature status

### Present in the code
- Gemini plan generation, plus a demo fallback when the API key is absent.
- Pixabay stock-media search.
- Optional ElevenLabs endpoint remains in the API but is not called by the zero-cost creator workflow.
- Browser-side WebM draft rendering with generated ambient tones, adjustable soundtrack volume/mute, uploaded or microphone-recorded local narration audio and optional uploaded background music mixed into the export, adjustable audio levels, and optional burned-in estimated-timing captions. Device speech preview remains separate and is not embedded in the video.
- Local IndexedDB project storage and editor auto-save work without a Supabase account, with editable project names and local workspace backup/restore; cloud project storage is optional and requires the user's own Supabase setup. Local visuals, narration audio and background music must be re-added after reopening a project.
- Publishing preparation fields for platform, title, description and hashtags, with a downloadable text package. This does not publish to social accounts.
- Authenticated, creator-scoped Cloudinary draft uploads with render asset metadata saved to each project.
- Local YouTube OAuth authorization flow.
- Responsive creator-studio layout and API contract tests.\n- Jingle Studio first implementation: script-to-scene storyboard, uploaded image/video assignment by order, configurable visual theme and aspect ratio, voiceover/music mix, browser MediaRecorder WebM export, preview and local storyboard save.

### Not yet complete
- Public SaaS registration, onboarding, billing, team workspaces, and account recovery.
- Jingle Studio remains an initial browser-rendered editor, not yet a full AI-directed broadcast post-production system: no speech-to-word timing, beat detection, true multitrack timeline, waveform editing, scene-level drag-and-drop, advanced transitions, motion-graphic templates, reusable brand kits, or frame-accurate subtitle timing. Uploaded clips currently provide a visual source frame rather than fully edited source-video segments. The current free editor supports scene text edits, scene ordering, scene addition/removal, per-scene video in/out points, cut/cross-dissolve transitions, local image/video uploads, a local narration audio track, ambient soundtrack controls, estimated-timing burned-in captions, and script/subtitle downloads, plus a PNG thumbnail captured from the first rendered frame, render progress feedback, and repeat rendering after edits.
- AI-generated video/image provider integration.
- A searchable, persistent cloud asset library; current user media and narration uploads are local to the browser session.
- Reliable cross-browser MP4 export; current browser render produces WebM. MP4/H.264 requires a future encoder or server-side render path. The current subtitle export uses estimated timing and needs final synchronization against the rendered video.
- End-to-end YouTube video publishing, scheduling, metadata, thumbnail, and status tracking.
- Facebook Pages connection and publishing.
- Production monitoring, rate limiting, abuse protection, and complete deployment checks.

Publishing must remain a separate, explicit approval step. Do not auto-publish a generated video without the creator reviewing and approving it.
