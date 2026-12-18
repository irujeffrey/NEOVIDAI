const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = __dirname;
const storageDir = path.join(root, 'storage');
const tokenFile = path.join(storageDir, 'youtube-token.json');
const port = Number(process.env.PORT || 3000);
const redirectUri = process.env.YOUTUBE_REDIRECT_URI || `http://localhost:${port}/api/auth/youtube/callback`;
const mimeTypes = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const sessions = new Map();

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function getCookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').filter(Boolean).map((entry) => {
    const [key, ...value] = entry.trim().split('=');
    return [key, decodeURIComponent(value.join('='))];
  }));
}

function redirect(res, location, cookies = []) {
  res.writeHead(302, { Location: location, 'Set-Cookie': cookies });
  res.end();
}

function ensureConfig() {
  if (!process.env.YOUTUBE_CLIENT_ID || !process.env.YOUTUBE_CLIENT_SECRET) throw new Error('Missing YOUTUBE_CLIENT_ID or YOUTUBE_CLIENT_SECRET environment variable.');
}

async function exchangeCode(code) {
  const body = new URLSearchParams({ code, client_id: process.env.YOUTUBE_CLIENT_ID, client_secret: process.env.YOUTUBE_CLIENT_SECRET, redirect_uri: redirectUri, grant_type: 'authorization_code' });
  const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || 'YouTube token exchange failed.');
  return data;
}

async function handleApi(req, res, url) {
  if (url.pathname === '/api/youtube/status') return sendJson(res, 200, { connected: fs.existsSync(tokenFile) });
  if (url.pathname === '/api/auth/youtube') {
    ensureConfig();
    const state = crypto.randomBytes(24).toString('hex');
    sessions.set(state, Date.now());
    const params = new URLSearchParams({ client_id: process.env.YOUTUBE_CLIENT_ID, redirect_uri: redirectUri, response_type: 'code', access_type: 'offline', prompt: 'consent', scope: 'https://www.googleapis.com/auth/youtube.upload', state });
    return redirect(res, `https://accounts.google.com/o/oauth2/v2/auth?${params}`, [`oauth_state=${state}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600`]);
  }
  if (url.pathname === '/api/auth/youtube/callback') {
    const state = url.searchParams.get('state');
    const code = url.searchParams.get('code');
    const cookies = getCookies(req);
    if (!state || !code || cookies.oauth_state !== state || !sessions.has(state)) return sendJson(res, 400, { error: 'Invalid or expired YouTube authorization state.' });
    sessions.delete(state);
    const token = await exchangeCode(code);
    fs.mkdirSync(storageDir, { recursive: true });
    fs.writeFileSync(tokenFile, JSON.stringify(token, null, 2), { mode: 0o600 });
    return redirect(res, '/?youtube=connected', ['oauth_state=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0']);
  }
  return sendJson(res, 404, { error: 'API route not found.' });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    const requested = url.pathname === '/' ? '/index.html' : url.pathname;
    const file = path.resolve(root, `.${requested}`);
    if (!file.startsWith(root) || !fs.existsSync(file)) return sendJson(res, 404, { error: 'Not found.' });
    res.writeHead(200, { 'Content-Type': mimeTypes[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  } catch (error) {
    sendJson(res, 500, { error: error.message });
  }
});

server.listen(port, () => console.log(`NEOVIDAI running at http://localhost:${port}`));
