const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('Video Series Studio page exposes transcript splitting and editable part review', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes('data-page-view="video-series-studio"'));
  assert.ok(html.includes('id="seriesNarration"'));
  assert.ok(html.includes('id="seriesPartCount"'));
  assert.ok(html.includes('id="seriesSplitResult"'));
  assert.ok(html.includes('id="seriesPartsList"'));
  assert.ok(html.includes('href="/video-series-studio"'));
});

test('series splitting helper loads before the page controller', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.indexOf('src="video-series.js"') < html.indexOf('src="video-series-studio.js"'));
});

test('page controller edits parts locally and does not claim they have been rendered or uploaded', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'video-series-studio.js'), 'utf8');
  assert.ok(script.includes('window.neovidaiVideoSeriesDraft'));
  assert.ok(script.includes('currentParts[index].customTitle'));
  assert.ok(script.includes('currentParts[index].narration'));
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes('No videos have been rendered or uploaded yet.'));
});
