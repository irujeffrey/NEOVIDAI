const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const net = require('node:net');

const root = path.join(__dirname, '..');
const pages = ['/', '/studio', '/jingle-studio', '/projects', '/publishing', '/video-series-studio', '/settings'];
const scripts = ['/video-series.js', '/video-series-studio.js', '/navigation.js'];

async function unusedPort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function startLocalServer() {
  const port = await unusedPort();
  const child = spawn(process.execPath, ['server.js'], {
    cwd: root,
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'ignore', 'pipe']
  });
  const origin = 'http://127.0.0.1:' + port;
  let lastError;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(origin + '/');
      if (response.ok) return { child, origin };
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  child.kill();
  throw lastError || new Error('Local server did not start.');
}

test('every workspace page has a Vercel rewrite to index.html', () => {
  const config = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  const rewrites = new Map(config.rewrites.map((item) => [item.source, item.destination]));
  for (const route of pages) {
    assert.equal(rewrites.get(route), '/index.html', 'missing Vercel rewrite for ' + route);
  }
});

test('local server serves every page route and required video-series/navigation script', async (t) => {
  const { child, origin } = await startLocalServer();
  t.after(() => child.kill('SIGTERM'));

  for (const route of pages) {
    const response = await fetch(origin + route);
    assert.equal(response.status, 200, route + ' should serve successfully');
    assert.match(response.headers.get('content-type') || '', /text\/html/);
    assert.match(await response.text(), /<!doctype html>/i);
  }

  for (const route of scripts) {
    const response = await fetch(origin + route);
    assert.equal(response.status, 200, route + ' should serve successfully');
    assert.match(response.headers.get('content-type') || '', /javascript/);
    assert.ok((await response.text()).length > 0);
  }
});

test('local server dispatches the added API routes and shared auth handler', async (t) => {
  const { child, origin } = await startLocalServer();
  t.after(() => child.kill('SIGTERM'));

  const checks = [
    ['/api/tts', 405],
    ['/api/generate-video', 405],
    ['/api/youtube/thumbnail', 405],
    ['/api/auth/login', 405],
    ['/api/auth/logout', 405]
  ];
  for (const [route, expectedStatus] of checks) {
    const response = await fetch(origin + route);
    assert.equal(response.status, expectedStatus, route + ' should reach its handler');
  }

  for (const route of ['/api/auth/me', '/api/auth/youtube', '/api/auth/youtube/callback']) {
    const response = await fetch(origin + route);
    assert.notEqual(response.status, 404, route + ' should be dispatched to api/auth');
  }
});
