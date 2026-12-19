# NEOVIDAI

AI video production and publishing workspace.

## Product flow

1. Enter a video topic.
2. Generate a script, scene plan, voiceover, captions, and visual asset plan.
3. Render a reviewable video.
4. Approve or revise the result.
5. Publish to connected YouTube channels and Facebook Pages.

## Initial architecture

- `apps/web` — creator dashboard and project workflow.
- `apps/api` — generation, rendering, and publishing API.
- `packages/core` — provider-neutral domain types and pipeline contracts.
- `storage` — local development output; production storage will be configurable.

Publishing is intentionally separated from generation so every upload requires an explicit review and approval step.

## Local development

Set the YouTube OAuth values in your local environment (never commit them):

```powershell
$env:YOUTUBE_CLIENT_ID = "your-client-id"
$env:YOUTUBE_CLIENT_SECRET = "your-client-secret"
node server.js
```

Open `http://localhost:3000`. The YouTube callback is `/api/auth/youtube/callback`.

Vercel also needs `PIXABAY_API_KEY`, `ELEVENLABS_API_KEY`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. `ELEVENLABS_VOICE_ID` is optional; the default voice is ElevenLabs' George voice. AI-generated visuals use Cloudflare Workers AI with `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`.

For YouTube publishing, add `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, and `YOUTUBE_REDIRECT_URI=https://neovidai.vercel.app/api/auth/youtube/callback` to Vercel. In Google Cloud, enable YouTube Data API v3, use a Web application OAuth client, and add that exact callback URL under Authorized redirect URIs. NEOVIDAI only shows the YouTube publishing panel after a rendered video has been saved to Cloudinary, and publishing remains an explicit user action.

## Vercel deployment

Import this GitHub repository into Vercel and add `GEMINI_API_KEY`, `CLOUDFLARE_ACCOUNT_ID`, and `CLOUDFLARE_API_TOKEN` under Project Settings → Environment Variables. Every push to `main` will then deploy the website automatically. The production topic-generation endpoint is `api/generate.js`; scene image generation is `api/generate-image.js`.
