const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'free-editor.js'), 'utf8');

test('mobile scene editor collapses scene details while keeping desktop details open', () => {
  assert.match(source, /const details = document\.createElement\('details'\)/);
  assert.match(source, /details\.open = window\.matchMedia\('\(min-width: 681px\)'\)\.matches \|\| index === selectedSceneIndex/);
  assert.match(source, /details\.append\(detailsSummary\)/);
  assert.match(source, /details\.append\(fields\)/);
});

test('timeline selection opens the matching scene editor', () => {
  assert.match(source, /const details = target\?\.querySelector\('\.free-scene-details'\); if \(details\) details\.open = true/);
});

test('mobile scene editing controls have accessible touch targets and readable text', () => {
  assert.match(source, /\.free-scene-details>summary\{min-height:44px/);
  assert.match(source, /\.free-scene input,\.free-scene textarea,\.free-scene select[^}]*min-height:44px;font-size:16px/);
  assert.match(source, /\.scene-edit-actions button[^}]*min-height:44px/);
});

test('declined AI video clip generation is not exposed by the scene editor', () => {
  assert.doesNotMatch(source, /AI video clip/);
  assert.doesNotMatch(source, /generateSceneVideoClip/);
  assert.doesNotMatch(source, /fetch\('\/api\/generate-video'/);
});
