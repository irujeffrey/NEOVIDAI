const test = require('node:test');
const assert = require('node:assert/strict');

function invoke(handler, req) {
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      headers: {},
      status(code) { this.statusCode = code; return this; },
      setHeader(name, value) { this.headers[name] = value; },
      json(body) { this.body = body; resolve(this); return this; },
      send(body) { this.body = body; resolve(this); return this; }
    };
    Promise.resolve(handler(req, res)).catch(reject);
  });
}

test('generate rejects unsupported methods', async () => {
  const handler = require('../api/generate');
  const res = await invoke(handler, { method: 'GET' });
  assert.equal(res.statusCode, 405);
});

test('generate rejects missing and oversized topics', async () => {
  const handler = require('../api/generate');
  const missing = await invoke(handler, { method: 'POST', body: {} });
  assert.equal(missing.statusCode, 400);
  const oversized = await invoke(handler, {
    method: 'POST',
    body: { topic: 'x'.repeat(801), format: 'short', voice: 'Narrator', mediaSource: 'Stock' }
  });
  assert.equal(oversized.statusCode, 413);
});

test('generate returns a structured demo plan when Gemini is not configured', async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const handler = require('../api/generate');
    const res = await invoke(handler, {
      method: 'POST',
      body: { topic: 'The deep ocean', format: 'short', voice: 'Narrator', mediaSource: 'Stock' }
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, 'demo');
    assert.equal(res.body.scenes.length, 6);
    assert.equal(typeof res.body.scenes[0].narration, 'string');
  } finally {
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  }
});


test('generate supports full-script input and preserves the supplied wording in demo mode', async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const handler = require('../api/generate');
    const script = 'First sentence. Second sentence. Third sentence.';
    const res = await invoke(handler, {
      method: 'POST',
      body: { inputMode: 'script', script, detailLevel: 'quick', format: 'short', voice: 'Narrator', mediaSource: 'Stock' }
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.sourceMode, 'script');
    assert.equal(res.body.sourceScript, script);
    assert.equal(res.body.scenes.map((scene) => scene.narration).join(' '), script);
  } finally {
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  }
});

test('voice endpoint rejects unsupported methods and reports missing configuration', async () => {
  const handler = require('../api/voice');
  const wrongMethod = await invoke(handler, { method: 'GET' });
  assert.equal(wrongMethod.statusCode, 405);
  const previous = process.env.ELEVENLABS_API_KEY;
  delete process.env.ELEVENLABS_API_KEY;
  try {
    const missingConfig = await invoke(handler, { method: 'POST', body: { text: 'Hello' } });
    assert.equal(missingConfig.statusCode, 503);
  } finally {
    if (previous === undefined) delete process.env.ELEVENLABS_API_KEY;
    else process.env.ELEVENLABS_API_KEY = previous;
  }
});


test('YouTube OAuth tokens are encrypted before being stored in a cookie', () => {
  const previous = {
    id: process.env.YOUTUBE_CLIENT_ID,
    secret: process.env.YOUTUBE_CLIENT_SECRET,
    redirect: process.env.YOUTUBE_REDIRECT_URI
  };
  process.env.YOUTUBE_CLIENT_ID = 'test-client';
  process.env.YOUTUBE_CLIENT_SECRET = 'test-client-secret';
  process.env.YOUTUBE_REDIRECT_URI = 'http://localhost:3000/api/auth/youtube/callback';
  try {
    const youtube = require('../api/_youtube');
    const tokens = { access_token: 'private-access-token', refresh_token: 'private-refresh-token' };
    const encoded = youtube.encodeTokens(tokens);
    assert.equal(encoded.includes('private-access-token'), false);
    assert.deepEqual(youtube.decodeTokens(encoded), tokens);
    assert.equal(youtube.decodeTokens('not-a-valid-token'), null);
  } finally {
    if (previous.id === undefined) delete process.env.YOUTUBE_CLIENT_ID; else process.env.YOUTUBE_CLIENT_ID = previous.id;
    if (previous.secret === undefined) delete process.env.YOUTUBE_CLIENT_SECRET; else process.env.YOUTUBE_CLIENT_SECRET = previous.secret;
    if (previous.redirect === undefined) delete process.env.YOUTUBE_REDIRECT_URI; else process.env.YOUTUBE_REDIRECT_URI = previous.redirect;
  }
});

test('media endpoint requires a search query', async () => {
  const handler = require('../api/media');
  const res = await invoke(handler, { method: 'GET', url: '/api/media' });
  assert.equal(res.statusCode, 400);
});


test('auth endpoints reject unsupported methods', async () => {
  const login = require('../api/auth/login');
  const me = require('../api/auth/me');
  const projects = require('../api/projects');
  assert.equal((await invoke(login, { method: 'GET' })).statusCode, 405);
  assert.equal((await invoke(me, { method: 'POST' })).statusCode, 405);
  assert.equal((await invoke(projects, { method: 'PUT' })).statusCode, 405);
});

test('logout clears both HttpOnly session cookies', async () => {
  const logout = require('../api/auth/logout');
  const res = await invoke(logout, { method: 'POST', headers: {} });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.headers['Set-Cookie'].length, 2);
  assert.ok(res.headers['Set-Cookie'].every((cookie) => cookie.includes('Max-Age=0') && cookie.includes('HttpOnly')));
});


test('project API refuses requests without a creator session', async () => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_ANON_KEY;
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'test-anon-key';
  try {
    const projects = require('../api/projects');
    const res = await invoke(projects, { method: 'GET', url: '/api/projects', headers: {} });
    assert.equal(res.statusCode, 401);
    assert.match(res.body.error, /Sign in/);
  } finally {
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_ANON_KEY;
    else process.env.SUPABASE_ANON_KEY = previousKey;
  }
});

test('media endpoint returns an empty demo result when Pixabay is not configured', async () => {
  const previous = process.env.PIXABAY_API_KEY;
  delete process.env.PIXABAY_API_KEY;
  try {
    const media = require('../api/media');
    const res = await invoke(media, { method: 'GET', url: '/api/media?q=cinematic+ocean' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.source, 'demo');
    assert.deepEqual(res.body.items, []);
  } finally {
    if (previous === undefined) delete process.env.PIXABAY_API_KEY;
    else process.env.PIXABAY_API_KEY = previous;
  }
});
