const test = require('node:test');
const assert = require('node:assert/strict');
const { countScriptWords, scriptSceneCount, splitNarration, expandScriptScenes, expandTopicScenes, hasCompleteSceneContent } = require('../api/_lib/scene-planning');

test('a one-minute narration receives roughly twenty visual scenes at three seconds each', () => {
  const script = Array.from({ length: 138 }, (_, index) => 'word' + index).join(' ');
  assert.equal(countScriptWords(script), 138);
  assert.equal(scriptSceneCount(script), 20);
  assert.equal(splitNarration(script, scriptSceneCount(script)).length, 20);
});

test('scene splitting preserves every spoken word in its original order', () => {
  const script = 'First line, with punctuation. Second line follows! And the final thought stays here.';
  const chunks = splitNarration(script, 4);
  assert.equal(chunks.length, 4);
  assert.equal(chunks.join(' '), script);
});

test('short scripts are not forced into excessive scenes and long scripts are capped safely', () => {
  assert.equal(scriptSceneCount('A very short line.'), 1);
  assert.equal(scriptSceneCount(Array(1000).fill('word').join(' ')), 40);
});

test('a short AI response is expanded to the target visual count with distinct shot directions', () => {
  const script = Array.from({ length: 144 }, (_, index) => 'spoken' + index).join(' ');
  const templates = [
    { visual: 'A girl makes a paper star.', visualPrompt: 'Same girl, same kitchen.' },
    { visual: 'Her father leaves for work.', visualPrompt: 'Same father, same lunchbox.' },
    { visual: 'He reveals a keepsake box.', visualPrompt: 'Same father and daughter.' }
  ];
  const scenes = expandScriptScenes(script, templates, 12);
  assert.equal(scenes.length, 12);
  assert.equal(scenes.map(scene => scene.narration).join(' '), script);
  assert.equal(new Set(scenes.map(scene => scene.shotType)).size, 10);
  assert.ok(scenes.every(scene => scene.visualPrompt.includes('Show ONLY this exact story beat:')));
  assert.ok(scenes.every(scene => scene.durationSeconds > 0));
});

test('topic plans expand sparse AI scenes to narration-aware visual coverage at three seconds per scene', () => {
  const narration = Array.from({ length: 144 }, (_, index) => 'spoken' + index).join(' ');
  const words = narration.split(' ');
  const scenes = expandTopicScenes([
    { visual: 'A city at sunrise.', narration: words.slice(0, 48).join(' ') },
    { visual: 'A person studies a map.', narration: words.slice(48, 96).join(' ') },
    { visual: 'A team reaches the summit.', narration: words.slice(96).join(' ') }
  ], 6);
  assert.equal(scenes.length, 21);
  assert.equal(scenes.map(scene => scene.narration).join(' '), narration);
  assert.equal(new Set(scenes.map(scene => scene.visual)).size, 21);
  assert.ok(scenes.every(scene => scene.visualPrompt.includes('Show ONLY this exact story beat:')));
});

test('topic plans respect a minimum scene count when narration is brief', () => {
  const scenes = expandTopicScenes([
    { visual: 'Opening view.', narration: 'A short opening.' },
    { visual: 'Closing view.', narration: 'A short conclusion.' }
  ], 6);
  assert.equal(scenes.length, 6);
  assert.equal(scenes.map(scene => scene.narration).join(' '), 'A short opening. A short conclusion.');
});

test('script demo planning uses narration-aware scene density at three seconds per scene', async () => {
  const handler = require('../api/generate');
  const script = Array.from({ length: 138 }, (_, index) => 'word' + index).join(' ');
  const response = await new Promise((resolve, reject) => {
    const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; resolve(this); return this; } };
    Promise.resolve(handler({ method: 'POST', body: { inputMode: 'script', script, detailLevel: 'quick', format: 'short', voice: 'Narrator', mediaSource: 'AI-generated visuals' } }, res)).catch(reject);
  });
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.scenes.length, 20);
  assert.equal(response.body.scenes.map(scene => scene.narration).join(' '), script);
});

test('generated scene validation rejects missing, blank, and whitespace-only narration or visuals', () => {
  assert.equal(hasCompleteSceneContent([{ visual: 'A clear scene.', narration: 'A complete sentence.' }]), true);
  assert.equal(hasCompleteSceneContent([]), false);
  assert.equal(hasCompleteSceneContent([{ visual: 'A clear scene.', narration: '' }]), false);
  assert.equal(hasCompleteSceneContent([{ visual: 'A clear scene.', narration: '   ' }]), false);
  assert.equal(hasCompleteSceneContent([{ visual: '   ', narration: 'A complete sentence.' }]), false);
  assert.equal(hasCompleteSceneContent([{ narration: 'A complete sentence.' }]), false);
  assert.equal(hasCompleteSceneContent([{ visual: 'A clear scene.' }]), false);
  assert.equal(hasCompleteSceneContent(Array(41).fill({ visual: 'Scene', narration: 'Words' })), false);
});
