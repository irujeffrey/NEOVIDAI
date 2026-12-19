const crypto = require('node:crypto');

module.exports = function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env;
  if (!cloudName || !apiKey || !apiSecret) return res.status(503).json({ error: 'Cloudinary environment variables are not configured.' });
  const normalizedCloudName = cloudName.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{1,61}$/.test(normalizedCloudName) || normalizedCloudName.toLowerCase() === 'root') return res.status(503).json({ error: 'CLOUDINARY_CLOUD_NAME is invalid. Use only the Cloudinary cloud name from Dashboard → Product environment details, not “Root” or a full URL.' });
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'neovidai/drafts';
  const signature = crypto.createHash('sha1').update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`).digest('hex');
  return res.status(200).json({ cloudName: normalizedCloudName, apiKey, timestamp, folder, signature });
};
