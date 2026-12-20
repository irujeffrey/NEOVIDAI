const test = require('node:test');
const assert = require('node:assert/strict');

function invoke(handler, req) {
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      headers: {},
      status(code) { this.statusCode = code; return this; },
      getHeader(name) { return this.headers[name]; },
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


test('script demo planner splits long unpunctuated paragraphs without dropping words', async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const handler = require('../api/generate');
    const script = Array.from({ length: 320 }, (_, index) => 'word' + index).join(' ');
    const res = await invoke(handler, {
      method: 'POST',
      body: { inputMode: 'script', script, detailLevel: 'deep', format: 'landscape', voice: 'Narrator', mediaSource: 'Stock' }
    });
    assert.equal(res.statusCode, 200);
    assert.ok(res.body.scenes.length > 1);
    assert.ok(res.body.scenes.length <= 40);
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
    const tokens = { access_token: 'private-access-token', refresh_token: 'private-refresh-token', owner_id: 'creator-123' };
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


test('project API accepts long-form plans with up to 40 scenes', async () => {
  const previous = {
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_ANON_KEY,
    fetch: global.fetch
  };
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'test-anon-key';
  let inserts = 0;
  global.fetch = async (url) => {
    if (String(url).includes('/auth/v1/user')) {
      return new Response(JSON.stringify({ id: '11111111-1111-4111-8111-111111111111', email: 'creator@example.com' }), { status: 200 });
    }
    if (String(url).includes('/rest/v1/projects')) {
      inserts++;
      return new Response(JSON.stringify([{ id: '22222222-2222-4222-8222-222222222222' }]), { status: 201 });
    }
    throw new Error('Unexpected test fetch: ' + url);
  };
  try {
    const handler = require('../api/projects');
    const request = (count) => ({
      method: 'POST',
      url: '/api/projects',
      headers: { cookie: 'neovidai_access=test-access' },
      body: { title: 'Long-form video', format: 'landscape', plan: { scenes: Array.from({ length: count }, (_, i) => ({ narration: 'Scene ' + (i + 1) })) } }
    });
    const accepted = await invoke(handler, request(10));
    assert.equal(accepted.statusCode, 201);
    const rejected = await invoke(handler, request(41));
    assert.equal(rejected.statusCode, 400);
    assert.equal(inserts, 1);
  } finally {
    global.fetch = previous.fetch;
    if (previous.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previous.url;
    if (previous.key === undefined) delete process.env.SUPABASE_ANON_KEY; else process.env.SUPABASE_ANON_KEY = previous.key;
  }
});

test('AI image generation refuses unauthenticated requests before contacting the provider', async () => {
  const previous = {
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_ANON_KEY,
    fetch: global.fetch
  };
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'test-anon-key';
  let providerCalls = 0;
  global.fetch = async (url) => {
    if (String(url).includes('/auth/v1/user')) return new Response('{}', { status: 401 });
    providerCalls++;
    throw new Error('Provider should not be called');
  };
  try {
    const handler = require('../api/generate-image');
    const res = await invoke(handler, { method: 'POST', headers: {}, body: { prompt: 'Cinematic mountain landscape' } });
    assert.equal(res.statusCode, 401);
    assert.equal(providerCalls, 0);
  } finally {
    global.fetch = previous.fetch;
    if (previous.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previous.url;
    if (previous.key === undefined) delete process.env.SUPABASE_ANON_KEY; else process.env.SUPABASE_ANON_KEY = previous.key;
  }
});




test('YouTube OAuth callback rejects a different creator from the initiating session', async () => {
  const previous = {
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_ANON_KEY,
    clientId: process.env.YOUTUBE_CLIENT_ID,
    clientSecret: process.env.YOUTUBE_CLIENT_SECRET,
    redirect: process.env.YOUTUBE_REDIRECT_URI,
    fetch: global.fetch
  };
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'test-anon-key';
  process.env.YOUTUBE_CLIENT_ID = 'test-client';
  process.env.YOUTUBE_CLIENT_SECRET = 'test-client-secret';
  process.env.YOUTUBE_REDIRECT_URI = 'http://localhost:3000/api/auth/youtube/callback';
  let googleCalls = 0;
  global.fetch = async (url) => {
    if (String(url).includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'creator-two' }), { status: 200 });
    googleCalls++;
    throw new Error('Google token exchange must not occur');
  };
  try {
    const handler = require('../api/auth/youtube/callback');
    const res = await invoke(handler, {
      method: 'GET',
      query: { code: 'oauth-code', state: 'state-value' },
      headers: { cookie: 'neovidai_access=test-access; neovidai_youtube_state=state-value.creator-one' }
    });
    assert.equal(res.statusCode, 400);
    assert.equal(googleCalls, 0);
  } finally {
    global.fetch = previous.fetch;
    if (previous.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previous.url;
    if (previous.key === undefined) delete process.env.SUPABASE_ANON_KEY; else process.env.SUPABASE_ANON_KEY = previous.key;
    if (previous.clientId === undefined) delete process.env.YOUTUBE_CLIENT_ID; else process.env.YOUTUBE_CLIENT_ID = previous.clientId;
    if (previous.clientSecret === undefined) delete process.env.YOUTUBE_CLIENT_SECRET; else process.env.YOUTUBE_CLIENT_SECRET = previous.clientSecret;
    if (previous.redirect === undefined) delete process.env.YOUTUBE_REDIRECT_URI; else process.env.YOUTUBE_REDIRECT_URI = previous.redirect;
  }
});

test('YouTube cookie updates preserve Supabase session refresh cookies', () => {
  const youtube = require('../api/_youtube');
  const response = {
    headers: { 'Set-Cookie': ['neovidai_access=refreshed; HttpOnly'] },
    getHeader(name) { return this.headers[name]; },
    setHeader(name, value) { this.headers[name] = value; }
  };
  youtube.appendCookies(response, 'neovidai_youtube_state=state; HttpOnly');
  assert.equal(response.headers['Set-Cookie'].length, 2);
  assert.match(response.headers['Set-Cookie'][0], /neovidai_access/);
  assert.match(response.headers['Set-Cookie'][1], /neovidai_youtube_state/);
});

test('YouTube tokens cannot be used by a different signed-in creator', async () => {
  const previous = {
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_ANON_KEY,
    clientId: process.env.YOUTUBE_CLIENT_ID,
    secret: process.env.YOUTUBE_CLIENT_SECRET,
    redirect: process.env.YOUTUBE_REDIRECT_URI,
    fetch: global.fetch
  };
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'test-anon-key';
  process.env.YOUTUBE_CLIENT_ID = 'test-client';
  process.env.YOUTUBE_CLIENT_SECRET = 'test-client-secret';
  process.env.YOUTUBE_REDIRECT_URI = 'http://localhost:3000/api/auth/youtube/callback';
  const youtube = require('../api/_youtube');
  const encoded = youtube.encodeTokens({ access_token: 'private-access-token', refresh_token: 'private-refresh-token', owner_id: 'creator-one' });
  global.fetch = async () => new Response(JSON.stringify({ id: 'creator-two', email: 'other@example.com' }), { status: 200 });
  try {
    const result = await youtube.getAccessToken({
      headers: { cookie: 'neovidai_access=test-access; neovidai_youtube_tokens=' + encoded }
    }, { setHeader() {} });
    assert.equal(result.accessToken, null);
  } finally {
    global.fetch = previous.fetch;
    if (previous.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previous.url;
    if (previous.key === undefined) delete process.env.SUPABASE_ANON_KEY; else process.env.SUPABASE_ANON_KEY = previous.key;
    if (previous.clientId === undefined) delete process.env.YOUTUBE_CLIENT_ID; else process.env.YOUTUBE_CLIENT_ID = previous.clientId;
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


test('logout clears Supabase and YouTube HttpOnly cookies', async () => {
  const logout = require('../api/auth/logout');
  const res = await invoke(logout, { method: 'POST', headers: {} });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.headers['Set-Cookie'].length, 4);
  assert.ok(res.headers['Set-Cookie'].every((cookie) => cookie.includes('Max-Age=0') && cookie.includes('HttpOnly')));
  assert.ok(res.headers['Set-Cookie'].some((cookie) => cookie.startsWith('neovidai_youtube_tokens=')));
  assert.ok(res.headers['Set-Cookie'].some((cookie) => cookie.startsWith('neovidai_youtube_state=')));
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
