function demoPlan(topic, format, voice, mediaSource) {
  return {
    title: topic,
    hook: `What if the way you think about ${topic.toLowerCase()} is completely wrong?`,
    duration: '45–60 seconds',
    voice,
    format,
    mediaSource,
    scenes: [
      { time: '0–5s', visual: 'Bold opening visual with kinetic title', narration: `Most people miss the real story behind ${topic.toLowerCase()}.` },
      { time: '5–20s', visual: 'Supporting footage with animated callouts', narration: 'Here is the key idea your audience needs to understand.' },
      { time: '20–42s', visual: 'Two to three quick visual examples', narration: 'Break the idea into a simple example, a surprising detail, and a useful takeaway.' },
      { time: '42–60s', visual: 'Clean summary card with brand mark', narration: 'Now you know what matters. Follow for the next story.' }
    ],
    captions: ['The real story is different.', 'Here is what matters.', 'Make the idea simple.', 'Follow for the next story.'],
    status: 'demo'
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  const { topic, format, voice, mediaSource } = req.body || {};
  if (typeof topic !== 'string' || topic.trim().length < 3) return res.status(400).json({ error: 'Enter a video topic first.' });
  if (topic.length > 500) return res.status(400).json({ error: 'Keep the video topic under 500 characters.' });
  if (typeof format !== 'string' || typeof voice !== 'string' || typeof mediaSource !== 'string') {
    return res.status(400).json({ error: 'Choose a video format, voice, and media source.' });
  }
  if (!process.env.GEMINI_API_KEY) return res.status(200).json(demoPlan(topic, format, voice, mediaSource));
  const { getUser } = require('./_lib/supabase');
  let session;
  try { session = await getUser(req, res); }
  catch (error) { return res.status(503).json({ error: error.message }); }
  if (!session) return res.status(401).json({ error: 'Sign in before using live AI generation.' });

  try {
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const prompt = `Create a concise short-form video plan for this topic: ${topic}. Return valid JSON only with this exact shape: {"title":"string","hook":"string","duration":"string","voice":"string","format":"string","mediaSource":"string","scenes":[{"time":"string","visual":"string","narration":"string"}],"captions":["string"]}. Use 4 scenes, clear spoken narration, and captions suitable for a 45–60 second video.`;
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.7 } })
    });
    const data = await response.json();
    if (!response.ok) return res.status(502).json({ error: data.error?.message || 'Gemini generation failed.' });
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return res.status(502).json({ error: 'Gemini returned an empty response.' });
    const plan = JSON.parse(text);
    if (!plan || typeof plan !== 'object' || typeof plan.title !== 'string' ||
        typeof plan.hook !== 'string' || !Array.isArray(plan.scenes) ||
        plan.scenes.length < 1 || plan.scenes.length > 8 ||
        !plan.scenes.every((scene) => scene && typeof scene.visual === 'string' && typeof scene.narration === 'string')) {
      return res.status(502).json({ error: 'Gemini returned a video plan in an unexpected format. Please try again.' });
    }
    return res.status(200).json({ ...plan, status: 'ready' });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Generation failed.' });
  }
};
