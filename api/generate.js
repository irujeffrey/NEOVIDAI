const { normalizeVisualBible, normalizeSceneVisuals } = require('./_lib/visual-continuity');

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

function topicDemoPlan(topic, format, voice, mediaSource, detailLevel, creativeDirection, visualContinuity) {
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
  const scenes = blueprints.slice(0, depthSceneCount(topic, detailLevel)).map(([visual, narration], index) => ({
    time: `Scene ${index + 1}`, visual, narration, durationSeconds: 5
  }));
  const visualBible = normalizeVisualBible(null, visualContinuity, creativeDirection);
  return {
    title: topic,
    hook: `What if the way you think about ${topic.toLowerCase()} is completely wrong?`,
    duration: depthDuration(detailLevel),
    voice, format, mediaSource, creativeDirection, visualContinuity, visualBible, scenes: normalizeSceneVisuals(scenes, visualBible),
    captions: scenes.map((scene) => scene.narration),
    status: 'demo',
    sourceMode: 'topic',
    sourceText: topic
  };
}

function scriptDemoPlan(script, format, voice, mediaSource, detailLevel, creativeDirection, visualContinuity) {
  const sceneCount = Math.max(1, Math.min(40, Math.max(Math.ceil(script.length / 260), depthSceneCount(script, detailLevel))));
  const targetChunkLength = Math.ceil(script.length / sceneCount);
  const words = script.trim().split(/\s+/);
  const chunks = [];
  let currentChunk = '';
  for (const word of words) {
    const nextChunk = currentChunk ? currentChunk + ' ' + word : word;
    if (currentChunk && nextChunk.length > targetChunkLength && chunks.length < sceneCount - 1) {
      chunks.push(currentChunk);
      currentChunk = word;
    } else {
      currentChunk = nextChunk;
    }
  }
  if (currentChunk) chunks.push(currentChunk);
  const scenes = chunks.map((narration, index) => ({
    time: `Scene ${index + 1}`,
    visual: 'Supporting visual matched to this section of the script',
    narration,
    durationSeconds: 5
  }));
  const visualBible = normalizeVisualBible(null, visualContinuity, creativeDirection);
  return {
    title: 'Script-based video',
    hook: scenes[0]?.narration || 'Your script is ready to become a video.',
    duration: 'Based on script length',
    voice, format, mediaSource, creativeDirection, visualContinuity, visualBible, scenes: normalizeSceneVisuals(scenes, visualBible),
    captions: scenes.map((scene) => scene.narration),
    status: 'demo',
    sourceMode: 'script',
    sourceScript: script,
    sourceText: script
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  const { topic, script, inputMode, detailLevel = 'standard', format, voice, mediaSource, creativeDirection = 'cinematic', visualContinuity = '' } = req.body || {};
  const mode = inputMode === 'script' ? 'script' : 'topic';
  const source = mode === 'script' ? script : topic;
  if (typeof source !== 'string' || source.trim().length < 3) {
    return res.status(400).json({ error: mode === 'script' ? 'Paste a script first.' : 'Enter a video topic first.' });
  }
  const trimmed = source.trim();
  const maxLength = mode === 'script' ? 24000 : 800;
  if (trimmed.length > maxLength) {
    return res.status(413).json({ error: mode === 'script' ? 'That script is too long for one request. Split it into smaller projects.' : 'That topic is too long. Keep it under 800 characters.' });
  }
  if (typeof format !== 'string' || typeof voice !== 'string' || typeof mediaSource !== 'string') {
    return res.status(400).json({ error: 'Choose a video format, voice, and media source.' });
  }
  if (!['quick', 'standard', 'deep', 'full'].includes(detailLevel)) {
    return res.status(400).json({ error: 'Choose a valid detail level.' });
  }
  if (!['cinematic', 'documentary', 'energetic', 'clean'].includes(creativeDirection)) {
    return res.status(400).json({ error: 'Choose a valid creative direction.' });
  }
  if (typeof visualContinuity !== 'string' || visualContinuity.length > 1000) {
    return res.status(413).json({ error: 'Keep the visual continuity brief under 1000 characters.' });
  }
  if (!process.env.GEMINI_API_KEY) {
    return res.status(200).json(mode === 'script'
      ? scriptDemoPlan(trimmed, format, voice, mediaSource, detailLevel, creativeDirection, visualContinuity.trim())
      : topicDemoPlan(trimmed, format, voice, mediaSource, detailLevel, creativeDirection, visualContinuity.trim()));
  }

  const { getUser } = require('./_lib/supabase');
  let session;
  try { session = await getUser(req, res); }
  catch (error) { return res.status(503).json({ error: error.message }); }
  if (!session) return res.status(401).json({ error: 'Sign in before using live AI generation.' });

  try {
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const targetScenes = mode === 'script'
      ? Math.max(1, Math.min(40, Math.ceil(trimmed.length / 260)))
      : depthSceneCount(trimmed, detailLevel);
    const duration = depthDuration(detailLevel);
    const prompt = mode === 'script'
      ? `Turn the following creator-supplied script into a video plan with exactly ${targetScenes} scenes. Preserve every part of the script: do not summarize, omit, reorder, or invent narration. Split the original wording across scenes as needed; the combined scene narration must contain the complete script. Use a ${creativeDirection} creative direction consistently in the visual directions, pacing and transitions. Visual continuity brief: ${visualContinuity.trim() || 'Keep recurring characters, locations and visual style consistent across scenes.'}. First create a compact visualBible describing recurring characters with fixed face, age, hair, clothing and proportions; recurring locations; colour palette; lighting; and explicit continuityRules. Then create a distinct visualPrompt for every scene that depicts its narration precisely and repeats relevant locked character/location descriptors verbatim. Include shotType, camera, lighting and continuityNotes for each scene. Captions must follow the spoken words. SCRIPT:\n---\n${trimmed}\n---\nReturn valid JSON only with this exact shape: {"title":"string","hook":"string","duration":"string","voice":"string","format":"string","mediaSource":"string","creativeDirection":"string","visualContinuity":"string","visualBible":{"style":"string","palette":"string","characters":["string"],"locations":["string"],"continuityRules":["string"]},"scenes":[{"time":"string","visual":"string","visualPrompt":"string","shotType":"string","camera":"string","lighting":"string","continuityNotes":"string","narration":"string","durationSeconds":5}],"captions":["string"]}.`
      : `Create a comprehensive video plan for this topic: ${trimmed}. Detail level: ${detailLevel}. Target duration: ${duration}. Use exactly ${targetScenes} scenes; do not force the topic into four scenes. Use a ${creativeDirection} creative direction consistently in the visual directions, pacing and transitions. Visual continuity brief: ${visualContinuity.trim() || 'Keep recurring characters, locations and visual style consistent across scenes.'}. First define a visualBible with fixed recurring character appearance, locations, colour palette, lighting and continuityRules. For each scene, write a distinct visualPrompt that accurately depicts its narration and repeats the relevant locked character/location descriptors verbatim. Include shotType, camera, lighting and continuityNotes. Cover context, important details, examples, misconceptions, practical takeaways and conclusion as appropriate. Do not invent unsupported claims. Return valid JSON only with this exact shape: {"title":"string","hook":"string","duration":"string","voice":"string","format":"string","mediaSource":"string","creativeDirection":"string","visualContinuity":"string","visualBible":{"style":"string","palette":"string","characters":["string"],"locations":["string"],"continuityRules":["string"]},"scenes":[{"time":"string","visual":"string","visualPrompt":"string","shotType":"string","camera":"string","lighting":"string","continuityNotes":"string","narration":"string","durationSeconds":5}],"captions":["string"]}.`;
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.7 } })
    });
    const data = await response.json();
    if (!response.ok) return res.status(502).json({ error: data.error?.message || 'Gemini generation failed.' });
    const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!responseText) return res.status(502).json({ error: 'Gemini returned an empty response.' });
    const plan = JSON.parse(responseText);
    if (!plan || typeof plan !== 'object' || typeof plan.title !== 'string' ||
        typeof plan.hook !== 'string' || !Array.isArray(plan.scenes) ||
        plan.scenes.length < 1 || plan.scenes.length > 40 ||
        !plan.scenes.every((scene) => scene && typeof scene.visual === 'string' && typeof scene.narration === 'string')) {
      return res.status(502).json({ error: 'Gemini returned a video plan in an unexpected format. Please try again.' });
    }
    const visualBible = normalizeVisualBible(plan.visualBible, visualContinuity, creativeDirection);
    const scenes = normalizeSceneVisuals(plan.scenes, visualBible);
    return res.status(200).json({
      ...plan,
      visualBible,
      scenes,
      status: 'ready',
      creativeDirection,
      visualContinuity: visualContinuity.trim(),
      sourceMode: mode,
      sourceText: trimmed,
      ...(mode === 'script' ? { sourceScript: trimmed } : {})
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Generation failed.' });
  }
};
