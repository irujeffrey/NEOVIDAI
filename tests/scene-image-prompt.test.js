const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadPromptBuilder(file) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const start = source.indexOf('function buildCompactSceneImagePrompt(plan, scene) {');
  assert.notEqual(start, -1, file + ' must define the scene image prompt builder');
  const end = source.indexOf('\n}\n', start);
  assert.notEqual(end, -1, file + ' prompt builder must be complete');
  return vm.runInNewContext(source.slice(start, end + 2) + '\nbuildCompactSceneImagePrompt');
}

for (const file of ['app.js', 'free-editor.js']) {
  test(file + ' preserves the scene description and explicit scene-specific style', () => {
    const buildPrompt = loadPromptBuilder(file);
    const prompt = buildPrompt(
      { title: 'Growing Up in 1970s America', creativeDirection: 'cinematic', visualBible: { style: 'cinematic' } },
      {
        visual: 'Cinematic montage fading out on a classic 1970s Polaroid photograph effect.',
        visualPrompt: 'A family gathered on a summer evening, presented as an authentic 1970s instant photograph.',
        visualStyle: '1970s Polaroid instant-film photograph'
      }
    );
    assert.match(prompt, /MANDATORY SCENE VISUAL STYLE \/ MEDIUM: 1970s Polaroid instant-film photograph/);
    assert.match(prompt, /classic 1970s Polaroid photograph effect/);
    assert.match(prompt, /authentic 1970s instant photograph/);
    assert.match(prompt, /Do not replace or reinterpret the requested scene style/);
    assert.doesNotMatch(prompt, /^Photorealistic cinematic scene image/);
  });

  test(file + ' does not allow a generic project style to override a scene treatment', () => {
    const buildPrompt = loadPromptBuilder(file);
    const prompt = buildPrompt(
      { creativeDirection: 'cinematic', visualBible: { style: 'cinematic' } },
      { visual: 'A hand-painted watercolor illustration of a quiet American street.' }
    );
    assert.match(prompt, /hand-painted watercolor illustration/);
    assert.doesNotMatch(prompt, /Project-wide style reference/);
    assert.doesNotMatch(prompt, /Photorealistic cinematic scene image/);
  });

  test(file + ' keeps the mandatory scene style near the beginning of long prompts', () => {
    const buildPrompt = loadPromptBuilder(file);
    const prompt = buildPrompt(
      { visualBible: { style: 'cinematic', characters: ['A recurring character with a detailed identity description'] } },
      {
        visual: 'A classic 1970s Polaroid photograph effect. ' + 'Detailed scene description. '.repeat(35),
        visualPrompt: 'Authentic instant-film image. ' + 'Additional details. '.repeat(35),
        visualStyle: '1970s Polaroid instant film'
      }
    );
    assert.ok(prompt.length <= 1800);
    assert.ok(prompt.indexOf('1970s Polaroid instant film') < 250);
    assert.match(prompt, /classic 1970s Polaroid photograph effect/);
  });
}
