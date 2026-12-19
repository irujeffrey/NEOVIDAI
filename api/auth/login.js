const { config, authRequest, setSessionCookies } = require('../_lib/supabase');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    config();
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Enter your account email and password.' });
    }
    const session = await authRequest('token?grant_type=password', { email: email.trim(), password });
    if (!session.access_token || !session.refresh_token) return res.status(502).json({ error: 'Supabase did not return a valid session.' });
    setSessionCookies(res, session);
    return res.status(200).json({ user: { id: session.user.id, email: session.user.email } });
  } catch (error) {
    return res.status(503).json({ error: error.message || 'Sign-in failed.' });
  }
};
