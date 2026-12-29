const crypto = require('node:crypto');
const { getUser } = require('./_lib/supabase');

const tokenCookie = 'neovidai_facebook_tokens';
const stateCookie = 'neovidai_facebook_state';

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
  res.setHeader('Set-Cookie', [...values, ...(Array.isArray(cookies) ? cookies : [cookies])]);
}
function config() {
  const { FACEBOOK_APP_ID: appId, FACEBOOK_APP_SECRET: appSecret, FACEBOOK_REDIRECT_URI: redirectUri } = process.env;
  if (!appId || !appSecret || !redirectUri) throw new Error('Facebook Pages connection is not configured. Add FACEBOOK_APP_ID, FACEBOOK_APP_SECRET, and FACEBOOK_REDIRECT_URI in Vercel.');
  let parsed;
  try { parsed = new URL(redirectUri); } catch { throw new Error('FACEBOOK_REDIRECT_URI must be a valid callback URL.'); }
  if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') throw new Error('FACEBOOK_REDIRECT_URI must use HTTPS in production.');
  return { appId, appSecret, redirectUri, apiVersion: process.env.FACEBOOK_GRAPH_API_VERSION || 'v27.0' };
}
function encryptionKey() {
  return crypto.createHash('sha256').update(config().appSecret).digest();
}
function encodeTokens(tokens) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(tokens), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url');
}
function decodeTokens(value) {
  try {
    if (typeof value !== 'string' || value.length > 24000) return null;
    const packed = Buffer.from(value, 'base64url');
    if (packed.length < 29) return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), packed.subarray(0, 12));
    decipher.setAuthTag(packed.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(packed.subarray(28)), decipher.final()]).toString('utf8'));
  } catch { return null; }
}
async function exchangeCode(code) {
  const { appId, appSecret, redirectUri, apiVersion } = config();
  const url = new URL(`https://graph.facebook.com/${apiVersion}/oauth/access_token`);
  url.search = new URLSearchParams({ client_id: appId, client_secret: appSecret, redirect_uri: redirectUri, code }).toString();
  const response = await fetch(url, { redirect: 'error' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) throw new Error(data.error?.message || 'Facebook authorization failed.');
  const longUrl = new URL(`https://graph.facebook.com/${apiVersion}/oauth/access_token`);
  longUrl.search = new URLSearchParams({ grant_type: 'fb_exchange_token', client_id: appId, client_secret: appSecret, fb_exchange_token: data.access_token }).toString();
  const longResponse = await fetch(longUrl, { redirect: 'error' });
  const longData = await longResponse.json().catch(() => ({}));
  if (!longResponse.ok || !longData.access_token) throw new Error(longData.error?.message || 'Facebook long-lived token exchange failed.');
  return { access_token: longData.access_token, expires_at: Date.now() + Number(longData.expires_in || 5184000) * 1000 };
}
async function getFacebookSession(req, res) {
  const session = await getUser(req, res);
  if (!session) return { user: null, tokens: null };
  const tokens = decodeTokens(parseCookies(req)[tokenCookie]);
  if (!tokens?.access_token || tokens.owner_id !== session.user.id || (tokens.expires_at && tokens.expires_at <= Date.now())) return { user: session.user, tokens: null };
  return { user: session.user, tokens };
}
module.exports = { config, cookie, appendCookies, encodeTokens, decodeTokens, exchangeCode, getFacebookSession, parseCookies, stateCookie, tokenCookie, crypto };
