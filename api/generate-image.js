module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  if (!process.env.CLOUDFLARE_ACCOUNT_ID || !process.env.CLOUDFLARE_API_TOKEN) return res.status(503).json({ error: 'Cloudflare image generation is not configured. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Vercel.' });
  const { prompt, aspectRatio } = req.body || {};
  if (!prompt || prompt.trim().length < 3) return res.status(400).json({ error: 'An image prompt is required.' });
  if (prompt.trim().length > 4000) return res.status(413).json({ error: 'The visual prompt is too long.' });
  try {
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(process.env.CLOUDFLARE_ACCOUNT_ID)}/ai/run/@cf/black-forest-labs/flux-1-schnell`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` },
      body: JSON.stringify({ prompt: `${prompt} Composition aspect ratio ${aspectRatio || '9:16'}.` })
    });
    const data = await response.json();
    if (!response.ok) return res.status(502).json({ error: data.errors?.[0]?.message || 'Cloudflare image generation failed.' });
    const image = data.result?.image;
    if (!image) return res.status(502).json({ error: 'Cloudflare returned no image.' });
    return res.status(200).json({ dataUrl: `data:image/jpeg;base64,${image}` });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Image generation failed.' });
  }
};
