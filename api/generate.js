function topicSceneCount(topic) {
  return Math.max(5, Math.min(10, 4 + Math.ceil(topic.length / 90)));
}

function depthSceneCount(topic, detailLevel) {
  const minimum = { quick: 5, standard: 6, deep: 8, full: 10 }[detailLevel] || 6;
  return Math.max(minimum, topicSceneCount(topic));
}

function depthDuration(detailLevel) {
  return { quick: '45–60 seconds', standard: '1–2 minutes', deep: '3–5 minutes', full: 'As long as needed for the topic' }[detailLevel] || '1–2 minutes';
}

function demoPlan(topic, format, voice, mediaSource, detailLevel) {
  const blueprints = [
    ['Opening context and hook', `Most people miss the real story behind ${topic.toLowerCase()}.`],
    ['Core definition and background', `First, understand what ${topic.toLowerCase()} really means and why it matters.`],
    ['Key detail one', 'The first important detail gives us the foundation for the bigger picture.'],
    ['Key detail two', 'A second detail adds context and shows what most explanations leave out.'],
    ['Real-world example', 'Here is a practical example that makes the idea easy to understand.'],
    ['Common mistake or misconception', 'The most common mistake is missing how these details connect.'],
    ['Useful takeaway', 'Use this insight to make a better decision or understand the subject more clearly.'],
    ['Summary and conclusion', 'Now you have the complete picture and the key points to remember.'],
    ['Final audience takeaway', 'Keep this framework in mind the next time you encounter this topic.'],
    ['Closing', 'Follow for more clear, useful stories.']
  ];
  const scenes = blueprints.slice(0, depthSceneCount(topic, detailLevel)).map(([visual, narration], index) => ({ time: `Scene ${index + 1}`, visual, narration }));
  return {
    title: topic,
    hook: `What if the way you think about ${topic.toLowerCase()} is completely wrong?`,
    duration: depthDuration(detailLevel),
    voice,
    format,
    mediaSource,
    scenes,
    captions: scenes.map((scene) => scene.narration),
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
  const { topic, script, inputMode, detailLevel, format, voice, mediaSource } = req.body || {};
  const source = inputMode === 'script' ? script : topic;
  if (!source || source.trim().length < 3) return res.status(400).json({ error: inputMode === 'script' ? 'Paste a script first.' : 'Enter a video topic first.' });
  if (source.trim().length > (inputMode === 'script' ? 24000 : 800)) return res.status(413).json({ error: inputMode === 'script' ? 'That script is too long for one request. Split it into smaller projects.' : 'That topic is too long. Keep it under 800 characters.' });
  if (!process.env.GEMINI_API_KEY) return res.status(200).json(inputMode === 'script' ? scriptDemoPlan(source, format, voice, mediaSource) : demoPlan(topic, format, voice, mediaSource, detailLevel));

  try {
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const targetScenes = inputMode === 'script' ? Math.max(1, Math.ceil(source.length / 260), depthSceneCount(source, detailLevel)) : depthSceneCount(source, detailLevel);
    const prompt = inputMode === 'script'
      ? `Turn the following creator-supplied script into a video plan with exactly ${targetScenes} scenes. Preserve every part of the script: do not summarize, omit, reorder, or invent narration. Split the original wording across scenes as needed; the combined scene narration must contain the complete script. Use a variable scene count based on script length, not a fixed four-scene template. Create visuals and captions that match each section. SCRIPT:\n---\n${source}\n---\nReturn valid JSON only with this exact shape: {"title":"string","hook":"string","duration":"string","voice":"string","format":"string","mediaSource":"string","scenes":[{"time":"string","visual":"string","narration":"string"}],"captions":["string"]}.`
      : `Create a comprehensive video plan for this topic: ${source}. The requested detail level is ${detailLevel || 'standard'} and the target duration is ${depthDuration(detailLevel)}. Use exactly ${targetScenes} scenes; do not force the topic into four scenes. Cover the context, important details, examples, misconceptions, practical takeaway, and conclusion as appropriate. Do not omit useful details or invent unsupported claims. Return valid JSON only with this exact shape: {"title":"string","hook":"string","duration":"string","voice":"string","format":"string","mediaSource":"string","scenes":[{"time":"string","visual":"string","narration":"string"}],"captions":["string"]}.`;
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.7 } })
    });
    const data = await response.json();
    if (!response.ok) return res.status(502).json({ error: data.error?.message || 'Gemini generation failed.' });
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return res.status(502).json({ error: 'Gemini returned an empty response.' });
    let plan;
    try { plan = JSON.parse(text); } catch { return res.status(502).json({ error: 'Gemini returned an invalid video plan. Please try again.' }); }
    if (!Array.isArray(plan.scenes) || !plan.scenes.length) return res.status(502).json({ error: 'Gemini returned a plan without scenes. Please try again.' });
    if (inputMode === 'script') plan.sourceScript = source;
    return res.status(200).json(plan);
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Generation failed.' });
  }
};
