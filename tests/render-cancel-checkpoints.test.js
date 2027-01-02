const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const start = source.indexOf('async function renderVisualDraft');
const end = source.indexOf('\nrenderButton.addEventListener', start);
assert.ok(start >= 0 && end > start, 'render function should exist');
const renderSource = source.slice(start, end);

test('cancellation is checked after scene media loading', () => {
  const loadEnd = renderSource.indexOf('const sceneMedia = await Promise.all');
  const nextStage = renderSource.indexOf('const previousFrame', loadEnd);
  assert.ok(loadEnd >= 0 && nextStage > loadEnd);
  assert.match(renderSource.slice(loadEnd, nextStage), /if \(isCancelled\(\)\) throw new Error\('Render cancelled by creator\.'\)/);
});

test('cancellation is checked after the recorder finalizes the video blob', () => {
  const recorderStop = renderSource.indexOf('const result = await waitForRecorderFinalization(finished, 20000);');
  assert.ok(recorderStop >= 0);
  assert.match(renderSource.slice(recorderStop, recorderStop + 180), /if \(isCancelled\(\)\) throw new Error\('Render cancelled by creator\.'\)/);
});
