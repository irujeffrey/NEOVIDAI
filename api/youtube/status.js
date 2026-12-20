const { getAccessToken, appendCookies } = require('../_youtube');
const { handleYouTubeUpload } = require('../_lib/youtube-upload');
module.exports = async function handler(req, res) {
  if (req.method === 'POST') return handleYouTubeUpload(req, res);
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const auth = await getAccessToken(req, res);
    if (!auth.accessToken) return res.status(200).json({ connected: false });
    if (auth.setCookie) appendCookies(res, auth.setCookie);
    const response = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { Authorization: `Bearer ${auth.accessToken}` } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(200).json({ connected: false, error: data.error?.message || 'YouTube connection needs attention.' });
    const channel = data.items?.[0];
    return res.status(200).json({ connected: Boolean(channel), channel: channel ? { id: channel.id, title: channel.snippet?.title } : null });
  } catch (error) {
    return res.status(200).json({ connected: false, error: error.message || 'YouTube connection could not be checked.' });
  }
};
