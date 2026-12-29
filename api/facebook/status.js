const { getFacebookSession, config, cookie, appendCookies, encodeTokens, tokenCookie } = require('../_facebook');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const { user, tokens } = await getFacebookSession(req, res);
    if (!user) return res.status(401).json({ error: 'Sign in before checking Facebook Pages.' });
    if (!tokens) return res.status(200).json({ connected: false, pages: [] });
    const { apiVersion } = config();
    const url = new URL(`https://graph.facebook.com/${apiVersion}/me/accounts`);
    url.search = new URLSearchParams({ fields: 'id,name,access_token,tasks', limit: '100', access_token: tokens.access_token }).toString();
    const response = await fetch(url, { redirect: 'error' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(200).json({ connected: false, pages: [], error: data.error?.message || 'Facebook Pages access needs attention. Reconnect Facebook.' });
    const pages = Array.isArray(data.data) ? data.data.filter(page => page && typeof page.id === 'string' && typeof page.name === 'string' && typeof page.access_token === 'string') : [];
    const safePages = pages.map(({ id, name, tasks }) => ({ id, name, tasks: Array.isArray(tasks) ? tasks : [] }));
    const updated = { ...tokens, pages };
    appendCookies(res, cookie(tokenCookie, encodeTokens(updated), { maxAge: Math.max(60, Math.min(60 * 60 * 24 * 30, Math.floor((tokens.expires_at - Date.now()) / 1000))) }));
    return res.status(200).json({ connected: true, pages: safePages });
  } catch (error) {
    return res.status(200).json({ connected: false, pages: [], error: error.message || 'Facebook Pages could not be checked.' });
  }
};
