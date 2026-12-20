const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const safeUrlSource = source.match(/function safeHttpsUrl\(value\) \{[\s\S]*?\n\}/)?.[0];
const sanitizerSource = source.match(/function sanitizeBackupMedia\(items\) \{[\s\S]*?\n\}/)?.[0];
assert.ok(safeUrlSource, 'safeHttpsUrl helper should exist');
assert.ok(sanitizerSource, 'sanitizeBackupMedia helper should exist');
const sandbox = { URL };
vm.runInNewContext(safeUrlSource + '\n' + sanitizerSource + '\nthis.sanitizeBackupMedia = sanitizeBackupMedia;', sandbox);
const sanitize = (items) => JSON.parse(JSON.stringify(sandbox.sanitizeBackupMedia(items)));

test('media backup retains generated image data URLs and safe stock media', () => {
  const result = sanitize([
    { type: 'image', generated: true, preview: 'data:image/png;base64,abc' },
    { type: 'image', preview: 'https://images.example/stock.jpg', page: 'https://pixabay.com/photos/example', author: 'Creator' }
  ]);
  assert.equal(result.length, 2);
  assert.equal(result[0].generated, true);
  assert.equal(result[1].preview, 'https://images.example/stock.jpg');
});

test('media backup excludes unsafe URLs and browser-local blob uploads', () => {
  const result = sanitize([
    { type: 'image', preview: 'http://insecure.example/image.jpg', page: 'https://pixabay.com/' },
    { type: 'image', preview: 'blob:https://neovidai.vercel.app/local-upload', page: 'https://pixabay.com/' },
    { type: 'image', generated: true, preview: 'data:text/html;base64,abc' }
  ]);
  assert.deepEqual(result, []);
});

test('media backup is capped at 40 items', () => {
  const items = Array.from({ length: 45 }, (_, index) => ({
    type: 'image',
    generated: true,
    preview: 'data:image/png;base64,' + index
  }));
  assert.equal(sanitize(items).length, 40);
});
