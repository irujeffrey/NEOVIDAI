const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const start = source.indexOf('function waitForRenderAudio');
const end = source.indexOf('\nfunction loadRenderMedia', start);
assert.ok(start >= 0 && end > start, 'render audio readiness helper should exist');
const helperSource = source.slice(start, end);

function createHarness(audioSetup = () => {}) {
  class FakeAudio {
    constructor(readyState = 0) {
      this.readyState = readyState;
      this.listeners = new Map();
    }
    addEventListener(name, callback) {
      this.listeners.set(name, callback);
    }
    removeEventListener(name) {
      this.listeners.delete(name);
    }
    load() {
      audioSetup(this);
    }
    emit(name) {
      this.listeners.get(name)?.();
    }
  }
  const context = {
    window: { setTimeout, clearTimeout },
    Promise
  };
  vm.createContext(context);
  vm.runInContext(helperSource + '\nthis.waitForRenderAudio = waitForRenderAudio;', context);
  return { wait: context.waitForRenderAudio, FakeAudio };
}

test('audio readiness resolves immediately when media is already playable', async () => {
  const { wait, FakeAudio } = createHarness();
  assert.equal(await wait(new FakeAudio(3), 100), true);
});

test('audio readiness resolves when canplay fires', async () => {
  const { wait, FakeAudio } = createHarness((audio) => queueMicrotask(() => {
    audio.readyState = 3;
    audio.emit('canplay');
  }));
  assert.equal(await wait(new FakeAudio(), 100), true);
});

test('audio readiness resolves false on media error', async () => {
  const { wait, FakeAudio } = createHarness((audio) => queueMicrotask(() => audio.emit('error')));
  assert.equal(await wait(new FakeAudio(), 100), false);
});

test('audio readiness resolves false when loading stalls', async () => {
  const { wait, FakeAudio } = createHarness();
  assert.equal(await wait(new FakeAudio(), 10), false);
});
