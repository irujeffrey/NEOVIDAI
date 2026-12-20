const { clearSessionCookies, revokeSession } = require('../_lib/supabase');
const { appendCookies, cookie, tokenCookie, stateCookie } = require('../_youtube');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  await revokeSession(req);
  clearSessionCookies(res);
  appendCookies(res, [cookie(tokenCookie, '', { maxAge: 0 }), cookie(stateCookie, '', { maxAge: 0 })]);
  return res.status(200).json({ success: true });
};
