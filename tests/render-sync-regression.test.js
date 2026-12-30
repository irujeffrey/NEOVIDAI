const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const appSource = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

test('fitted narration does not get stretched by a two-second scene minimum', () => {
  assert.match(
    appSource,
    /const sceneDurations = scenes\.map\(\(scene\) => Math\.max\(0\.25, Math\.min\(120, Number\(scene\.durationSeconds\) \|\| 3\)\)\)/
  );
  assert.doesNotMatch(
    appSource,
    /const sceneDurations = scenes\.map\(\(scene\) => Math\.max\(2, Math\.min\(120/
  );
});

test('mobile exports prefer the more broadly supported VP8 codec', () => {
  assert.match(
    appSource,
    /const mimeCandidates = mobileRender\s*\? \['video\/webm;codecs=vp8,opus', 'video\/webm;codecs=vp9,opus', 'video\/webm'\]/
  );
  assert.match(appSource, /const mimeType = mimeCandidates\.find/);
});

test('canvas capture requests a desynchronized 2D context where supported', () => {
  assert.match(appSource, /canvas\.getContext\('2d', \{ alpha: false, desynchronized: true \}\)/);
});
