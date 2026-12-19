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

function topicSceneCount(topic) {
  return Math.max(5, Math.min(10, 4 + Math.ceil(topic.length / 90)));
}

function depthSceneCount(topic, detailLevel) {
  const minimum = { quick: 5, standard: 6, deep: 8, full: 10 }[detailLevel] || 6;
  return Math.max(minimum, topicSceneCount(topic));
}

function depthDuration(detailLevel) {
  return { quick: '45–60 seconds', standard: '1–2 minutes', deep: '3–5 minutes', full: 'As long as needed for the topic' }[detailLevel] || '1–2 minutes';
}

function demoPlan(topic, format, voice, mediaSource, detailLevel) {
  const blueprints = [
    ['Opening context and hook', `Most people miss the real story behind ${topic.toLowerCase()}.`],
    ['Core definition and background', `First, understand what ${topic.toLowerCase()} really means and why it matters.`],
    ['Key detail one', 'The first important detail gives us the foundation for the bigger picture.'],
    ['Key detail two', 'A second detail adds context and shows what most explanations leave out.'],
    ['Real-world example', 'Here is a practical example that makes the idea easy to understand.'],
    ['Common mistake or misconception', 'The most common mistake is missing how these details connect.'],
    ['Useful takeaway', 'Use this insight to make a better decision or understand the subject more clearly.'],
    ['Summary and conclusion', 'Now you have the complete picture and the key points to remember.'],
    ['Final audience takeaway', 'Keep this framework in mind the next time you encounter this topic.'],
    ['Closing', 'Follow for more clear, useful stories.']
  ];
  const scenes = blueprints.slice(0, depthSceneCount(topic, detailLevel)).map(([visual, narration], index) => ({ time: `Scene ${index + 1}`, visual, narration }));
  return {
    title: topic,
    hook: `What if the way you think about ${topic.toLowerCase()} is completely wrong?`,
    duration: depthDuration(detailLevel),
    voice,
    format,
    mediaSource,
    scenes,
    captions: scenes.map((scene) => scene.narration),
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
  const { topic, script, inputMode, detailLevel, format, voice, mediaSource } = input;
  const source = inputMode === 'script' ? script : topic;
  if (!source || source.trim().length < 3) throw new Error(inputMode === 'script' ? 'Paste a script first.' : 'Enter a video topic first.');
  if (source.trim().length > (inputMode === 'script' ? 24000 : 800)) throw new Error(inputMode === 'script' ? 'That script is too long for one request. Split it into smaller projects.' : 'That topic is too long. Keep it under 800 characters.');
  if (!process.env.GEMINI_API_KEY) return inputMode === 'script' ? scriptDemoPlan(source, format, voice, mediaSource) : demoPlan(topic, format, voice, mediaSource, detailLevel);
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const targetScenes = inputMode === 'script' ? Math.max(1, Math.ceil(source.length / 260), depthSceneCount(source, detailLevel)) : depthSceneCount(source, detailLevel);
  const prompt = inputMode === 'script'
    ? `Turn the following creator-supplied script into a video plan with exactly ${targetScenes} scenes. Preserve every part of the script: do not summarize, omit, reorder, or invent narration. Split the original wording across scenes as needed; the combined scene narration must contain the complete script. Use a variable scene count based on script length, not a fixed four-scene template. Create visuals and captions that match each section. SCRIPT:\n---\n${source}\n---\nReturn valid JSON only with this exact shape: {"title":"string","hook":"string","duration":"string","voice":"string","format":"string","mediaSource":"string","scenes":[{"time":"string","visual":"string","narration":"string"}],"captions":["string"]}.`
    : `Create a comprehensive video plan for this topic: ${source}. The requested detail level is ${detailLevel || 'standard'} and the target duration is ${depthDuration(detailLevel)}. Use exactly ${targetScenes} scenes; do not force the topic into four scenes. Cover the context, important details, examples, misconceptions, practical takeaway, and conclusion as appropriate. Do not omit useful details or invent unsupported claims. Return valid JSON only with this exact shape: {"title":"string","hook":"string","duration":"string","voice":"string","format":"string","mediaSource":"string","scenes":[{"time":"string","visual":"string","narration":"string"}],"captions":["string"]}.`;
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.7 } })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || 'Gemini generation failed.');
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini returned an empty response.');
    let plan;
    try { plan = JSON.parse(text); } catch { throw new Error('Gemini returned an invalid video plan. Please try again.'); }
    if (!Array.isArray(plan.scenes) || !plan.scenes.length) throw new Error('Gemini returned a plan without scenes. Please try again.');
    if (inputMode === 'script') plan.sourceScript = source;
    return plan;
}

async function generateImage(input) {
  if (!process.env.CLOUDFLARE_ACCOUNT_ID || !process.env.CLOUDFLARE_API_TOKEN) throw new Error('Cloudflare image generation is not configured.');
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(process.env.CLOUDFLARE_ACCOUNT_ID)}/ai/run/@cf/black-forest-labs/flux-1-schnell`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` },
    body: JSON.stringify({ prompt: `${input.prompt} Composition aspect ratio ${input.aspectRatio || '9:16'}.` })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.errors?.[0]?.message || 'Cloudflare image generation failed.');
  const image = data.result?.image;
  if (!image) throw new Error('Cloudflare returned no image.');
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
