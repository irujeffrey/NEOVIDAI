const { getUser } = require('./_lib/supabase');

// Provider-independent seam for a future free text/image-to-video provider.
// No provider is enabled by default: returning an explicit 503 prevents a still
// image or mock response from being presented as generated video.
module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  let session;
  try { session = await getUser(req, res); } catch (error) { return res.status(503).json({ error: error.message || 'Sign-in service unavailable.' }); }
  if (!session) return res.status(401).json({ error: 'Sign in before generating AI video clips.' });
  return res.status(503).json({ error: 'No free text-to-video provider is configured. NEOVIDAI can generate AI scene images now; video clips require a genuinely free provider to be enabled.' });
};
