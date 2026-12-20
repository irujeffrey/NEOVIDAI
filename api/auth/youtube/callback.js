const { config, cookie, appendCookies, exchangeCode, encodeTokens, parseCookies, stateCookie, tokenCookie } = require('../../_youtube');
const { getUser } = require('../../_lib/supabase');
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    config();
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
  } catch (error) {
    return res.redirect(`/?youtube=error&message=${encodeURIComponent(String(error.message || 'YouTube authorization failed.').slice(0, 200))}`);
  }
};
