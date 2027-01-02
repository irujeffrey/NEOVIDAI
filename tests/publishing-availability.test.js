const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

test('publishing UI clearly distinguishes direct publishing from preparation packages', () => {
  assert.match(html, /YouTube · Direct publishing/);
  assert.match(html, /TikTok · Package only/);
  assert.match(html, /Instagram Reels · Package only/);
  assert.match(html, /Facebook Reels · Package only/);
  assert.match(html, /id="platformCapabilityNote"/);
});

test('YouTube publishing controls are hidden for package-only destinations', () => {
  assert.match(html, /id="youtubePublishingActions"/);
  assert.match(app, /youtubeControls\.hidden = platform !== 'youtube'/);
  assert.match(app, /platform !== 'youtube'/);
});

test('Facebook publishing preparation is restored without claiming direct publishing', () => {
  assert.match(app, /\['youtube', 'tiktok', 'instagram', 'facebook'\]\.includes\(saved\.platform\)/);
  assert.match(app, /Facebook direct publishing is not connected/);
});

test('Settings explains current export, media, provider and publishing limits', () => {
  for (const phrase of [
    'AI-generated video clips are not available',
    'exports WebM',
    'Facebook direct publishing is not connected',
    'TikTok and Instagram currently support downloadable preparation packages only',
    'demo plan'
  ]) assert.ok(html.toLowerCase().includes(phrase.toLowerCase()), 'missing guidance: ' + phrase);
});
