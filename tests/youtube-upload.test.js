const test = require('node:test');
const assert = require('node:assert/strict');
const youtube = require('../api/_youtube');

function invoke(handler, req) {
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200, headers: {},
      status(code) { this.statusCode = code; return this; },
      getHeader(name) { return this.headers[name]; },
      setHeader(name, value) { this.headers[name] = value; },
      json(body) { this.body = body; resolve(this); return this; }
    };
    Promise.resolve(handler(req, res)).catch(reject);
  });
}

function setYouTubeEnv() {
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'test-anon-key';
  process.env.YOUTUBE_CLIENT_ID = 'test-client';
  process.env.YOUTUBE_CLIENT_SECRET = 'test-client-secret';
  process.env.YOUTUBE_REDIRECT_URI = 'http://localhost:3000/api/auth/youtube/callback';
}

function tokenCookie() {
  const encoded = youtube.encodeTokens({
    access_token: 'test-access-token',
    refresh_token: 'test-refresh-token',
    owner_id: 'creator-one',
    expires_at: Date.now() + 3600000
  });
  return 'neovidai_access=test-access; neovidai_youtube_tokens=' + encoded;
}

test('YouTube upload rejects non-Cloudinary sources before downloading', async () => {
  const previous = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY, id: process.env.YOUTUBE_CLIENT_ID, secret: process.env.YOUTUBE_CLIENT_SECRET, redirect: process.env.YOUTUBE_REDIRECT_URI, fetch: global.fetch };
  setYouTubeEnv();
  let cloudFetches = 0;
  global.fetch = async (url) => {
    if (String(url).includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'creator-one' }), { status: 200 });
    cloudFetches++;
    throw new Error('Cloudinary must not be fetched for an untrusted URL');
  };
  try {
    const handler = require('../api/youtube/status');
    const res = await invoke(handler, { method: 'POST', headers: { cookie: tokenCookie() }, body: { videoUrl: 'https://evil.example/video.mp4', title: 'Test video' } });
    assert.equal(res.statusCode, 400);
    assert.equal(cloudFetches, 0);
  } finally {
    global.fetch = previous.fetch;
    if (previous.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previous.url;
    if (previous.key === undefined) delete process.env.SUPABASE_ANON_KEY; else process.env.SUPABASE_ANON_KEY = previous.key;
    if (previous.id === undefined) delete process.env.YOUTUBE_CLIENT_ID; else process.env.YOUTUBE_CLIENT_ID = previous.id;
    if (previous.secret === undefined) delete process.env.YOUTUBE_CLIENT_SECRET; else process.env.YOUTUBE_CLIENT_SECRET = previous.secret;
    if (previous.redirect === undefined) delete process.env.YOUTUBE_REDIRECT_URI; else process.env.YOUTUBE_REDIRECT_URI = previous.redirect;
  }
});

test('YouTube upload uses private visibility by default and returns the published video URL', async () => {
  const previous = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY, id: process.env.YOUTUBE_CLIENT_ID, secret: process.env.YOUTUBE_CLIENT_SECRET, redirect: process.env.YOUTUBE_REDIRECT_URI, fetch: global.fetch };
  setYouTubeEnv();
  const calls = [];
  const mp4 = Buffer.from([0,0,0,16,0x66,0x74,0x79,0x70,0,0,0,0,0,0,0,0]);
  global.fetch = async (url, options = {}) => {
    const target = String(url);
    calls.push({ url: target, options });
    if (target.includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'creator-one' }), { status: 200 });
    if (target.includes('res.cloudinary.com')) return new Response(mp4, { status: 200, headers: { 'content-type': 'video/mp4', 'content-length': String(mp4.length) } });
    if (target.includes('uploadType=resumable')) return new Response('{}', { status: 200, headers: { location: 'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=test' } });
    if (target.includes('upload_id=test')) return new Response(JSON.stringify({ id: 'yt-video-123', snippet: { title: 'Test video' } }), { status: 200 });
    throw new Error('Unexpected fetch: ' + target);
  };
  try {
    const handler = require('../api/youtube/status');
    const res = await invoke(handler, {
      method: 'POST',
      headers: { cookie: tokenCookie() },
      body: { videoUrl: 'https://res.cloudinary.com/demo/video/upload/f_mp4/v1/sample.mp4', title: 'Test video' }
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.url, 'https://www.youtube.com/watch?v=yt-video-123');
    const createRequest = calls.find((call) => call.url.includes('uploadType=resumable'));
    assert.equal(JSON.parse(createRequest.options.body).status.privacyStatus, 'private');
  } finally {
    global.fetch = previous.fetch;
    if (previous.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previous.url;
    if (previous.key === undefined) delete process.env.SUPABASE_ANON_KEY; else process.env.SUPABASE_ANON_KEY = previous.key;
    if (previous.id === undefined) delete process.env.YOUTUBE_CLIENT_ID; else process.env.YOUTUBE_CLIENT_ID = previous.id;
    if (previous.secret === undefined) delete process.env.YOUTUBE_CLIENT_SECRET; else process.env.YOUTUBE_CLIENT_SECRET = previous.secret;
    if (previous.redirect === undefined) delete process.env.YOUTUBE_REDIRECT_URI; else process.env.YOUTUBE_REDIRECT_URI = previous.redirect;
  }
});


