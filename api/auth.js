const { config, authRequest, setSessionCookies, clearSessionCookies, revokeSession, getUser } = require('./_lib/supabase');
const { config: youtubeConfig, cookie, appendCookies, crypto, stateCookie, tokenCookie, exchangeCode, encodeTokens, parseCookies } = require('./_youtube');
const facebook = require('./_facebook');

function routeName(req) {
  const value = req.query?.route;
  if (Array.isArray(value)) return value.join('/');
  return String(value || '').replace(/^\/+|\/+$/g, '');
}

async function login(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    config();
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) return res.status(400).json({ error: 'Enter your account email and password.' });
    const session = await authRequest('token?grant_type=password', { email: email.trim(), password });
    if (!session.access_token || !session.refresh_token) return res.status(502).json({ error: 'Supabase did not return a valid session.' });
    setSessionCookies(res, session);
    return res.status(200).json({ user: { id: session.user.id, email: session.user.email } });
  } catch (error) { return res.status(503).json({ error: error.message || 'Sign-in failed.' }); }
}

async function logout(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  await revokeSession(req);
  clearSessionCookies(res);
  appendCookies(res, [cookie(tokenCookie, '', { maxAge: 0 }), cookie(stateCookie, '', { maxAge: 0 })]);
  return res.status(200).json({ success: true });
}

async function me(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const session = await getUser(req, res);
    if (!session) return res.status(401).json({ authenticated: false });
    return res.status(200).json({ authenticated: true, user: { id: session.user.id, email: session.user.email } });
  } catch (error) { return res.status(503).json({ error: error.message || 'Authentication service unavailable.' }); }
}

async function youtubeStart(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const session = await getUser(req, res);
    if (!session) return res.status(401).json({ error: 'Sign in before connecting YouTube.' });
    const { clientId, redirectUri } = youtubeConfig();
    const state = crypto.randomBytes(24).toString('hex');
    const params = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, response_type: 'code', access_type: 'offline', prompt: 'consent', scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly', state });
    appendCookies(res, cookie(stateCookie, `${state}.${session.user.id}`, { maxAge: 600 }));
    return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
  } catch (error) { return res.status(503).json({ error: error.message || 'YouTube connection could not start.' }); }
}

async function youtubeCallback(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    youtubeConfig();
    const { code, state, error } = req.query || {};
    const session = await getUser(req, res);
    if (!session) return res.status(401).json({ error: 'Your NEOVIDAI session expired. Sign in and connect YouTube again.' });
    const cookies = parseCookies(req);
    if (error) return res.redirect(`/?youtube=error&message=${encodeURIComponent(String(error).slice(0, 200))}`);
    const [storedState, storedOwnerId] = (cookies[stateCookie] || '').split('.');
    if (typeof code !== 'string' || typeof state !== 'string' || storedState !== state || storedOwnerId !== session.user.id) return res.status(400).json({ error: 'Invalid or expired YouTube authorization state.' });
    const tokens = { ...(await exchangeCode(code)), owner_id: session.user.id };
    appendCookies(res, [cookie(tokenCookie, encodeTokens(tokens), { maxAge: 60 * 60 * 24 * 30 }), cookie(stateCookie, '', { maxAge: 0 })]);
    return res.redirect('/?youtube=connected');
  } catch (error) { return res.redirect(`/?youtube=error&message=${encodeURIComponent(String(error.message || 'YouTube authorization failed.').slice(0, 200))}`); }
}


async function facebookStart(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const session = await getUser(req, res);
    if (!session) return res.status(401).json({ error: 'Sign in before connecting Facebook.' });
    const { appId, redirectUri } = facebook.config();
    const state = crypto.randomBytes(24).toString('hex');
    const params = new URLSearchParams({
      client_id: appId, redirect_uri: redirectUri, response_type: 'code', state,
      scope: 'pages_show_list,pages_read_engagement,pages_manage_posts'
    });
    facebook.appendCookies(res, facebook.cookie(facebook.stateCookie, `${state}.${session.user.id}`, { maxAge: 600 }));
    return res.redirect(`https://www.facebook.com/${facebook.config().apiVersion}/dialog/oauth?${params}`);
  } catch (error) { return res.status(503).json({ error: error.message || 'Facebook connection could not start.' }); }
}

async function facebookCallback(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    facebook.config();
    const { code, state, error } = req.query || {};
    const session = await getUser(req, res);
    if (!session) return res.status(401).json({ error: 'Your NEOVIDAI session expired. Sign in and connect Facebook again.' });
    const cookies = facebook.parseCookies(req);
    if (error) return res.redirect(`/publishing?facebook=error&message=${encodeURIComponent(String(error).slice(0, 180))}`);
    const [storedState, storedOwnerId] = (cookies[facebook.stateCookie] || '').split('.');
    if (typeof code !== 'string' || typeof state !== 'string' || storedState !== state || storedOwnerId !== session.user.id) return res.status(400).json({ error: 'Invalid or expired Facebook authorization state.' });
    const tokens = { ...(await facebook.exchangeCode(code)), owner_id: session.user.id };
    facebook.appendCookies(res, [facebook.cookie(facebook.tokenCookie, facebook.encodeTokens(tokens), { maxAge: 60 * 60 * 24 * 30 }), facebook.cookie(facebook.stateCookie, '', { maxAge: 0 })]);
    return res.redirect('/publishing?facebook=connected');
  } catch (error) { return res.redirect(`/publishing?facebook=error&message=${encodeURIComponent(String(error.message || 'Facebook authorization failed.').slice(0, 180))}`); }
}

module.exports = async function handler(req, res) {
  const route = routeName(req);
  if (route === 'login') return login(req, res);
  if (route === 'logout') return logout(req, res);
  if (route === 'me') return me(req, res);
  if (route === 'youtube') return youtubeStart(req, res);
  if (route === 'youtube/callback') return youtubeCallback(req, res);
  if (route === 'facebook') return facebookStart(req, res);
  if (route === 'facebook/callback') return facebookCallback(req, res);
  return res.status(404).json({ error: 'Authentication route not found.' });
};
