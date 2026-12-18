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
