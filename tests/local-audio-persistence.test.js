const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const restoreStart = source.indexOf('function restoreLocalAudioTrack');
const restoreEnd = source.indexOf('\nasync function getLocalMedia', restoreStart);
const serializeStart = source.indexOf('async function serializeLocalAudioTrack');
const serializeEnd = source.indexOf('\nasync function cacheProjectMedia', serializeStart);
assert.ok(restoreStart >= 0 && restoreEnd > restoreStart, 'audio restore helper should exist');
assert.ok(serializeStart >= 0 && serializeEnd > serializeStart, 'audio serializer should exist');

function createHarness({ fetchImpl, createObjectURL } = {}) {
  const context = {
    URL: { createObjectURL: createObjectURL || (() => 'blob:restored-audio') },
    fetch: fetchImpl || (async () => ({ ok: true, blob: async () => new Blob(['audio-bytes'], { type: 'audio/webm' }) })),
    Promise
  };
  vm.createContext(context);
  vm.runInContext(source.slice(restoreStart, restoreEnd) + '\n' + source.slice(serializeStart, serializeEnd) + '\nthis.restoreLocalAudioTrack = restoreLocalAudioTrack; this.serializeLocalAudioTrack = serializeLocalAudioTrack;', context);
  return context;
}

test('uploaded narration is stored as a durable audio Blob with its name', async () => {
  const harness = createHarness();
  const saved = await harness.serializeLocalAudioTrack({ url: 'blob:session-narration', name: 'voice take.webm', type: 'audio/webm' });
  assert.equal(saved.name, 'voice take.webm');
  assert.equal(saved.type, 'audio/webm');
  assert.equal(saved.localBlob.size, 11);
});

test('saved background music is restored with a fresh object URL', () => {
  const harness = createHarness({ createObjectURL: (blob) => 'blob:restored-' + blob.size });
  const restored = harness.restoreLocalAudioTrack({ name: 'music.mp3', type: 'audio/mpeg', localBlob: new Blob(['music'], { type: 'audio/mpeg' }) });
  assert.equal(restored.url, 'blob:restored-5');
  assert.equal(restored.name, 'music.mp3');
  assert.equal(restored.type, 'audio/mpeg');
});

test('audio uploads larger than 25 MB fail with a clear storage-limit message', async () => {
  const large = new Blob([new Uint8Array(25 * 1024 * 1024 + 1)], { type: 'audio/webm' });
  const harness = createHarness({ fetchImpl: async () => ({ ok: true, blob: async () => large }) });
  await assert.rejects(harness.serializeLocalAudioTrack({ url: 'blob:large-audio' }), /25 MB per-file storage limit/);
});

test('non-audio files are rejected by the audio persistence helper', async () => {
  const harness = createHarness({ fetchImpl: async () => ({ ok: true, blob: async () => new Blob(['image'], { type: 'image/png' }) }) });
  await assert.rejects(harness.serializeLocalAudioTrack({ url: 'blob:not-audio' }), /unsupported file type/);
});
