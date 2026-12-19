const { getUser } = require('../_lib/supabase');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const session = await getUser(req, res);
    if (!session) return res.status(401).json({ authenticated: false });
    return res.status(200).json({ authenticated: true, user: { id: session.user.id, email: session.user.email } });
  } catch (error) {
    return res.status(503).json({ error: error.message || 'Authentication service unavailable.' });
  }
};
