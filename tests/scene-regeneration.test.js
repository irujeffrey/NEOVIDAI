const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const editor = fs.readFileSync(path.join(__dirname, '..', 'free-editor.js'), 'utf8');

test('scene editor can regenerate one AI visual without rebuilding the project', () => {
  assert.match(editor, /regenerateSceneVisual/);
  assert.match(editor, /fetch\('\/api\/generate-image'/);
  assert.match(editor, /mediaIndex/);
  assert.match(editor, /AI visual/);
});
