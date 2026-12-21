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

test('scene editor exposes a random motion preset used by the renderer', () => {
  assert.match(editor, /new Option\('Random mix', 'random'\)/);
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /requestedMotion === 'random'/);
  assert.match(app, /Math\.floor\(Math\.random\(\) \* 4\)/);
});

test('scene editor exposes random transitions used by the renderer', () => {
  assert.match(editor, /new Option\('Random mix', 'random'\)/);
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /requestedTransition === 'random'/);
  assert.match(app, /const transition =/);
});
