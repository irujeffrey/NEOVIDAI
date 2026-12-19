const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function loadLocalEnv() {
  const envFile = path.join(__dirname, '.env');
  if (!fs.existsSync(envFile)) return;
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || Object.prototype.hasOwnProperty.call(process.env, match[1])) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    process.env[match[1]] = value;
  }
}
loadLocalEnv();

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

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; if (data.length > 1000000) reject(new Error('Request body is too large (1 MB maximum).')); });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function demoPlan(topic, format, voice, mediaSource) {
  return {
    title: topic,
    hook: `What if the way you think about ${topic.toLowerCase()} is completely wrong?`,
    duration: '45–60 seconds',
    voice,
    format,
    mediaSource,
    scenes: [
      { time: '0–5s', visual: 'Bold opening visual with kinetic title', narration: `Most people miss the real story behind ${topic.toLowerCase()}.` },
      { time: '5–20s', visual: 'Supporting footage with animated callouts', narration: `Here is the key idea your audience needs to understand.` },
      { time: '20–42s', visual: 'Two to three quick visual examples', narration: `Break the idea into a simple example, a surprising detail, and a useful takeaway.` },
      { time: '42–60s', visual: 'Clean summary card with brand mark', narration: `Now you know what matters. Follow for the next story.` }
    ],
    captions: ['The real story is different.', 'Here is what matters.', 'Make the idea simple.', 'Follow for the next story.'],
    status: 'demo'
  };
}

async function generatePlan(input) {
  const { topic, format, voice, mediaSource } = input;
  if (!process.env.GEMINI_API_KEY) return demoPlan(topic, format, voice, mediaSource);
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const prompt = `Create a concise short-form video plan for this topic: ${topic}. Return valid JSON only with this exact shape: {"title":"string","hook":"string","duration":"string","voice":"string","format":"string","mediaSource":"string","scenes":[{"time":"string","visual":"string","narration":"string"}],"captions":["string"]}. Use 4 scenes, clear spoken narration, and captions suitable for a 45–60 second video.`;
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.7 } })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || 'Gemini generation failed.');
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini returned an empty response.');
  return JSON.parse(text);
}

async function exchangeCode(code) {
  const body = new URLSearchParams({ code, client_id: process.env.YOUTUBE_CLIENT_ID, client_secret: process.env.YOUTUBE_CLIENT_SECRET, redirect_uri: redirectUri, grant_type: 'authorization_code' });
  const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || 'YouTube token exchange failed.');
  return data;
}

async function handleApi(req, res, url) {
  const serverlessRoutes = {
    '/api/generate': './api/generate',
    '/api/generate-image': './api/generate-image',
    '/api/media': './api/media',
    '/api/voice': './api/voice',
    '/api/cloudinary': './api/cloudinary',
    '/api/auth/login': './api/auth/login',
    '/api/auth/signup': './api/auth/signup',
    '/api/auth/me': './api/auth/me',
    '/api/auth/logout': './api/auth/logout',
    '/api/auth/youtube': './api/auth/youtube',
    '/api/auth/youtube/callback': './api/auth/youtube/callback',
    '/api/youtube/status': './api/youtube/status',
    '/api/youtube/upload': './api/youtube/upload',
    '/api/projects': './api/projects'
  };
  if (serverlessRoutes[url.pathname]) {
    if (['POST', 'PATCH', 'PUT'].includes(req.method)) {
      const raw = await readBody(req);
      try { req.body = raw ? JSON.parse(raw) : {}; }
      catch { return sendJson(res, 400, { error: 'Request body must be valid JSON.' }); }
    } else {
      req.body = {};
    }
    req.query = Object.fromEntries(url.searchParams.entries());
    res.status = (code) => { res.statusCode = code; return res; };
    res.redirect = (location) => { res.statusCode = 302; res.setHeader('Location', location); res.end(); return res; };
    res.json = (body) => {
      if (!res.headersSent) res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(body === undefined ? '' : JSON.stringify(body));
      return res;
    };
    res.send = (body) => { res.end(body); return res; };
    const handler = require(serverlessRoutes[url.pathname]);
    return handler(req, res);
  }
  return sendJson(res, 404, { error: 'API route not found.' });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    const requested = url.pathname === '/' ? '/index.html' : url.pathname;
    const publicFiles = new Set(['/index.html', '/app.js', '/free-editor.js', '/styles.css']);
    if (!publicFiles.has(requested)) return sendJson(res, 404, { error: 'Not found.' });
    const file = path.join(root, requested.slice(1));
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return sendJson(res, 404, { error: 'Not found.' });
    res.writeHead(200, { 'Content-Type': mimeTypes[path.extname(file)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
    fs.createReadStream(file).pipe(res);
  } catch (error) {
    sendJson(res, 500, { error: error.message });
  }
});

server.listen(port, () => console.log(`NEOVIDAI running at http://localhost:${port}`));
