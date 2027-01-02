const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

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
const port = Number(process.env.PORT || 3000);
const mimeTypes = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const pageRoutes = new Set(['/', '/studio', '/jingle-studio', '/projects', '/publishing', '/video-series-studio', '/settings']);
const publicFiles = new Set([
  '/index.html', '/app.js', '/free-editor.js', '/jingle-studio.js',
  '/video-series.js', '/video-series-studio.js', '/navigation.js',
  '/styles.css', '/jingle-studio.css'
]);

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1000000) reject(new Error('Request body is too large (1 MB maximum).'));
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

async function handleApi(req, res, url) {
  const serverlessRoutes = {
    '/api/generate': './api/generate',
    '/api/generate-image': './api/generate-image',
    '/api/generate-video': './api/generate-video',
    '/api/tts': './api/tts',
    '/api/media': './api/media',
    '/api/voice': './api/voice',
    '/api/cloudinary': './api/cloudinary',
    '/api/youtube/status': './api/youtube/status',
    '/api/youtube/thumbnail': './api/youtube/thumbnail',
    '/api/projects': './api/projects'
  };
  const authRoutes = {
    '/api/auth/login': 'login',
    '/api/auth/me': 'me',
    '/api/auth/logout': 'logout',
    '/api/auth/youtube': 'youtube',
    '/api/auth/youtube/callback': 'youtube/callback'
  };
  const authRoute = authRoutes[url.pathname];
  const handlerPath = authRoute ? './api/auth' : serverlessRoutes[url.pathname];
  if (!handlerPath) return sendJson(res, 404, { error: 'API route not found.' });

  if (['POST', 'PATCH', 'PUT'].includes(req.method)) {
    const raw = await readBody(req);
    try { req.body = raw ? JSON.parse(raw) : {}; }
    catch { return sendJson(res, 400, { error: 'Request body must be valid JSON.' }); }
  } else {
    req.body = {};
  }
  req.query = Object.fromEntries(url.searchParams.entries());
  if (authRoute) req.query.route = authRoute;

  res.status = (code) => { res.statusCode = code; return res; };
  res.redirect = (location) => { res.statusCode = 302; res.setHeader('Location', location); res.end(); return res; };
  res.json = (body) => {
    if (!res.headersSent) res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(body === undefined ? '' : JSON.stringify(body));
    return res;
  };
  res.send = (body) => { res.end(body); return res; };
  const handler = require(handlerPath);
  return handler(req, res);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    const requested = pageRoutes.has(url.pathname) ? '/index.html' : url.pathname;
    if (!publicFiles.has(requested)) return sendJson(res, 404, { error: 'Not found.' });
    const file = path.join(root, requested.slice(1));
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return sendJson(res, 404, { error: 'Not found.' });
    res.writeHead(200, {
      'Content-Type': mimeTypes[path.extname(file)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin'
    });
    fs.createReadStream(file).pipe(res);
  } catch (error) {
    if (!res.headersSent) sendJson(res, 500, { error: error.message });
    else res.destroy(error);
  }
});

server.listen(port, () => console.log(`NEOVIDAI running at http://localhost:${port}`));
