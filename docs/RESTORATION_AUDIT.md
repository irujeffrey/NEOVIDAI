# NEOVIDAI restoration audit

This document records the comparison between the original `backup/main-before-neovidai-deploy-2026-12-19` snapshot and the newer Creator Studio implementation. The restoration branch keeps the newer editor and restores missing capabilities without reverting the newer project architecture.

## Restored from the original workflow

- **YouTube connection and publishing:** OAuth start and callback routes, channel-status lookup, token refresh, and direct video upload are restored under `api/`. OAuth tokens are encrypted before being stored in an HttpOnly cookie and bound to the NEOVIDAI creator account that authorised them. Publishing remains an explicit creator action and accepts a Cloudinary-hosted MP4 only.
- **Topic or full-script creation:** the creation form again accepts either a topic or a complete supplied script. Script mode keeps the source script with the plan and divides it into scenes; topic mode supports Quick, Standard, Deep Dive, and Full detail levels with variable scene counts. Cloud project storage accepts up to 40 scenes so longer plans are not rejected.
- **ElevenLabs voiceover:** the editor has an optional Generate ElevenLabs voiceover action. It only calls the provider when the creator clicks it. It requires a signed-in account and a configured ElevenLabs key/quota; local recording and audio upload remain available without that provider.
- **Caption presets:** Clean, Bold, and Minimal caption styles are available again.
- **Motion presets:** Cinematic zoom, Pan left, Pan right, and Static are available again.
- **Transition presets:** Cut, Cross dissolve, Fade from black, and Slide are available per scene.
- **AI scene images:** Cloudflare FLUX image generation remains available through the restored `/api/generate-image` route. The endpoint requires an authenticated creator session so public visitors cannot consume the configured provider quota.


## Preserved from the newer Creator Studio

- Responsive Creator Studio layout and the newer scene editor.
- IndexedDB local project workspace, autosave, project search, backup export/import, and optional Supabase-backed private projects.
- Per-scene timeline, scene reordering, duration editing, visual assignment, media trim points, and per-scene transition duration.
- Browser-local IndexedDB media caching for generated and stock visuals, with local workspace backups that include cached visuals (up to 50 MB). Visual caches are not cloud-synced across devices.
- Local image/video uploads, microphone-recorded narration, uploaded narration, uploaded background music, generated ambient tones, volume/mute controls, caption burn-in, and SRT/script export.
- Browser-side WebM rendering, render progress, PNG thumbnail export, and Cloudinary upload.
- Creator-scoped Cloudinary folders and Supabase Row Level Security.

## Deliberate improvements over the older implementation

- YouTube OAuth tokens are encrypted using a key derived from the configured OAuth client secret, rather than stored as a plain local JSON token file or readable base64 token payload.
- Cloudinary uploads remain creator-scoped instead of using a shared drafts folder.
- Local projects continue to work without a cloud account; cloud sync is optional.
- The new scene editor and timeline remain the primary editing experience; the older storyboard UI is not reintroduced as a duplicate.

## Configuration and limits

- YouTube requires a signed-in creator plus `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, and a `YOUTUBE_REDIRECT_URI` that exactly matches the Google Cloud OAuth client configuration. Existing YouTube cookies created before creator-account binding may need to be reconnected once after deployment. For the hosted site, use `https://neovidai.vercel.app/api/auth/youtube/callback`.
- Cloudinary upload requires the existing Cloudinary environment variables and a signed-in NEOVIDAI cloud account. The resulting MP4 link must be playable before publishing.
- ElevenLabs requires a signed-in account and `ELEVENLABS_API_KEY`; provider quotas or charges are controlled by the provider. It is optional and never called automatically.
- Pixabay live search requires its server-side API key and the account gate already present in the newer implementation.
- FLUX generation requires a signed-in creator account plus Cloudflare credentials and is subject to the provider's free-tier limits.
- The YouTube upload route currently caps the downloaded video at 128 MB. YouTube scheduling, Facebook Pages OAuth/publishing, and custom-thumbnail upload to YouTube are not included in this restoration.

## Deployment status

All restoration work is kept on `neovidai/restore-original-features` for review and CI. It has not been merged into `main` or deployed to the production website. The previously observed Vercel deployment rate limit remains a separate deployment constraint; no paid upgrade is enabled.
