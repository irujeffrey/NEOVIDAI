const test = require('node:test');
const assert = require('node:assert/strict');
const { splitIntoSentences, countWords, splitNarrationIntoParts, distributeScenesAcrossParts } = require('../video-series');

test('sentence detection preserves punctuation and complete spoken wording', () => {
  const script = 'First sentence. Second sentence! Is this the third? Yes, it is.';
  const sentences = splitIntoSentences(script);
  assert.equal(sentences.length, 4);
  assert.equal(sentences.join(' '), script);
});

test('series splitting creates the requested number of balanced parts at sentence boundaries', () => {
  const script = 'A short opening sentence. This is a longer second sentence with several words. A third sentence follows here. The final sentence closes the story.';
  const result = splitNarrationIntoParts(script, 3);
  assert.equal(result.actualPartCount, 3);
  assert.equal(result.parts.map(part => part.narration).join(' '), script);
  assert.ok(result.parts.every(part => part.wordCount > 0));
  assert.deepEqual(result.parts.map(part => part.index), [1, 2, 3]);
  assert.equal(result.warning, '');
});

test('requested part count is clamped and never creates empty sentence fragments', () => {
  const result = splitNarrationIntoParts('Only one complete sentence.', 8);
  assert.equal(result.requestedPartCount, 8);
  assert.equal(result.actualPartCount, 1);
  assert.match(result.warning, /only 1 complete sentences/i);
  assert.equal(result.parts[0].narration, 'Only one complete sentence.');
});

test('empty narration returns a helpful warning', () => {
  const result = splitNarrationIntoParts('   ', 3);
  assert.equal(result.actualPartCount, 0);
  assert.match(result.warning, /transcript/i);
});

test('sentence splitting retains punctuation, quotes and parentheses', () => {
  const script = 'He said, "We are ready!" (Everyone agreed.) Then they left.';
  assert.equal(splitIntoSentences(script).join(' '), script);
});

test('scene assignment keeps source order and assigns every scene once', () => {
  const parts = [
    { index: 1, narration: 'One two three.', wordCount: 3 },
    { index: 2, narration: 'Four five six seven.', wordCount: 4 }
  ];
  const scenes = [
    { narration: 'One two.', id: 'a' },
    { narration: 'Three.', id: 'b' },
    { narration: 'Four five.', id: 'c' },
    { narration: 'Six seven.', id: 'd' }
  ];
  const assigned = distributeScenesAcrossParts(scenes, parts);
  assert.deepEqual(assigned.flatMap(part => part.scenes).map(scene => scene.id), ['a', 'b', 'c', 'd']);
  assert.equal(assigned[0].scenes.length + assigned[1].scenes.length, scenes.length);
});

test('word counting handles whitespace and empty input', () => {
  assert.equal(countWords('  one\n two   three  '), 3);
  assert.equal(countWords(''), 0);
});
