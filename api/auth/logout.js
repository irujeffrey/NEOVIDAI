const { clearSessionCookies } = require('../_lib/supabase');

module.exports = function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  clearSessionCookies(res);
  return res.status(200).json({ success: true });
};
