const { getAccessToken, appendCookies } = require('../_youtube');

const MAX_VIDEO_BYTES = 128 * 1024 * 1024;

async function handleYouTubeUpload(req, res) {
  try {
    const auth = await getAccessToken(req, res);
    if (!auth.accessToken) return res.status(401).json({ error: 'Connect YouTube before publishing.' });
    if (auth.setCookie) appendCookies(res, auth.setCookie);
    const { videoUrl, title, description = '', privacyStatus = 'private', tags = [], publishAt, categoryId = '24', madeForKids = false, containsSyntheticMedia = false, language = 'en' } = req.body || {};
    if (typeof videoUrl !== 'string' || typeof title !== 'string' || !videoUrl || !title.trim()) {
      return res.status(400).json({ error: 'A saved video and title are required.' });
    }
    let source;
    try { source = new URL(videoUrl); } catch { return res.status(400).json({ error: 'The saved video URL is invalid.' }); }
    if (source.protocol !== 'https:' || source.hostname !== 'res.cloudinary.com' || source.username || source.password || source.port ||
        !source.pathname.includes('/video/upload/') || !source.pathname.toLowerCase().endsWith('.mp4')) {
      return res.status(400).json({ error: 'Only an HTTPS Cloudinary MP4 video can be published from NEOVIDAI.' });
    }
    if (!['private', 'unlisted', 'public'].includes(privacyStatus)) return res.status(400).json({ error: 'Invalid YouTube visibility setting.' });
    let scheduledAt = null;
    if (publishAt !== undefined && publishAt !== null && publishAt !== '') {
      if (typeof publishAt !== 'string' || !Number.isFinite(Date.parse(publishAt))) {
        return res.status(400).json({ error: 'Choose a valid YouTube publication date and time.' });
      }
      scheduledAt = new Date(publishAt);
      if (scheduledAt.getTime() <= Date.now() + 60_000) {
        return res.status(400).json({ error: 'Choose a publication time at least one minute in the future.' });
      }
      if (privacyStatus !== 'private') {
        return res.status(400).json({ error: 'YouTube scheduled videos must remain private until their scheduled publication time.' });
      }
      scheduledAt = scheduledAt.toISOString();
    }
    const videoResponse = await fetch(source, { redirect: 'error' });
    if (!videoResponse.ok) return res.status(502).json({ error: 'NEOVIDAI could not retrieve the saved MP4.' });
    const contentType = videoResponse.headers.get('content-type') || '';
    if (contentType && !/video\/mp4/i.test(contentType)) return res.status(415).json({ error: 'The saved Cloudinary asset is not an MP4 video.' });
    const contentLength = Number(videoResponse.headers.get('content-length'));
    if (Number.isFinite(contentLength) && contentLength > MAX_VIDEO_BYTES) return res.status(413).json({ error: 'This video is too large for the current server upload workflow (128 MB maximum).' });
    const video = Buffer.from(await videoResponse.arrayBuffer());
    if (!video.length) return res.status(502).json({ error: 'The saved Cloudinary MP4 is empty.' });
    if (video.length > MAX_VIDEO_BYTES) return res.status(413).json({ error: 'This video is too large for the current server upload workflow (128 MB maximum).' });
    if (video.length < 12 || video.toString('ascii', 4, 8) !== 'ftyp') return res.status(415).json({ error: 'The saved asset does not contain a valid MP4 file header.' });

    const allowedCategories = new Set(['10','17','19','20','22','23','24','25','26','27','28']);
    if (!allowedCategories.has(String(categoryId))) return res.status(400).json({ error: 'Choose a valid YouTube category.' });
    if (typeof madeForKids !== 'boolean') return res.status(400).json({ error: 'Audience setting must be true or false.' });
    if (typeof containsSyntheticMedia !== 'boolean') return res.status(400).json({ error: 'Synthetic media disclosure must be true or false.' });
    if (typeof language !== 'string' || !/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(language)) return res.status(400).json({ error: 'Choose a valid video language.' });
    const safeTags = [];
    let tagCharacters = 0;
    for (const rawTag of (Array.isArray(tags) ? tags : [])) {
      if (safeTags.length >= 30) break;
      const tag = String(rawTag).replace(/[^\p{L}\p{N}_ -]/gu, '').trim().slice(0, 30);
      if (!tag) continue;
      const cost = tag.length + (safeTags.length ? 1 : 0);
      if (tagCharacters + cost > 500) break;
      safeTags.push(tag);
      tagCharacters += cost;
    }
    const metadata = {
      snippet: {
        title: title.trim().slice(0, 100),
        categoryId: String(categoryId),
        defaultLanguage: language,
        description: String(description).slice(0, 5000),
        tags: safeTags
      },
      status: { privacyStatus, selfDeclaredMadeForKids: madeForKids, containsSyntheticMedia, ...(scheduledAt ? { publishAt: scheduledAt } : {}) }
    };
    const start = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
      method: 'POST',
      headers: { Authorization: `Bearer ${auth.accessToken}`, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Length': String(video.length), 'X-Upload-Content-Type': 'video/mp4' },
      body: JSON.stringify(metadata)
    });
    const uploadUrl = start.headers.get('location');
    let uploadTarget;
    try { uploadTarget = uploadUrl ? new URL(uploadUrl) : null; } catch { uploadTarget = null; }
    if (!start.ok || !uploadTarget || uploadTarget.protocol !== 'https:' || uploadTarget.hostname !== 'www.googleapis.com' || !uploadTarget.pathname.startsWith('/upload/youtube/v3/videos')) {
      const data = await start.json().catch(() => ({}));
      return res.status(502).json({ error: data.error?.message || 'YouTube upload session could not be created safely.' });
    }
    const uploaded = await fetch(uploadTarget, { method: 'PUT', headers: { Authorization: `Bearer ${auth.accessToken}`, 'Content-Type': 'video/mp4', 'Content-Length': String(video.length) }, body: video });
    const result = await uploaded.json().catch(() => ({}));
    if (!uploaded.ok) return res.status(502).json({ error: result.error?.message || 'YouTube rejected the video upload.' });
    return res.status(200).json({ id: result.id, url: result.id ? `https://www.youtube.com/watch?v=${result.id}` : null, title: result.snippet?.title || title.trim().slice(0, 100), scheduledAt: result.status?.publishAt || scheduledAt || null });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'YouTube upload failed.' });
  }
}

module.exports = { handleYouTubeUpload, MAX_VIDEO_BYTES };
