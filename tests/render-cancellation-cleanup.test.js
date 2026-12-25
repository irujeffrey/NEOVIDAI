const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const start = source.indexOf('async function renderVisualDraft');
const end = source.indexOf('\nrenderButton.addEventListener', start);
assert.ok(start >= 0 && end > start, 'render function should exist');
const renderSource = source.slice(start, end);

test('render cancellation is checked during each animation frame, not only between scenes', () => {
  const frameLoop = renderSource.slice(renderSource.indexOf('while (performance.now() - started < sceneLength)'));
  assert.match(frameLoop, /if \(renderCancelRequested\) throw new Error\('Render cancelled by creator\.'\)/);
});

test('recorder failures are surfaced during frame rendering', () => {
  assert.match(renderSource, /recorderFailure = new Error\('The browser could not finish encoding this video\./);
  const frameLoop = renderSource.slice(renderSource.indexOf('while (performance.now() - started < sceneLength)'));
  assert.match(frameLoop, /if \(recorderFailure\) throw recorderFailure/);
});

test('render resources are cleaned after success and every post-recorder failure', () => {
  assert.match(renderSource, /const cleanupRender = async \(\) =>/);
  assert.match(renderSource, /if \(resourcesCleaned\) return/);
  assert.match(renderSource, /await cleanupRender\(\);\s*return \{ video: result, thumbnail \};/);
  assert.match(renderSource, /catch \(error\) \{[\s\S]*?await cleanupRender\(\);\s*throw error;/);
});
