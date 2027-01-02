const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const studio = fs.readFileSync(path.join(root, 'thumbnail-studio.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');

test('Creator Studio includes an editable professional thumbnail workspace', () => {
  for (const id of ['thumbnailStudio', 'thumbnailStudioPreview', 'thumbnailHeadline', 'thumbnailKicker', 'thumbnailTheme', 'regenerateThumbnail', 'generateThumbnailArtwork', 'thumbnailDownloadLink']) {
    assert.ok(html.includes('id="' + id + '"'), 'missing thumbnail control: ' + id);
  }
  assert.match(html, /thumbnail-studio\.js/);
});

test('thumbnail generator exports a 1280 by 720 landscape PNG design', () => {
  assert.match(studio, /canvas\.width = 1280/);
  assert.match(studio, /canvas\.height = 720/);
  assert.match(studio, /artworkBlob/);
  assert.match(studio, /backgroundBlob = artworkBlob/);
  assert.match(studio, /canvas\.toBlob\(blob =>/);
  assert.match(studio, /'image\/png'/);
  assert.match(studio, /THE DOCUMENTARY/);
  assert.match(studio, /NEOVIDAI FILMS/);
});

test('thumbnail design offers distinct visual presets and readable text treatment', () => {
  for (const theme of ['cinematic', 'documentary', 'bold', 'minimal']) assert.match(studio, new RegExp(theme + ':'));
  assert.match(studio, /createLinearGradient/);
  assert.match(studio, /wrapText/);
  assert.match(studio, /Arial Black/);
});

test('original story-specific artwork can replace the video frame as thumbnail background', () => {
  assert.match(app, /buildThumbnailArtworkPrompt/);
  assert.match(app, /aspectRatio: '16:9'/);
  assert.match(app, /fetch\('\/api\/generate-image'/);
  assert.match(app, /thumbnailArtworkBlob = await artworkResponse\.blob\(\)/);
  assert.match(app, /artworkBlob: thumbnailArtworkBlob/);
  assert.match(html, /Generate original AI artwork/);
  assert.match(html, /existing Cloudflare FLUX image generator/);
});

test('rendered video frame is passed through professional thumbnail design before YouTube use', () => {
  assert.match(app, /thumbnailSourceBlob = renderResult\.thumbnail/);
  assert.match(app, /NEOVIDAIThumbnailStudio\.createThumbnail/);
  assert.match(app, /thumbnailUrl = URL\.createObjectURL\(blob\)/);
  assert.match(app, /regenerateThumbnailButton\?\.addEventListener/);
});

test('thumbnail editor is responsive and provides a landscape preview', () => {
  assert.match(css, /\.thumbnail-studio-preview\{[^}]*aspect-ratio:16\/9/);
  assert.match(css, /@media\(max-width:700px\)\{\.thumbnail-studio/);
});