test('YouTube upload sends a future publishAt as a private scheduled video', async () => {
  const previous = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY, id: process.env.YOUTUBE_CLIENT_ID, secret: process.env.YOUTUBE_CLIENT_SECRET, redirect: process.env.YOUTUBE_REDIRECT_URI, fetch: global.fetch };
  setYouTubeEnv();
  const calls = [];
  const mp4 = Buffer.from([0,0,0,16,0x66,0x74,0x79,0x70,0,0,0,0,0,0,0,0]);
  const publishAt = new Date(Date.now() + 10 * 60_000).toISOString();
  global.fetch = async (url, options = {}) => {
    const target = String(url); calls.push({ url: target, options });
    if (target.includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'creator-one' }), { status: 200 });
    if (target.includes('res.cloudinary.com')) return new Response(mp4, { status: 200, headers: { 'content-type': 'video/mp4', 'content-length': String(mp4.length) } });
    if (target.includes('uploadType=resumable')) return new Response('{}', { status: 200, headers: { location: 'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=scheduled-test' } });
    if (target.includes('upload_id=scheduled-test')) return new Response(JSON.stringify({ id: 'yt-scheduled-123', snippet: { title: 'Scheduled video' }, status: { publishAt } }), { status: 200 });
    throw new Error('Unexpected fetch: ' + target);
  };
  try {
    const handler = require('../api/youtube/status');
    const res = await invoke(handler, { method: 'POST', headers: { cookie: tokenCookie() }, body: {
      videoUrl: 'https://res.cloudinary.com/demo/video/upload/f_mp4/v1/sample.mp4',
      title: 'Scheduled video', privacyStatus: 'private', publishAt, categoryId: '27', madeForKids: false, containsSyntheticMedia: true, language: 'en-US', tags: ['education','learning']
    } });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.scheduledAt, publishAt);
    const createRequest = calls.find((call) => call.url.includes('uploadType=resumable'));
    const metadata = JSON.parse(createRequest.options.body);
    assert.equal(metadata.status.privacyStatus, 'private');
    assert.equal(metadata.status.publishAt, publishAt);
    assert.equal(metadata.snippet.categoryId, '27');
    assert.deepEqual(metadata.snippet.tags, ['education','learning']);
    assert.equal(metadata.status.selfDeclaredMadeForKids, false);
    assert.equal(metadata.status.containsSyntheticMedia, true);
    assert.equal(metadata.snippet.defaultLanguage, 'en-US');
  } finally {
    global.fetch = previous.fetch;
    if (previous.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previous.url;
    if (previous.key === undefined) delete process.env.SUPABASE_ANON_KEY; else process.env.SUPABASE_ANON_KEY = previous.key;
    if (previous.id === undefined) delete process.env.YOUTUBE_CLIENT_ID; else process.env.YOUTUBE_CLIENT_ID = previous.id;
    if (previous.secret === undefined) delete process.env.YOUTUBE_CLIENT_SECRET; else process.env.YOUTUBE_CLIENT_SECRET = previous.secret;
    if (previous.redirect === undefined) delete process.env.YOUTUBE_REDIRECT_URI; else process.env.YOUTUBE_REDIRECT_URI = previous.redirect;
  }
});

