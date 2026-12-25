const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const restoreStart = source.indexOf('function restoreLocalMediaItems');
const restoreEnd = source.indexOf('\nasync function getLocalMedia', restoreStart);
const serializeStart = source.indexOf('async function serializeLocalMediaItem');
const serializeEnd = source.indexOf('\nasync function cacheProjectMedia', serializeStart);
assert.ok(restoreStart >= 0 && restoreEnd > restoreStart, 'local media restore helper should exist');
assert.ok(serializeStart >= 0 && serializeEnd > serializeStart, 'local media serializer should exist');

function createHarness({ fetchImpl, createObjectURL } = {}) {
  const context = {
    Blob,
    URL: { createObjectURL: createObjectURL || (() => 'blob:restored-media') },
    fetch: fetchImpl || (async () => ({ ok: true, blob: async () => new Blob(['image-bytes'], { type: 'image/png' }) })),
    sanitizeBackupMedia: (items) => items.filter((item) => item && typeof item.preview === 'string' && item.preview.startsWith('https://')),
    Promise
  };
  vm.createContext(context);
  vm.runInContext(source.slice(restoreStart, restoreEnd) + '\n' + source.slice(serializeStart, serializeEnd) + '\nthis.restoreLocalMediaItems = restoreLocalMediaItems; this.serializeLocalMediaItem = serializeLocalMediaItem;', context);
  return context;
}

test('uploaded image blob is stored as a durable IndexedDB value', async () => {
  const harness = createHarness();
  const item = await harness.serializeLocalMediaItem({ type: 'image', preview: 'blob:session-upload', author: 'Creator upload' });
  assert.equal(item.type, 'image');
  assert.equal(item.localBlob.type, 'image/png');
  assert.equal(item.localBlob.size, 11);
  assert.equal(item.preview, '');
});

test('restored local media receives a fresh object URL', () => {
  const harness = createHarness({ createObjectURL: (blob) => 'blob:restored-' + blob.size });
  const restored = harness.restoreLocalMediaItems([{ type: 'video', localBlob: new Blob(['clip'], { type: 'video/webm' }) }]);
  assert.equal(restored[0].preview, 'blob:restored-4');
  assert.equal(restored[0].url, 'blob:restored-4');
});

test('remote stock media continues using its HTTPS URL', async () => {
  const harness = createHarness();
  const item = await harness.serializeLocalMediaItem({ type: 'image', preview: 'https://cdn.example/image.jpg', page: 'https://example.com/source' });
  assert.equal(item.preview, 'https://cdn.example/image.jpg');
});

test('oversized local uploads fail with a clear storage-limit message', async () => {
  const large = new Blob([new Uint8Array(25 * 1024 * 1024 + 1)], { type: 'image/png' });
  const harness = createHarness({ fetchImpl: async () => ({ ok: true, blob: async () => large }) });
  await assert.rejects(harness.serializeLocalMediaItem({ preview: 'blob:large-upload' }), /25 MB per-file storage limit/);
});
