const test = require('node:test');
const assert = require('node:assert/strict');

function invoke(handler, req) {
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      headers: {},
      status(code) { this.statusCode = code; return this; },
      setHeader(name, value) { this.headers[name] = value; return this; },
      json(body) { this.body = body; resolve(this); return this; },
      send(body) { this.body = body; resolve(this); return this; }
    };
    Promise.resolve(handler(req, res)).catch(reject);
  });
}

test('Gemini narration rejects unsupported methods and stays disabled by default', async () => {
  const handler = require('../api/tts');
  assert.equal((await invoke(handler, { method: 'GET' })).statusCode, 405);
  const previous = {
    enabled: process.env.GEMINI_TTS_FREE_TIER_ONLY,
    key: process.env.GEMINI_TTS_API_KEY
  };
  delete process.env.GEMINI_TTS_FREE_TIER_ONLY;
  delete process.env.GEMINI_TTS_API_KEY;
  try {
    const res = await invoke(handler, { method: 'POST', body: { text: 'Hello world' } });
    assert.equal(res.statusCode, 503);
    assert.match(res.body.error, /Free Tier/);
  } finally {
    if (previous.enabled === undefined) delete process.env.GEMINI_TTS_FREE_TIER_ONLY;
    else process.env.GEMINI_TTS_FREE_TIER_ONLY = previous.enabled;
    if (previous.key === undefined) delete process.env.GEMINI_TTS_API_KEY;
    else process.env.GEMINI_TTS_API_KEY = previous.key;
  }
});

test('Gemini narration validates text before calling any provider', async () => {
  const handler = require('../api/tts');
  const previous = {
    enabled: process.env.GEMINI_TTS_FREE_TIER_ONLY,
    key: process.env.GEMINI_TTS_API_KEY,
    fetch: global.fetch
  };
  process.env.GEMINI_TTS_FREE_TIER_ONLY = 'true';
  process.env.GEMINI_TTS_API_KEY = 'test-key';
  let calls = 0;
  global.fetch = async () => { calls += 1; throw new Error('Provider should not be called'); };
  try {
    const missing = await invoke(handler, { method: 'POST', body: {} });
    const oversized = await invoke(handler, { method: 'POST', body: { text: 'x'.repeat(12001) } });
    assert.equal(missing.statusCode, 400);
    assert.equal(oversized.statusCode, 413);
    assert.equal(calls, 0);
  } finally {
    global.fetch = previous.fetch;
    if (previous.enabled === undefined) delete process.env.GEMINI_TTS_FREE_TIER_ONLY; else process.env.GEMINI_TTS_FREE_TIER_ONLY = previous.enabled;
    if (previous.key === undefined) delete process.env.GEMINI_TTS_API_KEY; else process.env.GEMINI_TTS_API_KEY = previous.key;
  }
});

test('Gemini narration requires a signed-in creator before contacting Gemini', async () => {
  const handler = require('../api/tts');
  const previous = {
    enabled: process.env.GEMINI_TTS_FREE_TIER_ONLY,
    key: process.env.GEMINI_TTS_API_KEY,
    url: process.env.SUPABASE_URL,
    anon: process.env.SUPABASE_ANON_KEY,
    fetch: global.fetch
  };
  process.env.GEMINI_TTS_FREE_TIER_ONLY = 'true';
  process.env.GEMINI_TTS_API_KEY = 'test-key';
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'test-anon-key';
  let providerCalls = 0;
  global.fetch = async (url) => {
    if (String(url).includes('/auth/v1/user')) return new Response('{}', { status: 401 });
    providerCalls += 1;
    throw new Error('Gemini should not be called');
  };
  try {
    const res = await invoke(handler, { method: 'POST', headers: { cookie: 'neovidai_access=invalid' }, body: { text: 'Hello world' } });
    assert.equal(res.statusCode, 401);
    assert.equal(providerCalls, 0);
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [['GEMINI_TTS_FREE_TIER_ONLY', previous.enabled], ['GEMINI_TTS_API_KEY', previous.key], ['SUPABASE_URL', previous.url], ['SUPABASE_ANON_KEY', previous.anon]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test('Gemini narration returns WAV audio and maps the selected narrator style', async () => {
  const handler = require('../api/tts');
  const previous = {
    enabled: process.env.GEMINI_TTS_FREE_TIER_ONLY,
    key: process.env.GEMINI_TTS_API_KEY,
    url: process.env.SUPABASE_URL,
    anon: process.env.SUPABASE_ANON_KEY,
    fetch: global.fetch
  };
  process.env.GEMINI_TTS_FREE_TIER_ONLY = 'true';
  process.env.GEMINI_TTS_API_KEY = 'test-key';
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'test-anon-key';
  const wav = Buffer.from('RIFF-test-wav');
  let requestBody;
  global.fetch = async (url, options = {}) => {
    if (String(url).includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'creator-1' }), { status: 200 });
    if (String(url).includes('/v1beta/interactions')) {
      requestBody = JSON.parse(options.body);
      return new Response(JSON.stringify({ output_audio: { data: wav.toString('base64') } }), { status: 200 });
    }
    throw new Error('Unexpected request: ' + url);
  };
  try {
    const res = await invoke(handler, {
      method: 'POST',
      headers: { cookie: 'neovidai_access=test-access' },
      body: { text: 'A clear narration for this video.', voice: 'Clear conversational narrator' }
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers['Content-Type'], 'audio/wav');
    assert.deepEqual(res.body, wav);
    assert.equal(requestBody.model, 'gemini-3.8-flash-tts');
    assert.equal(requestBody.generation_config.speech_config[0].voice, 'Iapetus');
    assert.equal(requestBody.input[0].content[0].text, 'A clear narration for this video.');
  } finally {
    global.fetch = previous.fetch;
    for (const [key, value] of [['GEMINI_TTS_FREE_TIER_ONLY', previous.enabled], ['GEMINI_TTS_API_KEY', previous.key], ['SUPABASE_URL', previous.url], ['SUPABASE_ANON_KEY', previous.anon]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
