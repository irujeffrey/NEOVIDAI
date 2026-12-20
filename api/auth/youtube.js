const { config, cookie, appendCookies, crypto, stateCookie } = require('../_youtube');
const { getUser } = require('../_lib/supabase');
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const session = await getUser(req, res);
    if (!session) return res.status(401).json({ error: 'Sign in before connecting YouTube.' });
    const { clientId, redirectUri } = config();
    const state = crypto.randomBytes(24).toString('hex');
    const params = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, response_type: 'code', access_type: 'offline', prompt: 'consent', scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly', state });
    appendCookies(res, cookie(stateCookie, `${state}.${session.user.id}`, { maxAge: 600 }));
    return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
  } catch (error) {
    return res.status(503).json({ error: error.message || 'YouTube connection could not start.' });
  }
};
