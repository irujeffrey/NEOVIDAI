const { getAccessToken, appendCookies } = require('../_youtube');

const MAX_THUMBNAIL_BYTES = 2 * 1024 * 1024;

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const auth = await getAccessToken(req, res);
    if (!auth.accessToken) return res.status(401).json({ error: 'Connect YouTube before uploading a thumbnail.' });
    if (auth.setCookie) appendCookies(res, auth.setCookie);
    const { videoId, mimeType, imageBase64 } = req.body || {};
    if (typeof videoId !== 'string' || !/^[a-zA-Z0-9_-]{6,}$/.test(videoId)) return res.status(400).json({ error: 'A valid YouTube video ID is required.' });
    if (!['image/png', 'image/jpeg'].includes(mimeType)) return res.status(415).json({ error: 'Thumbnail must be a PNG or JPEG image.' });
    if (typeof imageBase64 !== 'string' || imageBase64.length > Math.ceil(MAX_THUMBNAIL_BYTES * 4 / 3) + 8) return res.status(413).json({ error: 'Thumbnail must be 2 MB or smaller.' });
    const image = Buffer.from(imageBase64, 'base64');
    if (!image.length || image.length > MAX_THUMBNAIL_BYTES) return res.status(413).json({ error: 'Thumbnail must be between 1 byte and 2 MB.' });
    const signatureOk = mimeType === 'image/png'
      ? image.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
      : image.subarray(0, 3).equals(Buffer.from([255,216,255]));
    if (!signatureOk) return res.status(415).json({ error: 'The thumbnail file does not match its image type.' });
    const response = await fetch('https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=' + encodeURIComponent(videoId), {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + auth.accessToken, 'Content-Type': mimeType, 'Content-Length': String(image.length) },
      body: image
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(response.status === 403 ? 403 : 502).json({ error: data.error?.message || 'YouTube rejected the thumbnail.' });
    return res.status(200).json({ uploaded: true, videoId });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Thumbnail upload failed.' });
  }
};
