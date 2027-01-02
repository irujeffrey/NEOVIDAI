const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'jingle-studio.js'), 'utf8');

test('Jingle Studio is retained but paused and removed from main navigation', () => {
  assert.doesNotMatch(html, /href="\/jingle-studio"/);
  assert.match(html, /data-page-view="jingle-studio"/);
  assert.match(html, /data-page-view="jingle-studio"/);
  assert.match(html, /id="jingle-studio"/);
  assert.match(html, /href="jingle-studio\.css"/);
  assert.match(html, /src="jingle-studio\.js"/);
});

test('Jingle Studio accepts a script, voiceover, music and multiple visual assets', () => {
  for (const id of ['jingleScript', 'jingleVoice', 'jingleMusic', 'jingleVisuals', 'jingleStyle', 'jingleFormat']) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  assert.match(html, /id="jingleVisuals"[^>]*multiple/);
});

test('Jingle Studio supports local storyboard and browser WebM rendering', () => {
  assert.match(script, /captureStream\(30\)/);
  assert.match(script, /new MediaRecorder/);
  assert.match(script, /neovidai-jingle-drafts/);
  assert.match(script, /URL\.createObjectURL/);
});

test('Jingle Studio supports editable per-scene timing used by rendering', () => {
  assert.match(script, /jingle-scene-timing/);
  assert.match(script, /durationSeconds: 4/);
  assert.match(script, /timingTotal/);
  assert.match(script, /sceneDurations/);
});

test('Jingle Studio allows editing scene titles and narration before rendering', () => {
  assert.match(script, /Scene ' \+ \(i \+ 1\) \+ ' title/);
  assert.match(script, /Scene ' \+ \(i \+ 1\) \+ ' narration/);
  assert.match(script, /titleEditor\.addEventListener\('input'/);
  assert.match(script, /textEditor\.addEventListener\('input'/);
  assert.match(script, /scenes\.map\(s=>\(\{text:s\.text,title:s\.title/);
});

test('Jingle storyboard action gives feedback and does not hang on video assets', () => {
  assert.match(script, /Analysing script and preparing storyboard/);
  assert.match(script, /could not be loaded as video media/);
  assert.match(script, /setTimeout\(\(\) => reject/);
  assert.match(script, /buildStoryboardButton\.disabled=true/);
});

test('Jingle Studio can reopen saved storyboard drafts', () => {
  assert.match(html, /id="jingleLoadDraft"/);
  assert.match(script, /loadDraftOptions/);
  assert.match(script, /Storyboard reopened/);
  assert.match(script, /durationSeconds:s\.durationSeconds/);
});

test('Jingle Studio documents device voice preview and local-storage limits', () => {
  assert.match(html, /Free voice preview is available/);
  assert.match(script, /browser/);
});

test('Jingle Studio provides device voice selection and narration controls', () => {
  for (const id of ['jingleTtsVoice', 'jingleTtsRate', 'jingleTtsVolume', 'jingleTtsPreview', 'jingleTtsStop']) assert.match(html, new RegExp('id="' + id + '"'));
  assert.match(script, /speechSynthesis/);
  assert.match(script, /Previewing the jingle script/);
  assert.match(script, /not embedded in the export/);
});

test('Jingle Studio provides a local multitrack audio timeline', () => {
  assert.match(html, /id="jingleWaveform"/);
  assert.match(html, /id="jingleAudioTracks"/);
  assert.match(script, /tracks = \{ narration/);
  assert.match(script, /drawWaveform/);
  assert.match(script, /Previewing the audio mix/);
  assert.match(script, /effects: \{ label: 'Sound effects'/);
});

test('Jingle Studio applies audio timeline settings during preview and render', () => {
  assert.match(script, /track\.offset/);
  assert.match(script, /track\.trimStart/);
  assert.match(script, /track\.muted/);
  assert.match(script, /track\.solo/);
  assert.match(script, /source\.start\(scheduleAt \+ offset, start/);
  assert.match(script, /source\.loop = Boolean\(track\.loop/);
  assert.match(script, /audio mix with timeline settings/);
});

test('Jingle Studio accepts video files as narration or music sources', () => {
  assert.match(html, /id="jingleVoice"[^>]*accept="audio\/\*,video\/\*"/);
  assert.match(html, /id="jingleMusic"[^>]*accept="audio\/\*,video\/\*"/);
  assert.match(script, /file\.accept = 'audio\/\*,video\/\*'/);
  assert.match(script, /track\.mediaType === 'video'/);
  assert.match(script, /createMediaElementSource\(video\)/);
});

test('Jingle Studio accepts mobile FileList inputs and follows narration duration', () => {
  assert.match(script, /const selectedFiles = Array\.from\(files \|\| \[\]\)/);
  assert.match(script, /selectedFiles\.some/);
  assert.match(script, /const narrationTrack = decodedTracks\.find/);
  assert.match(script, /const total = narrationLength > 0 \? narrationLength/);
});

test('Jingle Studio exposes and applies trim-end controls', () => {
  assert.match(script, /const trimEnd = document\.createElement\('input'\)/);
  assert.match(script, /track\.trimEnd = Math\.max/);
  assert.match(script, /audio\.currentTime >= trimEnd/);
  assert.match(script, /Trim end in seconds/);
});

test('Jingle Studio allows replacing a scene visual after storyboard creation', () => {
  assert.match(script, /Scene visual/);
  assert.match(script, /assetSelect\.addEventListener\('change'/);
  assert.match(script, /s\.visual = assetSelect\.value === ''/);
  assert.match(script, /assets\.forEach\(\(asset, assetIndex\)/);
});

test('Jingle Studio supports scene reordering before rendering', () => {
  assert.match(script, /Move up/);
  assert.match(script, /Move down/);
  assert.match(script, /\[scenes\[i - 1\], scenes\[i\]\] = \[scenes\[i\], scenes\[i - 1\]\]/);
  assert.match(script, /\[scenes\[i\], scenes\[i \+ 1\]\] = \[scenes\[i \+ 1\], scenes\[i\]\]/);
});
