const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const start = source.indexOf('function loadRenderImage');
const end = source.indexOf('\nfunction drawCoverMedia', start);
assert.ok(start >= 0 && end > start, 'render media loader functions should exist');
const loaderSource = source.slice(start, end);

function createHarness({ videoLoad = () => {}, imageLoad = () => {} } = {}) {
  let video;
  class FakeImage {
    set src(value) {
      this._src = value;
      queueMicrotask(() => imageLoad(this));
    }
  }
  const context = {
    Image: FakeImage,
    document: {
      createElement(tag) {
        assert.equal(tag, 'video');
        video = {
          crossOrigin: '', muted: false, loop: false, playsInline: false, preload: '',
          play: () => Promise.resolve(), load: () => videoLoad(video),
          set src(value) { this._src = value; }, get src() { return this._src; }
        };
        return video;
      }
    },
    window: { setTimeout, clearTimeout },
    Promise
  };
  vm.createContext(context);
  vm.runInContext(loaderSource + '\nthis.loadRenderMedia = loadRenderMedia;', context);
  return { load: context.loadRenderMedia, getVideo: () => video };
}

test('video media resolves when its first frame is available', async () => {
  const harness = createHarness({ videoLoad: (video) => queueMicrotask(() => video.onloadeddata()) });
  const result = await harness.load({ type: 'video', url: 'https://media.example/clip.mp4' }, 100);
  assert.equal(result.kind, 'video');
  assert.equal(result.source, harness.getVideo());
});

test('video media falls back to its preview when loading stalls', async () => {
  const harness = createHarness({ imageLoad: (image) => { image.naturalWidth = 640; image.naturalHeight = 360; image.onload(); } });
  const result = await harness.load({ type: 'video', url: 'https://media.example/slow.mp4', preview: 'https://media.example/poster.jpg' }, 10);
  assert.equal(result.kind, 'image');
  assert.equal(result.source._src, 'https://media.example/poster.jpg');
});

test('video media falls back to its preview after a media error', async () => {
  const harness = createHarness({ videoLoad: (video) => queueMicrotask(() => video.onerror()), imageLoad: (image) => image.onload() });
  const result = await harness.load({ type: 'video', url: 'https://media.example/broken.mp4', preview: 'https://media.example/poster.jpg' }, 100);
  assert.equal(result.kind, 'image');
});

test('video media resolves null when both the clip and preview fail', async () => {
  const harness = createHarness({ videoLoad: (video) => queueMicrotask(() => video.onerror()), imageLoad: (image) => image.onerror() });
  const result = await harness.load({ type: 'video', url: 'https://media.example/broken.mp4', preview: 'https://media.example/missing.jpg' }, 100);
  assert.equal(result, null);
});

test('image media resolves null when loading stalls', async () => {
  const harness = createHarness();
  const result = await harness.load({ type: 'image', url: 'https://media.example/stalled.jpg' }, 10);
  assert.equal(result, null);
});

test('image media resolves null after a load error', async () => {
  const harness = createHarness({ imageLoad: (image) => image.onerror() });
  const result = await harness.load({ type: 'image', url: 'https://media.example/broken.jpg' }, 100);
  assert.equal(result, null);
});
