const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const start = source.indexOf('function loadRenderImage');
const end = source.indexOf('\nfunction loadRenderMedia', start);
assert.ok(start >= 0 && end > start, 'render image loader should exist');
const loaderSource = source.slice(start, end);

function createHarness(imageLoad = () => {}) {
  class FakeImage {
    set src(value) {
      this._src = value;
      queueMicrotask(() => imageLoad(this));
    }
  }
  const context = {
    Image: FakeImage,
    window: { setTimeout, clearTimeout },
    Promise
  };
  vm.createContext(context);
  vm.runInContext(loaderSource + '\nthis.loadRenderImage = loadRenderImage;', context);
  return context.loadRenderImage;
}

test('image media resolves when its image loads', async () => {
  const load = createHarness((image) => { image.naturalWidth = 640; image.naturalHeight = 360; image.onload(); });
  const result = await load('https://media.example/ready.jpg', 100);
  assert.equal(result.kind, 'image');
  assert.equal(result.source._src, 'https://media.example/ready.jpg');
});

test('image media resolves null when loading stalls', async () => {
  const load = createHarness();
  const result = await load('https://media.example/stalled.jpg', 10);
  assert.equal(result, null);
});

test('image media resolves null after a load error', async () => {
  const load = createHarness((image) => image.onerror());
  const result = await load('https://media.example/broken.jpg', 100);
  assert.equal(result, null);
});
