const { getUser } = require('./_lib/supabase');

const VOICES = {
  'Warm confident narrator': { voice: 'Sulafat', style: 'Warm, confident, polished studio narration. Natural pace and clear diction.' },
  'Clear conversational narrator': { voice: 'Iapetus', style: 'Clear, conversational, natural American English delivery. Relaxed and articulate.' },
  'Energetic host': { voice: 'Puck', style: 'Energetic, engaging presenter delivery with expressive emphasis and an upbeat pace.' }
};

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });

  // This endpoint is deliberately opt-in. It will not use a possibly billable
  // Gemini project until the owner verifies Free Tier eligibility and enables it.
  if (process.env.GEMINI_TTS_FREE_TIER_ONLY !== 'true') {
    return res.status(503).json({ error: 'Free-tier narration is not enabled. Verify that your Gemini API project is on the Free Tier, then set GEMINI_TTS_FREE_TIER_ONLY=true.' });
  }
  const apiKey = process.env.GEMINI_TTS_API_KEY || '';
  if (!apiKey) return res.status(503).json({ error: 'GEMINI_TTS_API_KEY is not configured.' });

  const { text, voice } = req.body || {};
  if (typeof text !== 'string' || !text.trim()) return res.status(400).json({ error: 'Narration text is required.' });
  if (text.length > 12000) return res.status(413).json({ error: 'This narration is too long for one automatic voice-generation request. Shorten the script or split it into smaller videos.' });
  const selected = VOICES[voice] || VOICES['Warm confident narrator'];

  let session;
  try { session = await getUser(req, res); }
  catch (error) { return res.status(503).json({ error: error.message }); }
  if (!session) return res.status(401).json({ error: 'Sign in before generating AI narration.' });

  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        model: process.env.GEMINI_TTS_MODEL === 'gemini-3.8-flash-lite-tts' ? 'gemini-3.8-flash-lite-tts' : 'gemini-3.8-flash-tts',
        input: [{
          type: 'user_input',
          content: [{
            type: 'text',
            text: text.trim(),
            annotations: [{ type: 'speech_metadata', style: selected.style }]
          }]
        }],
        response_format: { type: 'audio' },
        generation_config: { speech_config: [{ voice: selected.voice }] }
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = data.error?.message || 'Gemini narration generation failed.';
      return res.status(response.status === 429 ? 429 : 502).json({ error: message });
    }

    const audioBase64 = data.output_audio?.data ||
      (Array.isArray(data.steps) ? data.steps.flatMap(step => Array.isArray(step.content) ? step.content : []).find(item => item.type === 'audio' && item.data)?.data : null);
    if (typeof audioBase64 !== 'string' || !audioBase64) {
      return res.status(502).json({ error: 'Gemini returned no audio. Please retry or upload a narration file.' });
    }
    const audio = Buffer.from(audioBase64, 'base64');
    if (!audio.length || audio.length > 25 * 1024 * 1024) {
      return res.status(502).json({ error: 'Gemini returned an empty or oversized audio file.' });
    }
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Length', String(audio.length));
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(audio);
  } catch (error) {
    return res.status(502).json({ error: error.message || 'Gemini narration generation failed.' });
  }
};
