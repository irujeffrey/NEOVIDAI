const test = require('node:test');
const assert = require('node:assert/strict');
const { chooseYouTubeCategory } = require('../youtube-category');

test('selects Education from instructional narration', () => {
  assert.equal(chooseYouTubeCategory({ title: 'Learn algebra', scenes: [{ narration: 'This mathematics lesson explains how to solve equations.' }] }).id, '27');
});
test('selects Music from song-focused video content', () => {
  assert.equal(chooseYouTubeCategory({ title: 'A new blues song', scenes: [{ narration: 'An original music video with vocals and instrumental soundtrack.' }] }).id, '10');
});
test('selects Gaming from gameplay content', () => {
  assert.equal(chooseYouTubeCategory({ title: 'Minecraft gameplay walkthrough' }).id, '20');
});
test('selects Technology from AI software content', () => {
  assert.equal(chooseYouTubeCategory({ title: 'Best artificial intelligence software tools' }).id, '28');
});
test('defaults safely to Entertainment when no topic is available', () => {
  assert.equal(chooseYouTubeCategory({ title: 'A beautiful day' }).id, '24');
  assert.equal(chooseYouTubeCategory(null).id, '24');
});
