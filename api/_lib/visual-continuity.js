function cleanText(value, maxLength = 240) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, maxLength) : '';
}

function cleanList(value, maxItems = 8, maxLength = 220) {
  return Array.isArray(value)
    ? value.map((item) => cleanText(item, maxLength)).filter(Boolean).slice(0, maxItems)
    : [];
}

function normalizeVisualBible(value, brief = '', direction = 'cinematic') {
  const source = value && typeof value === 'object' ? value : {};
  const suppliedBrief = cleanText(brief, 1000);
  return {
    style: cleanText(source.style, 240) || direction,
    palette: cleanText(source.palette, 180) || 'A restrained, consistent cinematic colour palette',
    characters: cleanList(source.characters),
    locations: cleanList(source.locations),
    continuityRules: cleanList(source.continuityRules, 10, 220).length
      ? cleanList(source.continuityRules, 10, 220)
      : [
          'Keep each recurring character recognisably identical in face, age, hair, clothing and proportions.',
          'Keep recurring locations, architecture, weather and time-of-day continuity consistent.',
          'Do not introduce a new prominent character or major prop unless the scene requires it.',
          'Maintain the same visual style, palette and realistic detail level in every scene.'
        ],
    creatorBrief: suppliedBrief
  };
}

function normalizeSceneVisuals(scenes, visualBible) {
  return scenes.map((scene, index) => {
    const visual = cleanText(scene.visual, 500) || 'A clear visual that directly supports the narration';
    const narration = cleanText(scene.narration, 4000);
    return {
      ...scene,
      visual,
      narration: typeof scene.narration === 'string' ? scene.narration : '',
      visualPrompt: cleanText(scene.visualPrompt, 1800) ||
        'Scene ' + (index + 1) + ': ' + visual + '. Show the exact moment described by this narration: ' + narration.slice(0, 500) +
        '. Follow the project visual bible; preserve recurring character and location identity. Photorealistic, coherent composition, no text, logos or watermark.',
      shotType: cleanText(scene.shotType, 100) || 'cinematic medium-wide shot',
      camera: cleanText(scene.camera, 160) || 'stable cinematic camera, natural perspective',
      lighting: cleanText(scene.lighting, 160) || 'motivated natural cinematic lighting',
      continuityNotes: cleanText(scene.continuityNotes, 300) || 'Match recurring subjects and locations to the project visual bible.'
    };
  });
}

module.exports = { normalizeVisualBible, normalizeSceneVisuals };
