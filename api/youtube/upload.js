const { getAccessToken, appendCookies } = require('../_youtube');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const auth = await getAccessToken(req, res);
    if (!auth.accessToken) return res.status(401).json({ error: 'Connect YouTube before publishing.' });
    const { videoUrl, title, description, privacyStatus = 'private', tags = [] } = req.body || {};
    if (!videoUrl || !title) return res.status(400).json({ error: 'A saved video and title are required.' });
    const source = new URL(videoUrl);
    if (source.protocol !== 'https:' || source.hostname !== 'res.cloudinary.com') return res.status(400).json({ error: 'Only videos saved to Cloudinary can be published from NEOVIDAI.' });
    if (!['private', 'unlisted', 'public'].includes(privacyStatus)) return res.status(400).json({ error: 'Invalid YouTube privacy setting.' });
    const videoResponse = await fetch(source, { redirect: 'error' });
    if (!videoResponse.ok) return res.status(502).json({ error: 'NEOVIDAI could not retrieve the saved MP4.' });
    const contentType = videoResponse.headers.get('content-type') || '';
    if (contentType && !/video\/mp4/i.test(contentType)) return res.status(415).json({ error: 'The saved Cloudinary asset is not an MP4 video.' });
    const contentLength = Number(videoResponse.headers.get('content-length'));
    if (Number.isFinite(contentLength) && contentLength > 128 * 1024 * 1024) {
      return res.status(413).json({ error: 'This video is too large for the current server upload workflow.' });
    }
    const video = Buffer.from(await videoResponse.arrayBuffer());
    if (!video.length) return res.status(502).json({ error: 'The saved Cloudinary MP4 is empty.' });
    if (video.length > 128 * 1024 * 1024) return res.status(413).json({ error: 'This video is too large for the current server upload workflow.' });
    const metadata = { snippet: { title: String(title).slice(0, 100), description: String(description || '').slice(0, 5000), tags: Array.isArray(tags) ? tags.slice(0, 30).map((tag) => String(tag).slice(0, 30)) : [] }, status: { privacyStatus, selfDeclaredMadeForKids: false } };
    const start = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', { method: 'POST', headers: { Authorization: `Bearer ${auth.accessToken}`, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Length': String(video.length), 'X-Upload-Content-Type': 'video/mp4' }, body: JSON.stringify(metadata) });
    const uploadUrl = start.headers.get('location');
    if (!start.ok || !uploadUrl) { const data = await start.json().catch(() => ({})); return res.status(502).json({ error: data.error?.message || 'YouTube upload session could not be created.' }); }
    const uploaded = await fetch(uploadUrl, { method: 'PUT', headers: { Authorization: `Bearer ${auth.accessToken}`, 'Content-Type': 'video/mp4', 'Content-Length': String(video.length) }, body: video });
    const result = await uploaded.json().catch(() => ({}));
    if (!uploaded.ok) return res.status(502).json({ error: result.error?.message || 'YouTube rejected the video upload.' });
    if (auth.setCookie) appendCookies(res, auth.setCookie);
    return res.status(200).json({ id: result.id, url: result.id ? `https://www.youtube.com/watch?v=${result.id}` : null, title: result.snippet?.title });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'YouTube upload failed.' });
  }
};
