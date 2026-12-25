const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function invoke(handler, req) {
  return new Promise((resolve, reject) => {
    const res = { statusCode: 200, headers: {}, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; resolve(this); return this; } };
    Promise.resolve(handler(req, res)).catch(reject);
  });
}

test('transcription requires an authenticated creator before contacting Cloudflare', async () => {
  const handler = require('../api/generate-image');
  const previousFetch = global.fetch;
  let called = false;
  global.fetch = async () => { called = true; return new Response('{}', { status: 200 }); };
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_ANON_KEY;
  process.env.SUPABASE_URL = '';
  process.env.SUPABASE_ANON_KEY = '';
  try {
    const res = await invoke(handler, { method: 'POST', body: { action: 'transcribe', audioBase64: 'audio' }, headers: {} });
    assert.equal(res.statusCode, 503);
    assert.equal(called, false);
  } finally {
    global.fetch = previousFetch;
    process.env.SUPABASE_URL = previousUrl;
    process.env.SUPABASE_ANON_KEY = previousKey;
  }
});

test('missing Cloudflare configuration names the requested service', async () => {
  const handler = require('../api/generate-image');
  const previousFetch = global.fetch;
  const previous = {
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_ANON_KEY,
    account: process.env.CLOUDFLARE_ACCOUNT_ID,
    token: process.env.CLOUDFLARE_API_TOKEN
  };
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'test-key';
  delete process.env.CLOUDFLARE_ACCOUNT_ID;
  delete process.env.CLOUDFLARE_API_TOKEN;
  let providerCalls = 0;
  global.fetch = async (url) => {
    if (url.includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'creator' }), { status: 200 });
    providerCalls++;
    throw new Error('Cloudflare must not be called when configuration is missing');
  };
  try {
    const transcription = await invoke(handler, {
      method: 'POST',
      body: { action: 'transcribe', audioBase64: Buffer.from('audio').toString('base64') },
      headers: { cookie: 'neovidai_access=test-token' }
    });
    assert.equal(transcription.statusCode, 503);
    assert.match(transcription.body.error, /^Audio transcription is not configured\./);

    const image = await invoke(handler, {
      method: 'POST',
      body: { prompt: 'A cinematic landscape' },
      headers: { cookie: 'neovidai_access=test-token' }
    });
    assert.equal(image.statusCode, 503);
    assert.match(image.body.error, /^AI image generation is not configured\./);
    assert.equal(providerCalls, 0);
  } finally {
    global.fetch = previousFetch;
    if (previous.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previous.url;
    if (previous.key === undefined) delete process.env.SUPABASE_ANON_KEY; else process.env.SUPABASE_ANON_KEY = previous.key;
    if (previous.account === undefined) delete process.env.CLOUDFLARE_ACCOUNT_ID; else process.env.CLOUDFLARE_ACCOUNT_ID = previous.account;
    if (previous.token === undefined) delete process.env.CLOUDFLARE_API_TOKEN; else process.env.CLOUDFLARE_API_TOKEN = previous.token;
  }
});

test('transcription returns provider text and timestamps without rewriting it', async () => {
  const handler = require('../api/generate-image');
  const previousFetch = global.fetch;
  const previous = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY, account: process.env.CLOUDFLARE_ACCOUNT_ID, token: process.env.CLOUDFLARE_API_TOKEN };
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'test-key';
  process.env.CLOUDFLARE_ACCOUNT_ID = 'account';
  process.env.CLOUDFLARE_API_TOKEN = 'token';
  let cloudflareRequest;
  global.fetch = async (url, options) => {
    if (url.includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'creator' }), { status: 200 });
    cloudflareRequest = { url, options };
    return new Response(JSON.stringify({ result: { text: 'I said this twice.', vtt: 'WEBVTT\\n\\n00:00.000 --> 00:02.000\\nI said this twice.', words: [{ word: 'I', start: 0, end: 0.4 }, { word: 'said', start: 0.4, end: 0.8 }] } }), { status: 200 });
  };
  try {
    const res = await invoke(handler, { method: 'POST', body: { action: 'transcribe', audioBase64: Buffer.from('audio-bytes').toString('base64'), audioMimeType: 'audio/wav' }, headers: { cookie: 'neovidai_access=test-token' } });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.text, 'I said this twice.');
    assert.match(res.body.vtt, /00:02\.000/);
    assert.equal(cloudflareRequest.options.headers['Content-Type'], 'audio/wav');
    assert.deepEqual(Buffer.from(cloudflareRequest.options.body), Buffer.from('audio-bytes'));
  } finally {
    global.fetch = previousFetch;
    process.env.SUPABASE_URL = previous.url;
    process.env.SUPABASE_ANON_KEY = previous.key;
    process.env.CLOUDFLARE_ACCOUNT_ID = previous.account;
    process.env.CLOUDFLARE_API_TOKEN = previous.token;
  }
});

test('uploaded audio captions are rendered from timestamps and invalidated when audio changes', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const editor = fs.readFileSync(path.join(__dirname, '..', 'free-editor.js'), 'utf8');
  assert.match(app, /audioCaptions/);
  assert.match(app, /audioCaptionScale/);
  assert.match(editor, /Transcribe actual audio/);
  assert.match(editor, /parseVtt/);
  assert.match(editor, /parseWordTimestamps/);
  assert.match(editor, /data\.words/);
  assert.match(editor, /localNarrationBlob/);
  assert.match(editor, /selectedAudio/);
  assert.match(editor, /compactAudioChunksForTranscription/);
  assert.match(editor, /chunkSize = sampleRate \* 2/);
  assert.match(editor, /attempt <= 2/);
  assert.match(editor, /Transcribing audio segment/);
  assert.match(editor, /transcriptionProgress\.value = percent/);
  assert.match(editor, /Transcription complete · 100%/);
  assert.match(editor, /duration: decoded\.duration/);
  assert.match(editor, /encodeMonoWav/);
  assert.match(editor, /audio\/wav/);
  const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(index, /value="audio">Audio-synchronised captions/);
  assert.match(index, /audioSourceStatus/);
  const styles = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  assert.match(styles, /audio-source-status/);
  assert.match(editor, /neovidaiTranscribeAudio/);
  assert.match(app, /audio-source-ready/);
  assert.match(editor, /audioCaptions: null/);
  assert.match(editor, /Edit phrase text or timestamps/);
});


test('render audio starts only after scene media is ready', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const render = app.slice(app.indexOf('async function renderVisualDraft'));
  const mediaReady = render.indexOf('const sceneMedia = await Promise.all');
  const narrationStart = render.indexOf('voiceoverElement.play()');
  const musicStart = render.indexOf('backgroundMusicElement.play()');
  const firstScene = render.indexOf('for (let index = 0; index < scenes.length; index += 1)');
  assert.ok(mediaReady >= 0 && narrationStart > mediaReady);
  assert.ok(musicStart > mediaReady);
  assert.ok(firstScene > narrationStart && firstScene > musicStart);
  assert.match(render, /Start audio only after scene media has loaded/);
});
