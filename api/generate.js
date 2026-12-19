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

function scriptDemoPlan(script, format, voice, mediaSource) {
  const sentences = script.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [script];
  const sceneCount = Math.max(1, Math.ceil(script.length / 260));
  const sentencesPerScene = Math.max(1, Math.ceil(sentences.length / sceneCount));
  const scenes = [];
  for (let index = 0; index < sentences.length; index += sentencesPerScene) {
    const narration = sentences.slice(index, index + sentencesPerScene).join(' ').trim();
    scenes.push({ time: `Scene ${scenes.length + 1}`, visual: 'Supporting visual matched to the script', narration });
  }
  return { title: 'Script-based video', hook: scenes[0]?.narration || 'Your script is ready to become a video.', duration: 'Based on script length', voice, format, mediaSource, scenes, captions: scenes.map((scene) => scene.narration), status: 'demo', sourceScript: script };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  const { topic, script, inputMode, format, voice, mediaSource } = req.body || {};
  const source = inputMode === 'script' ? script : topic;
  if (!source || source.trim().length < 3) return res.status(400).json({ error: inputMode === 'script' ? 'Paste a script first.' : 'Enter a video topic first.' });
  if (!process.env.GEMINI_API_KEY) return res.status(200).json(inputMode === 'script' ? scriptDemoPlan(source, format, voice, mediaSource) : demoPlan(topic, format, voice, mediaSource));

  try {
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const targetScenes = Math.max(1, Math.ceil(source.length / 260));
    const prompt = inputMode === 'script'
      ? `Turn the following creator-supplied script into a video plan with exactly ${targetScenes} scenes. Preserve every part of the script: do not summarize, omit, reorder, or invent narration. Split the original wording across scenes as needed; the combined scene narration must contain the complete script. Use a variable scene count based on script length, not a fixed four-scene template. Create visuals and captions that match each section. SCRIPT:\n---\n${source}\n---\nReturn valid JSON only with this exact shape: {"title":"string","hook":"string","duration":"string","voice":"string","format":"string","mediaSource":"string","scenes":[{"time":"string","visual":"string","narration":"string"}],"captions":["string"]}.`
      : `Create a concise short-form video plan for this topic: ${source}. Return valid JSON only with this exact shape: {"title":"string","hook":"string","duration":"string","voice":"string","format":"string","mediaSource":"string","scenes":[{"time":"string","visual":"string","narration":"string"}],"captions":["string"]}. Use 4 scenes, clear spoken narration, and captions suitable for a 45–60 second video.`;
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
    if (inputMode === 'script') plan.sourceScript = source;
    return res.status(200).json(plan);
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Generation failed.' });
  }
};
