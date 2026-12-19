const COOKIE_ACCESS = 'neovidai_access';
const COOKIE_REFRESH = 'neovidai_refresh';

function config() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_ANON_KEY || '';
  if (!url || !key) throw new Error('Supabase is not configured. Add SUPABASE_URL and SUPABASE_ANON_KEY.');
  return { url, key };
}

function parseCookies(req) {
  return Object.fromEntries((req.headers?.cookie || '').split(';').filter(Boolean).map((part) => {
    const index = part.indexOf('=');
    return [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())];
  }));
}

function appendCookies(res, cookies) {
  const existing = res.getHeader?.('Set-Cookie');
  const values = existing ? (Array.isArray(existing) ? existing : [existing]) : [];
  res.setHeader('Set-Cookie', [...values, ...cookies]);
}

function cookie(name, value, maxAge) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${name}=${encodeURIComponent(value)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}

function setSessionCookies(res, session) {
  appendCookies(res, [
    cookie(COOKIE_ACCESS, session.access_token, Math.min(session.expires_in || 3600, 3600)),
    cookie(COOKIE_REFRESH, session.refresh_token, 60 * 60 * 24 * 30)
  ]);
}

async function revokeSession(req) {
  try {
    const { url, key } = config();
    const accessToken = parseCookies(req)[COOKIE_ACCESS];
    if (!accessToken) return;
    await fetch(`${url}/auth/v1/logout`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${accessToken}` }
    });
  } catch {
    // Always clear the browser session, even if the auth service is unavailable.
  }
}

function clearSessionCookies(res) {
  appendCookies(res, [
    cookie(COOKIE_ACCESS, '', 0),
    cookie(COOKIE_REFRESH, '', 0)
  ]);
}

async function authRequest(path, body) {
  const { url, key } = config();
  const response = await fetch(`${url}/auth/v1/${path}`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.msg || data.message || data.error_description || data.error || 'Supabase authentication failed.');
  return data;
}

async function getUser(req, res) {
  const { url, key } = config();
  const cookies = parseCookies(req);
  let accessToken = cookies[COOKIE_ACCESS];
  if (!accessToken && !cookies[COOKIE_REFRESH]) return null;

  let response = accessToken ? await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${accessToken}` }
  }) : null;

  if ((!response || response.status === 401) && cookies[COOKIE_REFRESH]) {
    const refreshed = await authRequest('token?grant_type=refresh_token', { refresh_token: cookies[COOKIE_REFRESH] });
    setSessionCookies(res, refreshed);
    accessToken = refreshed.access_token;
    response = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: key, Authorization: `Bearer ${accessToken}` }
    });
  }

  if (!response || !response.ok) {
    clearSessionCookies(res);
    return null;
  }
  return { user: await response.json(), accessToken, url, key };
}

async function databaseRequest(session, path, options = {}) {
  const response = await fetch(`${session.url}/rest/v1/${path}`, {
    method: options.method || 'GET',
    headers: {
      apikey: session.key,
      Authorization: `Bearer ${session.accessToken}`,
      'Content-Type': 'application/json',
      Prefer: options.prefer || 'return=representation'
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) throw new Error(data?.message || data?.hint || 'Database request failed.');
  return data;
}

module.exports = { config, authRequest, getUser, setSessionCookies, clearSessionCookies, revokeSession, databaseRequest };
