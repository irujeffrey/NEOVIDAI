const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('video recorder finalization has a bounded wait and safe cleanup path', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(source, /function waitForRecorderFinalization\(finished, timeoutMs = 20000\)/);
  assert.match(source, /Your browser did not finish encoding the video in time/);
  assert.match(source, /await waitForRecorderFinalization\(finished, 20000\)/);
  assert.match(source, /await waitForRecorderFinalization\(finished, 5000\)\.catch\(\(\) => \{\}\)/);
  assert.match(source, /await cleanupRender\(\);\s*throw error;/);
});
