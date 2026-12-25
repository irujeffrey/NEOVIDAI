const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeVisualBible, normalizeSceneVisuals } = require('../api/_lib/visual-continuity');

test('visual bible applies continuity defaults and bounds creator-provided details', () => {
  const bible = normalizeVisualBible({
    style: '  Photorealistic   film ',
    palette: 'Warm amber and slate',
    characters: ['  Same lead character, short dark hair  ', '', 'Second character'],
    locations: ['Old harbour'],
    continuityRules: ['Keep the same coat']
  }, 'Keep the lead in a red coat', 'cinematic');
  assert.equal(bible.style, 'Photorealistic film');
  assert.equal(bible.palette, 'Warm amber and slate');
  assert.deepEqual(bible.characters, ['Same lead character, short dark hair', 'Second character']);
  assert.deepEqual(bible.locations, ['Old harbour']);
  assert.deepEqual(bible.continuityRules, ['Keep the same coat']);
  assert.equal(bible.creatorBrief, 'Keep the lead in a red coat');
});

test('scene normalization creates specific editable visual prompts and preserves narration', () => {
  const bible = normalizeVisualBible(null, 'Same lead character in every scene', 'documentary');
  const scenes = normalizeSceneVisuals([{ visual: 'A woman enters a station', narration: 'She arrives at the station.' }], bible);
  assert.equal(scenes.length, 1);
  assert.match(scenes[0].visualPrompt, /A woman enters a station/);
  assert.match(scenes[0].visualPrompt, /She arrives at the station/);
  assert.equal(scenes[0].narration, 'She arrives at the station.');
  assert.equal(scenes[0].shotType, 'cinematic medium-wide shot');
  assert.match(scenes[0].continuityNotes, /visual bible/);
});

test('scene normalization preserves detailed model visual prompts', () => {
  const prompt = 'A consistent close-up of the same red-jacketed lead at the harbour';
  const scenes = normalizeSceneVisuals([{ visual: 'At the harbour', visualPrompt: prompt, narration: 'Look at the harbour.' }], normalizeVisualBible());
  assert.equal(scenes[0].visualPrompt, prompt);
});
