const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

test('rendered exports are rejected when empty or not a video blob', () => {
  assert.match(app, /if \(!\(blob instanceof Blob\) \|\| blob\.size === 0\)/);
  assert.match(app, /startsWith\('video\/'\)/);
  assert.match(app, /The video export is empty/);
  assert.match(app, /unsupported video file/);
});

test('rendered export is decoded and checked for readable video dimensions before download', () => {
  assert.match(app, /probe\.addEventListener\('loadeddata', onReady/);
  assert.match(app, /probe\.videoWidth > 0 && probe\.videoHeight > 0/);
  assert.match(app, /The rendered file could not be decoded for preview/);
  assert.match(app, /URL\.revokeObjectURL\(previewUrl\)/);
});

test('render flow validates the blob before exposing it as a completed draft', () => {
  const validation = app.indexOf('const outputInfo = await inspectRenderedVideoBlob(blob)');
  const exposeDraft = app.indexOf('draftBlob = blob', validation);
  const ready = app.indexOf("renderProgressLabel.textContent = 'Video ready · 100%'");
  assert.ok(validation >= 0);
  assert.ok(exposeDraft > validation);
  assert.ok(ready > exposeDraft);
});

test('render completion reports measured resolution, duration when available, and file size', () => {
  assert.match(app, /outputInfo\.width \+ ' × ' \+ outputInfo\.height/);
  assert.match(app, /outputInfo\.duration \? Math\.round\(outputInfo\.duration\)/);
  assert.match(app, /outputInfo\.sizeBytes \/ \(1024 \* 1024\)/);
  assert.match(app, /File opened successfully for preview/);
});
