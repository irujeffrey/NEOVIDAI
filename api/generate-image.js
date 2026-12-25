const { getUser } = require('./_lib/supabase');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  let session;
  try { session = await getUser(req, res); }
  catch (error) { return res.status(503).json({ error: error.message || 'Sign-in service unavailable.' }); }
  if (!session) return res.status(401).json({ error: req.body?.action === 'transcribe' ? 'Sign in before transcribing audio.' : 'Sign in before generating AI scene images.' });
  const { action, prompt, aspectRatio, audioBase64, audioMimeType } = req.body || {};
  if (!process.env.CLOUDFLARE_ACCOUNT_ID || !process.env.CLOUDFLARE_API_TOKEN) {
    const service = action === 'transcribe' ? 'Audio transcription' : 'AI image generation';
    return res.status(503).json({ error: `${service} is not configured. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN to the Vercel project environment.` });
  }
  if (action === 'transcribe') {
    if (typeof audioBase64 !== 'string' || !audioBase64.trim()) return res.status(400).json({ error: 'An audio file is required for transcription.' });
    if (audioBase64.length > 35 * 1024 * 1024) return res.status(413).json({ error: 'Audio is too large for free transcription. Choose an audio file under approximately 25 MB.' });
    try {
      const audioBytes = Buffer.from(audioBase64.trim(), 'base64');
      if (!audioBytes.length) return res.status(400).json({ error: 'The uploaded audio could not be decoded.' });
      const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(process.env.CLOUDFLARE_ACCOUNT_ID)}/ai/run/@cf/openai/whisper`, {
        method: 'POST',
        headers: { 'Content-Type': typeof audioMimeType === 'string' && audioMimeType.startsWith('audio/') ? audioMimeType : 'application/octet-stream', Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` },
        body: audioBytes
      });
      const data = await response.json();
      if (!response.ok) return res.status(response.status === 429 ? 429 : 502).json({ error: data.errors?.[0]?.message || 'Cloudflare audio transcription failed.' });
      if (!data.result?.text) return res.status(502).json({ error: 'Cloudflare returned no spoken transcription.' });
      return res.status(200).json({ text: data.result.text, vtt: data.result.vtt || '', words: Array.isArray(data.result.words) ? data.result.words : [] });
    } catch (error) {
      return res.status(500).json({ error: error.message || 'Audio transcription failed.' });
    }
  }
  if (typeof prompt !== 'string' || prompt.trim().length < 3) return res.status(400).json({ error: 'An image prompt is required.' });
  if (prompt.trim().length > 4000) return res.status(413).json({ error: 'The visual prompt is too long.' });
  try {
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(process.env.CLOUDFLARE_ACCOUNT_ID)}/ai/run/@cf/black-forest-labs/flux-1-schnell`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` },
      body: JSON.stringify({ prompt: `${prompt.trim().slice(0, 1850)} Composition aspect ratio ${['9:16', '16:9', '1:1'].includes(aspectRatio) ? aspectRatio : '9:16'}.` })
    });
    const data = await response.json();
    if (!response.ok) {
      const providerMessage = data.errors?.[0]?.message || 'Cloudflare image generation failed.';
      if (/length of .prompt.|prompt.*2048|2048.*prompt/i.test(providerMessage)) return res.status(400).json({ error: 'The scene description exceeded Cloudflare’s 2,048-character limit. The prompt has been shortened; try generating this scene again.' });
      return res.status(502).json({ error: providerMessage });
    }
    const image = data.result?.image;
    if (!image) return res.status(502).json({ error: 'Cloudflare returned no image.' });
    return res.status(200).json({ dataUrl: `data:image/jpeg;base64,${image}` });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Image generation failed.' });
  }
};
