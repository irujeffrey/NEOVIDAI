const { config, authRequest, setSessionCookies } = require('../_lib/supabase');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    config();
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ error: 'Enter a valid email address.' });
    }
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Choose a password between 8 and 128 characters.' });
    }
    const result = await authRequest('signup', { email: email.trim(), password });
    const session = result.access_token && result.refresh_token ? result : result.session;
    if (session?.access_token && session?.refresh_token) setSessionCookies(res, session);
    const user = result.user || session?.user;
    return res.status(201).json({
      user: user ? { id: user.id, email: user.email } : null,
      authenticated: Boolean(session?.access_token),
      needsEmailConfirmation: !session?.access_token
    });
  } catch (error) {
    return res.status(400).json({ error: error.message || 'Account creation failed.' });
  }
};