test('YouTube upload rejects a scheduled time that is not in the future', async () => {
  const previous = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY, id: process.env.YOUTUBE_CLIENT_ID, secret: process.env.YOUTUBE_CLIENT_SECRET, redirect: process.env.YOUTUBE_REDIRECT_URI, fetch: global.fetch };
  setYouTubeEnv();
  let cloudFetches = 0;
  global.fetch = async (url) => {
    if (String(url).includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'creator-one' }), { status: 200 });
    cloudFetches++;
    throw new Error('Video must not be downloaded for an invalid schedule');
  };
  try {
    const handler = require('../api/youtube/status');
    const res = await invoke(handler, { method: 'POST', headers: { cookie: tokenCookie() }, body: {
      videoUrl: 'https://res.cloudinary.com/demo/video/upload/f_mp4/v1/sample.mp4',
      title: 'Invalid schedule', privacyStatus: 'private', publishAt: new Date(Date.now() - 60_000).toISOString()
    } });
    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /at least one minute in the future/i);
    assert.equal(cloudFetches, 0);
  } finally {
    global.fetch = previous.fetch;
    if (previous.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previous.url;
    if (previous.key === undefined) delete process.env.SUPABASE_ANON_KEY; else process.env.SUPABASE_ANON_KEY = previous.key;
    if (previous.id === undefined) delete process.env.YOUTUBE_CLIENT_ID; else process.env.YOUTUBE_CLIENT_ID = previous.id;
    if (previous.secret === undefined) delete process.env.YOUTUBE_CLIENT_SECRET; else process.env.YOUTUBE_CLIENT_SECRET = previous.secret;
    if (previous.redirect === undefined) delete process.env.YOUTUBE_REDIRECT_URI; else process.env.YOUTUBE_REDIRECT_URI = previous.redirect;
  }
});


test('YouTube thumbnail endpoint validates and uploads a PNG thumbnail', async () => {
  const previous = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY, id: process.env.YOUTUBE_CLIENT_ID, secret: process.env.YOUTUBE_CLIENT_SECRET, redirect: process.env.YOUTUBE_REDIRECT_URI, fetch: global.fetch };
  setYouTubeEnv();
  const png = Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]);
  let uploadCall;
  global.fetch = async (url, options = {}) => {
    const target = String(url);
    if (target.includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'creator-one' }), { status: 200 });
    uploadCall = { url: target, options };
    return new Response(JSON.stringify({ items: [{ id: 'thumbnail-one' }] }), { status: 200 });
  };
  try {
    const handler = require('../api/youtube/thumbnail');
    const res = await invoke(handler, { method: 'POST', headers: { cookie: tokenCookie() }, body: { videoId: 'yt-video-123', mimeType: 'image/png', imageBase64: png.toString('base64') } });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.uploaded, true);
    assert.match(uploadCall.url, /thumbnails\/set\?videoId=yt-video-123/);
    assert.equal(uploadCall.options.headers['Content-Type'], 'image/png');
    assert.deepEqual(Buffer.from(uploadCall.options.body), png);
  } finally {
    global.fetch = previous.fetch;
    if (previous.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previous.url;
    if (previous.key === undefined) delete process.env.SUPABASE_ANON_KEY; else process.env.SUPABASE_ANON_KEY = previous.key;
    if (previous.id === undefined) delete process.env.YOUTUBE_CLIENT_ID; else process.env.YOUTUBE_CLIENT_ID = previous.id;
    if (previous.secret === undefined) delete process.env.YOUTUBE_CLIENT_SECRET; else process.env.YOUTUBE_CLIENT_SECRET = previous.secret;
    if (previous.redirect === undefined) delete process.env.YOUTUBE_REDIRECT_URI; else process.env.YOUTUBE_REDIRECT_URI = previous.redirect;
  }
});

test('YouTube thumbnail endpoint rejects unsupported image types', async () => {
  const previous = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY, id: process.env.YOUTUBE_CLIENT_ID, secret: process.env.YOUTUBE_CLIENT_SECRET, redirect: process.env.YOUTUBE_REDIRECT_URI, fetch: global.fetch };
  setYouTubeEnv();
  let googleCalls = 0;
  global.fetch = async (url) => {
    if (String(url).includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'creator-one' }), { status: 200 });
    googleCalls++;
    throw new Error('Google should not be called for invalid image type');
  };
  try {
    const handler = require('../api/youtube/thumbnail');
    const res = await invoke(handler, { method: 'POST', headers: { cookie: tokenCookie() }, body: { videoId: 'yt-video-123', mimeType: 'image/gif', imageBase64: 'R0lGODlh' } });
    assert.equal(res.statusCode, 415);
    assert.equal(googleCalls, 0);
  } finally {
    global.fetch = previous.fetch;
    if (previous.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previous.url;
    if (previous.key === undefined) delete process.env.SUPABASE_ANON_KEY; else process.env.SUPABASE_ANON_KEY = previous.key;
    if (previous.id === undefined) delete process.env.YOUTUBE_CLIENT_ID; else process.env.YOUTUBE_CLIENT_ID = previous.id;
    if (previous.secret === undefined) delete process.env.YOUTUBE_CLIENT_SECRET; else process.env.YOUTUBE_CLIENT_SECRET = previous.secret;
    if (previous.redirect === undefined) delete process.env.YOUTUBE_REDIRECT_URI; else process.env.YOUTUBE_REDIRECT_URI = previous.redirect;
  }
});
