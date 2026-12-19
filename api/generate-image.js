module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'GEMINI_API_KEY is not configured.' });
  const { prompt, aspectRatio } = req.body || {};
  if (!prompt || prompt.trim().length < 3) return res.status(400).json({ error: 'An image prompt is required.' });
  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({ model: process.env.GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-image', input: prompt, response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: aspectRatio || '9:16', image_size: '1K' } })
    });
    const data = await response.json();
    if (!response.ok) return res.status(502).json({ error: data.error?.message || 'Gemini image generation failed.' });
    const image = data.output_image?.data || data.steps?.flatMap((step) => step.content || []).find((item) => item.type === 'image')?.data;
    if (!image) return res.status(502).json({ error: 'Gemini returned no image.' });
    return res.status(200).json({ dataUrl: `data:image/jpeg;base64,${image}` });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Image generation failed.' });
  }
};
