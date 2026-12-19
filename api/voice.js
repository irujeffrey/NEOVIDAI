const { getUser } = require('./_lib/supabase');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  if (!process.env.ELEVENLABS_API_KEY) return res.status(503).json({ error: 'ELEVENLABS_API_KEY is not configured.' });
  const { text, voiceId } = req.body || {};
  if (typeof text !== 'string' || !text.trim()) return res.status(400).json({ error: 'Narration text is required.' });
  if (text.length > 5000) return res.status(400).json({ error: 'Narration must be 5,000 characters or fewer.' });
  let session;
  try { session = await getUser(req, res); }
  catch (error) { return res.status(503).json({ error: error.message }); }
  if (!session) return res.status(401).json({ error: 'Sign in before generating paid voiceovers.' });
  const selectedVoice = voiceId || process.env.ELEVENLABS_VOICE_ID || 'JBFqnCBsd6RMkjVDRZzb';
  try {
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${selectedVoice}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'xi-api-key': process.env.ELEVENLABS_API_KEY, Accept: 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0.25, use_speaker_boost: true } })
    });
    if (!response.ok) {
      const errorText = await response.text();
      return res.status(502).json({ error: errorText || 'ElevenLabs voice generation failed.' });
    }
    const audio = Buffer.from(await response.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(audio);
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Voice generation failed.' });
  }
};
