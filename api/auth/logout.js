const { clearSessionCookies, revokeSession } = require('../_lib/supabase');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  await revokeSession(req);
  clearSessionCookies(res);
  return res.status(200).json({ success: true });
};
