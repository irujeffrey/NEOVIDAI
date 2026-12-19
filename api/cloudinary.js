const crypto = require('node:crypto');
const { getUser } = require('./_lib/supabase');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  let session;
  try { session = await getUser(req, res); }
  catch (error) { return res.status(503).json({ error: error.message }); }
  if (!session) return res.status(401).json({ error: 'Sign in before uploading videos.' });
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env;
  if (!cloudName || !apiKey || !apiSecret) return res.status(503).json({ error: 'Cloudinary environment variables are not configured.' });
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `neovidai/${session.user.id}/drafts`;
  const signature = crypto.createHash('sha1').update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`).digest('hex');
  return res.status(200).json({ cloudName, apiKey, timestamp, folder, signature });
};
