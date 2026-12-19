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

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; if (data.length > 100000) reject(new Error('Request body is too large.')); });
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

function scriptDemoPlan(script, format, voice, mediaSource) {
  const sentences = script.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [script];
  const sceneCount = Math.max(1, Math.ceil(script.length / 260));
  const sentencesPerScene = Math.max(1, Math.ceil(sentences.length / sceneCount));
  const scenes = [];
  for (let index = 0; index < sentences.length; index += sentencesPerScene) {
    const narration = sentences.slice(index, index + sentencesPerScene).join(' ').trim();
    scenes.push({ time: `Scene ${scenes.length + 1}`, visual: 'Supporting visual matched to the script', narration });
  }
  return { title: 'Script-based video', hook: scenes[0]?.narration || 'Your script is ready to become a video.', duration: 'Based on script length', voice, format, mediaSource, scenes, captions: scenes.map((scene) => scene.narration), status: 'demo', sourceScript: script };
}

async function generatePlan(input) {
  const { topic, script, inputMode, format, voice, mediaSource } = input;
  const source = inputMode === 'script' ? script : topic;
  if (!process.env.GEMINI_API_KEY) return inputMode === 'script' ? scriptDemoPlan(source, format, voice, mediaSource) : demoPlan(topic, format, voice, mediaSource);
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const targetScenes = Math.max(1, Math.ceil(source.length / 260));
  const prompt = inputMode === 'script'
    ? `Turn the following creator-supplied script into a video plan with exactly ${targetScenes} scenes. Preserve every part of the script: do not summarize, omit, reorder, or invent narration. Split the original wording across scenes as needed; the combined scene narration must contain the complete script. Use a variable scene count based on script length, not a fixed four-scene template. Create visuals and captions that match each section. SCRIPT:\n---\n${source}\n---\nReturn valid JSON only with this exact shape: {"title":"string","hook":"string","duration":"string","voice":"string","format":"string","mediaSource":"string","scenes":[{"time":"string","visual":"string","narration":"string"}],"captions":["string"]}.`
    : `Create a concise short-form video plan for this topic: ${source}. Return valid JSON only with this exact shape: {"title":"string","hook":"string","duration":"string","voice":"string","format":"string","mediaSource":"string","scenes":[{"time":"string","visual":"string","narration":"string"}],"captions":["string"]}. Use 4 scenes, clear spoken narration, and captions suitable for a 45–60 second video.`;
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.7 } })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || 'Gemini generation failed.');
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini returned an empty response.');
    const plan = JSON.parse(text);
    if (inputMode === 'script') plan.sourceScript = source;
    return plan;
}

async function generateImage(input) {
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not configured.');
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ model: process.env.GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-image', input: input.prompt, response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: input.aspectRatio || '9:16', image_size: '1K' } })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || 'Gemini image generation failed.');
  const image = data.output_image?.data || data.steps?.flatMap((step) => step.content || []).find((item) => item.type === 'image')?.data;
  if (!image) throw new Error('Gemini returned no image.');
  return { dataUrl: `data:image/jpeg;base64,${image}` };
}

async function exchangeCode(code) {
  const body = new URLSearchParams({ code, client_id: process.env.YOUTUBE_CLIENT_ID, client_secret: process.env.YOUTUBE_CLIENT_SECRET, redirect_uri: redirectUri, grant_type: 'authorization_code' });
  const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || 'YouTube token exchange failed.');
  return data;
}

async function handleApi(req, res, url) {
  if (url.pathname === '/api/generate' && req.method === 'POST') {
    const input = JSON.parse(await readBody(req));
    const source = input.inputMode === 'script' ? input.script : input.topic;
    if (!source || source.trim().length < 3) return sendJson(res, 400, { error: input.inputMode === 'script' ? 'Paste a script first.' : 'Enter a video topic first.' });
    return sendJson(res, 200, await generatePlan(input));
  }
  if (url.pathname === '/api/generate-image' && req.method === 'POST') {
    try { return sendJson(res, 200, await generateImage(JSON.parse(await readBody(req)))); } catch (error) { return sendJson(res, 502, { error: error.message }); }
  }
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
