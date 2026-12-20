const crypto = require('node:crypto');
const { getUser } = require('./_lib/supabase');
const tokenCookie = 'neovidai_youtube_tokens';
const stateCookie = 'neovidai_youtube_state';
function parseCookies(req) {
  return Object.fromEntries((req.headers?.cookie || '').split(';').filter(Boolean).map((entry) => {
    const [key, ...value] = entry.trim().split('=');
    return [key, decodeURIComponent(value.join('='))];
  }));
}
function cookie(name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (options.maxAge !== undefined) parts.push(`Max-Age=${options.maxAge}`);
  if (options.secure ?? (process.env.NODE_ENV === 'production')) parts.push('Secure');
  return parts.join('; ');
}
function appendCookies(res, cookies) {
  const existing = res.getHeader?.('Set-Cookie');
  const values = existing ? (Array.isArray(existing) ? existing : [existing]) : [];
  const additions = Array.isArray(cookies) ? cookies : [cookies];
  res.setHeader('Set-Cookie', [...values, ...additions]);
}
function config() {
  const { YOUTUBE_CLIENT_ID: clientId, YOUTUBE_CLIENT_SECRET: clientSecret, YOUTUBE_REDIRECT_URI: redirectUri } = process.env;
  if (!clientId || !clientSecret || !redirectUri) throw new Error('YouTube OAuth is not configured. Add YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, and YOUTUBE_REDIRECT_URI in Vercel.');
  let parsed;
  try { parsed = new URL(redirectUri); } catch { throw new Error('YOUTUBE_REDIRECT_URI must be a valid callback URL.'); }
  if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') throw new Error('YOUTUBE_REDIRECT_URI must use HTTPS in production.');
  return { clientId, clientSecret, redirectUri };
}
function tokenEncryptionKey() {
  const { clientSecret } = config();
  return crypto.createHash('sha256').update(clientSecret).digest();
}
function encodeTokens(tokens) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', tokenEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(tokens), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url');
}
function decodeTokens(value) {
  try {
    if (typeof value !== 'string' || value.length > 8192) return null;
    const packed = Buffer.from(value, 'base64url');
    if (packed.length < 29) return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', tokenEncryptionKey(), packed.subarray(0, 12));
    decipher.setAuthTag(packed.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(packed.subarray(28)), decipher.final()]).toString('utf8'));
  } catch { return null; }
}
async function exchangeCode(code) {
  const { clientId, clientSecret, redirectUri } = config();
  const body = new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: 'authorization_code' });
  const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error_description || 'YouTube authorization failed.');
  return { ...data, expires_at: Date.now() + ((data.expires_in || 3600) * 1000) };
}
async function getAccessToken(req, res) {
  const session = await getUser(req, res);
  if (!session) return { accessToken: null, setCookie: null };
  const tokens = decodeTokens(parseCookies(req)[tokenCookie]);
  if (!tokens?.access_token || tokens.owner_id !== session.user.id) return { accessToken: null, setCookie: null };
  if (tokens.expires_at && tokens.expires_at > Date.now() + 60000) return { accessToken: tokens.access_token, setCookie: null };
  if (!tokens.refresh_token) return { accessToken: null, setCookie: null };
  const { clientId, clientSecret } = config();
  const body = new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: tokens.refresh_token, grant_type: 'refresh_token' });
  const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error_description || 'YouTube authorization expired. Reconnect YouTube.');
  const next = { ...tokens, ...data, refresh_token: tokens.refresh_token, expires_at: Date.now() + ((data.expires_in || 3600) * 1000) };
  return { accessToken: next.access_token, setCookie: cookie(tokenCookie, encodeTokens(next), { maxAge: 60 * 60 * 24 * 30 }) };
}
module.exports = { config, cookie, appendCookies, decodeTokens, encodeTokens, exchangeCode, getAccessToken, parseCookies, stateCookie, tokenCookie, crypto };
