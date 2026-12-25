const SHOT_VARIATIONS = [
  'establishing wide shot',
  'medium two-shot',
  'tight facial close-up',
  'over-the-shoulder shot',
  'hands and prop detail shot',
  'side-profile medium shot',
  'reaction close-up',
  'low-angle intimate shot',
  'environmental cutaway',
  'gentle tracking-style composition'
];

function countScriptWords(script) {
  return String(script || '').trim().split(/\s+/).filter(Boolean).length;
}

function scriptSceneCount(script) {
  const words = countScriptWords(script);
  return words ? Math.max(1, Math.min(40, Math.ceil(words / 12))) : 1;
}

function splitNarration(script, sceneCount) {
  const words = String(script || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const count = Math.max(1, Math.min(words.length, Number(sceneCount) || 1));
  const chunks = [];
  let offset = 0;
  for (let index = 0; index < count; index += 1) {
    const remainingWords = words.length - offset;
    const remainingChunks = count - index;
    const size = Math.ceil(remainingWords / remainingChunks);
    chunks.push(words.slice(offset, offset + size).join(' '));
    offset += size;
  }
  return chunks;
}

function expandScriptScenes(script, sourceScenes, targetCount = scriptSceneCount(script)) {
  const chunks = splitNarration(script, targetCount);
  const templates = Array.isArray(sourceScenes) ? sourceScenes : [];
  return chunks.map((narration, index) => {
    const templateIndex = templates.length
      ? Math.min(templates.length - 1, Math.floor(index * templates.length / chunks.length))
      : -1;
    const template = templateIndex >= 0 ? templates[templateIndex] : {};
    const shotType = SHOT_VARIATIONS[index % SHOT_VARIATIONS.length];
    const beat = narration.slice(0, 260);
    const basePrompt = typeof template.visualPrompt === 'string' ? template.visualPrompt.trim() : '';
    const visual = typeof template.visual === 'string' && template.visual.trim()
      ? template.visual.trim()
      : 'Cinematic visual matched to this narration beat';
    const prompt = [
      basePrompt.slice(0, 850),
      'Show ONLY this exact story beat: ' + beat + '.',
      'Use a distinct ' + shotType + ' composition for this scene.',
      'Preserve the project visual bible, exact recurring character identities, clothing, props and locations.'
    ].filter(Boolean).join(' ');
    const words = countScriptWords(narration);
    return {
      ...template,
      time: 'Scene ' + (index + 1),
      visual: visual + ' Specific moment: ' + beat.slice(0, 180),
      visualPrompt: prompt.slice(0, 1800),
      shotType,
      narration,
      durationSeconds: Math.max(2, Number((words / 2.3).toFixed(2)))
    };
  });
}

function hasCompleteSceneContent(scenes) {
  return Array.isArray(scenes) && scenes.length >= 1 && scenes.length <= 40 &&
    scenes.every((scene) => scene &&
      typeof scene.visual === 'string' && scene.visual.trim().length > 0 &&
      typeof scene.narration === 'string' && scene.narration.trim().length > 0);
}

function expandTopicScenes(sourceScenes, minimumCount = 1) {
  const templates = Array.isArray(sourceScenes) ? sourceScenes : [];
  const narration = templates.map((scene) => String(scene?.narration || '').trim()).filter(Boolean).join(' ');
  if (!narration) return templates;
  const targetCount = Math.max(1, Math.min(40, Number(minimumCount) || 1), scriptSceneCount(narration));
  return expandScriptScenes(narration, templates, targetCount);
}

module.exports = { countScriptWords, scriptSceneCount, splitNarration, expandScriptScenes, expandTopicScenes, hasCompleteSceneContent };
