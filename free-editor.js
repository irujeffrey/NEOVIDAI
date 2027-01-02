(() => {
function buildCompactSceneImagePrompt(plan, scene) {
  const text = (value, limit) => String(value || '').replace(/\\s+/g, ' ').trim().slice(0, limit);
  const list = (value, limit) => Array.isArray(value) ? value.map(item => text(item, 130)).filter(Boolean).slice(0, limit).join('; ') : '';
  const bible = plan.visualBible && typeof plan.visualBible === 'object' ? plan.visualBible : {};
  const sections = [
    'Photorealistic cinematic scene image. No text, captions, logos or watermark.',
    'Story: ' + text(plan.title, 100),
    'Style: ' + text(bible.style || plan.creativeDirection || 'cinematic', 100),
    'Palette: ' + text(bible.palette, 90),
    'Recurring characters: ' + list(bible.characters, 3),
    'Locations: ' + list(bible.locations, 2),
    'Continuity: ' + list(bible.continuityRules, 3),
    'Scene: ' + text(scene.visualPrompt || scene.visual, 430),
    'Shot: ' + text(scene.shotType || 'cinematic medium-wide shot', 70),
    'Camera: ' + text(scene.camera || 'stable cinematic camera', 70),
    'Lighting: ' + text(scene.lighting || 'natural cinematic lighting', 70),
    'Scene continuity: ' + text(scene.continuityNotes, 120),
    'Narration: ' + text(scene.narration, 180),
    'Match the same recurring faces, clothing, locations and props across scenes. Compose with clear subject focus and caption-safe space.'
  ];
  let prompt = sections.filter(section => !section.endsWith(': ')).join('. ');
  if (prompt.length > 1850) prompt = prompt.slice(0, 1850);
  return prompt;
}

  const panel = document.querySelector('#planPanel');
  if (!panel) return;
  const style = document.createElement('style');
  style.textContent = `
    .free-edit-studio{margin-top:22px;padding:20px;border:1px solid var(--line);border-radius:12px;background:#111116}
    .free-edit-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .free-edit-head h3{margin:0;font-size:16px}.free-edit-actions{display:flex;gap:8px;flex-wrap:wrap}
    .free-edit-actions button,.scene-edit-actions button{border:1px solid var(--line);border-radius:7px;padding:8px 10px;background:#24242b;color:var(--text);cursor:pointer;font-size:11px}
    .free-edit-actions button:hover,.scene-edit-actions button:hover{border-color:var(--orange)}
    .free-edit-note{color:var(--muted);font-size:10px;line-height:1.5}
    .free-project-name-row{margin-top:15px}
    .free-project-name-row label{display:grid;gap:6px;color:var(--muted);font-size:10px}
    .free-project-name-row input{width:100%;padding:10px;border:1px solid #383740;border-radius:7px;background:#101014;color:var(--text);font:inherit;font-size:12px}
    .free-project-name-row input:focus{border-color:var(--orange);outline:0}
    .free-scene-editor{display:grid;gap:10px;margin-top:15px}
    .free-scene{padding:13px;border:1px solid var(--line);border-radius:9px;background:#19191f}
    .free-scene-top{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:9px}
    .free-scene-top strong{font-size:11px;color:var(--orange-soft)}
    .free-scene label{display:grid;gap:5px;margin-top:8px;color:var(--muted);font-size:10px}
    .free-scene input,.free-scene textarea,.free-edit-studio select{width:100%;padding:9px;border:1px solid #383740;border-radius:7px;background:#101014;color:var(--text);font:inherit;font-size:11px}
    .free-scene textarea{min-height:58px;resize:vertical}
    .free-scene-media-preview{display:block;width:min(100%,260px);max-height:180px;object-fit:cover;margin-top:10px;border:1px solid var(--line);border-radius:7px;background:#101014}
    .audio-caption-editor{margin-top:14px;padding:14px;border:1px solid var(--line);border-radius:9px;background:#19191f}.audio-caption-editor h4{margin:0 0 6px;font-size:12px}.audio-caption-row{display:grid;grid-template-columns:90px 90px minmax(0,1fr);gap:7px;margin-top:8px}.audio-caption-row input{width:100%;padding:7px;border:1px solid #383740;border-radius:6px;background:#101014;color:var(--text);font:inherit;font-size:10px}.audio-caption-note{color:var(--muted);font-size:10px;line-height:1.5}
    .free-template-panel,.free-timeline{margin-top:18px;padding-top:15px;border-top:1px solid var(--line)}
    .free-bible-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:9px;margin-top:10px}.free-bible-grid label{display:grid;gap:5px;color:var(--muted);font-size:10px}.free-bible-grid input,.free-bible-grid textarea{width:100%;padding:9px;border:1px solid #383740;border-radius:7px;background:#101014;color:var(--text);font:inherit;font-size:11px}.free-bible-grid textarea{resize:vertical;min-height:58px}
    .free-template-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;margin-top:10px}
    .free-template{padding:12px;border:1px solid var(--line);border-radius:8px;background:#1b1b22;color:var(--text);text-align:left;cursor:pointer}
    .free-template strong{display:block;font-size:11px;margin-bottom:5px}.free-template span{display:block;color:var(--muted);font-size:10px;line-height:1.4}
    .free-timeline-track{display:flex;gap:5px;align-items:stretch;overflow-x:auto;padding:10px 0}
    .free-timeline-clip{min-width:105px;flex:1;border:1px solid var(--orange);border-radius:7px;padding:8px;background:#29201e;cursor:pointer}
    .free-timeline-clip strong{display:block;font-size:10px}.free-timeline-clip span{display:block;margin-top:5px;color:var(--muted);font-size:9px}
    .free-timeline-meta{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;color:var(--muted);font-size:10px}
    .free-duration{display:flex;align-items:center;gap:8px}.free-duration input{max-width:90px}
    .free-transition-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(90px,.45fr);gap:8px;margin-top:9px}.free-transition-row label{margin:0}.free-transition-row select,.free-transition-row input{width:100%}
    .scene-edit-actions{display:flex;gap:5px}.scene-edit-actions button{padding:6px 8px}
    .free-voice-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:15px}
    .free-voice-row select{max-width:280px}.free-voice-row button{border:0;border-radius:7px;padding:9px 12px;background:var(--orange);color:#17100e;font-weight:700;cursor:pointer}
    .free-music-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px 14px;align-items:center;margin-top:18px;padding:14px;border:1px solid var(--line);border-radius:9px;background:#19191f}
    .free-music-row label{display:grid;gap:6px;color:var(--muted);font-size:10px}
    .free-music-row input[type=range]{width:100%;accent-color:var(--orange)}
    .free-music-row output{color:var(--text);font-size:11px;font-variant-numeric:tabular-nums}
    .free-music-row button{border:1px solid var(--line);border-radius:7px;padding:9px 12px;background:#24242b;color:var(--text);cursor:pointer;font-size:11px}
    .free-music-row button:hover{border-color:var(--orange)}
    .free-caption-row{display:flex;align-items:center;gap:10px;margin-top:16px;padding:12px 14px;border:1px solid var(--line);border-radius:9px;background:#19191f;color:var(--text);font-size:11px}
    .free-caption-row input{width:16px;height:16px;margin:0;accent-color:var(--orange)}
    .free-quality-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:15px;padding:12px 14px;border:1px solid var(--line);border-radius:9px;background:#19191f}
    .free-quality-row label{display:flex;align-items:center;gap:10px;margin:0;color:var(--muted);font-size:10px}
    .free-quality-row select{min-width:130px;padding:8px;border:1px solid #383740;border-radius:7px;background:#101014;color:var(--text);font:inherit;font-size:11px}
    .free-narration-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px 14px;align-items:end;margin-top:14px;padding:14px;border:1px solid var(--line);border-radius:9px;background:#19191f}
    .free-narration-row label{display:grid;gap:7px;color:var(--muted);font-size:10px}
    .free-narration-row input[type=file]{max-width:100%;color:var(--text);font-size:10px}
    .free-narration-row input[type=range]{width:100%;accent-color:var(--orange)}
    .free-narration-row output{color:var(--text);font-size:11px}
    .free-narration-row button{border:1px solid var(--line);border-radius:7px;padding:9px 12px;background:#24242b;color:var(--text);cursor:pointer;font-size:11px}
    .free-recording-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px}
    .free-recording-row button{border:1px solid var(--line);border-radius:7px;padding:9px 12px;background:#24242b;color:var(--text);cursor:pointer;font-size:11px}
    .free-recording-row button:first-child{background:var(--orange);color:#17100e;border-color:var(--orange);font-weight:700}
    .free-recording-row audio{width:min(100%,360px);height:34px}
    .free-edit-studio button:disabled{opacity:.45;cursor:not-allowed}
    .free-scene-details{margin-top:8px;border-top:1px solid var(--line)}
    .free-scene-details>summary{display:flex;align-items:center;gap:10px;min-height:38px;padding:8px 0;color:var(--orange-soft);font-size:11px;font-weight:700;cursor:pointer;list-style:none}
    .free-scene-details>summary::-webkit-details-marker{display:none}
    .free-scene-details>summary::after{content:'+';margin-left:auto;font-size:16px}
    .free-scene-details[open]>summary::after{content:'−'}
    .free-scene-fields{display:grid;gap:2px}
    @media(max-width:680px){
      .free-edit-studio{padding:14px 12px}
      .free-scene-details>summary{min-height:44px;font-size:14px}
      .free-scene-top strong{font-size:13px}
      .free-scene input,.free-scene textarea,.free-scene select,.free-bible-grid input,.free-bible-grid textarea,.free-project-name-row input,.audio-caption-row input,.free-edit-studio select{min-height:44px;font-size:16px;line-height:1.4}
      .free-scene textarea,.free-bible-grid textarea{min-height:96px}
      .free-edit-studio input[type=file]{font-size:14px}
      .free-edit-actions button,.scene-edit-actions button,.free-voice-row button,.free-music-row button,.free-recording-row button,.free-timeline-clip{min-height:44px}
      .free-edit-actions{width:100%}
      .free-edit-actions button{flex:1 1 auto;min-height:40px}
      .free-scene-top{align-items:flex-start;flex-wrap:wrap}
      .scene-edit-actions{flex-wrap:wrap}
      .scene-edit-actions button{min-height:40px}
      .audio-caption-row{grid-template-columns:1fr 1fr}
      .audio-caption-row input:last-child{grid-column:1/-1}
      .free-transition-row{grid-template-columns:minmax(0,1fr)}
      .free-duration{flex-wrap:wrap}
      .free-music-row,.free-narration-row{grid-template-columns:minmax(0,1fr);align-items:stretch}
      .free-music-row button,.free-narration-row button{width:100%;min-height:42px}
      .free-voice-row{align-items:stretch}
      .free-voice-row label,.free-voice-row select{width:100%;max-width:none}
      .free-voice-row button{flex:1 1 42%;min-height:42px}
      .free-quality-row{align-items:stretch;gap:10px}
      .free-quality-row label{flex:1 1 100%;justify-content:space-between}
      .free-quality-row select{max-width:55%;min-width:0}
      .free-recording-row button{min-height:42px}
      .free-recording-row audio{width:100%}
    }
    @media(max-width:380px){
      .free-edit-head{align-items:flex-start}
      .free-edit-actions button{flex-basis:100%}
      .free-scene{padding:10px}
      .free-bible-grid{grid-template-columns:minmax(0,1fr)}
      .free-template-grid{grid-template-columns:minmax(0,1fr)}
      .audio-caption-row{grid-template-columns:minmax(0,1fr)}
      .audio-caption-row input:last-child{grid-column:auto}
    }
  `;
  document.head.append(style);
  const editor = document.createElement('section');
  editor.className = 'free-edit-studio';
  editor.innerHTML = '<div class="free-edit-head"><h3>Free scene editor</h3><div class="free-edit-actions"><button type="button" id="freeAddScene">+ Add scene</button><button type="button" id="freeExportScript">Download script</button><button type="button" id="freeExportSrt">Download subtitles (.srt)</button></div></div><p class="free-edit-note">Edit scene text, change order, or remove scenes. Changes are used by the next render. Download your edited script or estimated-timing subtitles at any time.</p><div class="free-project-name-row"><label for="freeProjectName">Project name<input id="freeProjectName" type="text" maxlength="180" placeholder="Name this project"></label></div><section class="free-template-panel"><strong>Free creator templates</strong><p class="free-edit-note">Apply a starter structure, then customize every scene.</p><div class="free-template-grid" id="freeTemplateGrid"></div></section><section class="free-timeline"><div class="free-edit-head"><strong>Scene timeline</strong><span class="free-timeline-meta" id="freeTimelineTotal">No scenes yet</span></div><div class="free-timeline-track" id="freeTimelineTrack"></div><p class="free-edit-note">Set duration in seconds and choose video in/out points for each assigned clip. Select a timeline clip to jump to its scene editor.</p></section><div class="free-scene-editor" id="freeSceneEditor"></div><div class="free-voice-row"><label for="freeLocalMedia">Add your own visuals (this device only)</label><input id="freeLocalMedia" type="file" accept="image/*,video/*" multiple><button type="button" id="freeClearMedia">Clear uploaded visuals</button></div><p class="free-edit-note">Local uploads are used only in this browser session and are not uploaded to a paid cloud service. Add them again after reopening a project.</p><label class="free-caption-row" for="freeCaptionToggle"><input id="freeCaptionToggle" type="checkbox" checked> Burn narration captions into the exported video</label><p class="free-edit-note">Captions follow estimated reading-speed timings based on the narration in each scene and duration. Downloaded SRT subtitles use the same timing.</p><div class="free-quality-row"><label for="freeRenderQuality">Export resolution<select id="freeRenderQuality"><option value="standard">Standard · 720p</option><option value="high">High · 1080p</option></select></label><label for="freeCaptionStyle">Caption style<select id="freeCaptionStyle"><option value="clean">Clean</option><option value="bold">Bold</option><option value="minimal">Minimal</option></select></label><label for="freeMotionStyle">Scene motion<select id="freeMotionStyle"><option value="zoom">Cinematic zoom</option><option value="pan-left">Pan left</option><option value="pan-right">Pan right</option><option value="static">Static</option></select></label><span class="free-edit-note">1080p uses more memory and may render more slowly, especially on phones.</span></div><div class="free-music-row"><label for="freeMusicVolume">Generated ambient tone volume <output id="freeMusicVolumeValue">100%</output><input id="freeMusicVolume" type="range" min="0" max="100" step="1" value="100"></label><button type="button" id="freeMusicMute" aria-pressed="false">Mute ambient tones</button></div><p class="free-edit-note">This is a simple ambient tone synthesized in your browser at no cost. It is separate from any music track you upload.</p><div class="free-narration-row"><label for="freeBackgroundMusic">Upload background music (MP3, WAV or other audio file)<input id="freeBackgroundMusic" type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"></label><button type="button" id="freeClearBackgroundMusic">Remove track</button><label for="freeBackgroundMusicVolume">Background music volume <output id="freeBackgroundMusicVolumeValue">100%</output><input id="freeBackgroundMusicVolume" type="range" min="0" max="100" step="1" value="100"></label><button type="button" id="freeBackgroundMusicMute" aria-pressed="false">Mute track</button></div><p class="free-edit-note" id="freeBackgroundMusicStatus">No background music uploaded. Add a local audio file to mix it into the exported video.</p><div class="free-voice-row"><label for="freeVoiceSelect">Device voice</label><select id="freeVoiceSelect"><option value="">Default device voice</option></select><button type="button" id="freeSpeak">▶ Preview narration</button><button type="button" id="freeStopSpeak">■ Stop</button></div><p class="free-edit-note" id="freeVoiceNote">Narration preview uses your browser/device speech engine. Available voices vary by device; this preview is not embedded in the exported video.</p><div class="free-narration-row"><label for="freeNarrationAudio">Upload narration audio (MP3, WAV or other audio file)<input id="freeNarrationAudio" type="file" accept="audio/*"></label><button type="button" id="freeClearNarration">Remove audio</button><button type="button" id="freeGenerateNarration">✦ Generate AI narration</button><label for="freeVoiceoverVolume">Narration volume <output id="freeVoiceoverVolumeValue">100%</output><input id="freeVoiceoverVolume" type="range" min="0" max="100" step="1" value="100"></label></div><p class="free-edit-note" id="freeNarrationStatus">No narration audio uploaded. Upload a recorded track, or generate a voiceover with Gemini when your API key is verified as Free Tier. Audio files are stored locally in this browser.</p><div class="free-recording-row"><button type="button" id="freeStartNarrationRecord">● Record narration</button><button type="button" id="freeStopNarrationRecord" disabled>Stop recording</button><audio id="freeNarrationPreview" controls hidden></audio></div><p class="free-edit-note">Recording uses your device microphone. Allow microphone access when your browser asks. Your recording stays in this browser session.</p>';
  panel.append(editor);
  const sceneTemplatePanel = document.createElement('section');
  sceneTemplatePanel.className = 'free-template-panel';
  sceneTemplatePanel.innerHTML = '<strong>Reusable scene templates</strong><p class="free-edit-note">Save the selected scene and reuse its visual direction, narration, timing, motion and transition in another project.</p><div class="free-edit-actions"><select id="freeSceneTemplateSelect"><option value="">Choose a saved scene template</option></select><button type="button" id="freeSaveSceneTemplate">Save selected scene</button><button type="button" id="freeApplySceneTemplate">Apply to selected scene</button></div><p class="free-edit-note" id="freeSceneTemplateStatus"></p>';
  editor.querySelector('.free-template-panel').after(sceneTemplatePanel);
  const list = editor.querySelector('#freeSceneEditor');
  const voiceSelect = editor.querySelector('#freeVoiceSelect');
  const timelineTrack = editor.querySelector('#freeTimelineTrack');
  const timelineTotal = editor.querySelector('#freeTimelineTotal');
  const templateGrid = editor.querySelector('#freeTemplateGrid');
  const projectNameInput = editor.querySelector('#freeProjectName');
  const visualBiblePanel = document.createElement('section');
  visualBiblePanel.className = 'free-template-panel';
  visualBiblePanel.innerHTML = '<strong>Project visual bible · continuity lock</strong><p class="free-edit-note">Keep recurring people, places, props and visual style consistent. These details are reused whenever you generate or regenerate an AI scene image.</p><div class="free-bible-grid"><label>Visual style<input id="freeBibleStyle" type="text" maxlength="240" placeholder="Photorealistic cinematic documentary"></label><label>Colour palette<input id="freeBiblePalette" type="text" maxlength="180" placeholder="Warm earth tones, muted highlights"></label><label>Recurring characters · one per line<textarea id="freeBibleCharacters" rows="3" maxlength="1800" placeholder="Describe each recurring character fixed appearance and clothing"></textarea></label><label>Recurring locations · one per line<textarea id="freeBibleLocations" rows="3" maxlength="1800" placeholder="Describe recurring locations and their defining details"></textarea></label><label>Continuity rules · one per line<textarea id="freeBibleRules" rows="4" maxlength="2200" placeholder="Rules that must remain true in every scene"></textarea></label></div>';
  editor.querySelector('.free-timeline').before(visualBiblePanel);
  const continuityAuditPanel = document.createElement('section');
  continuityAuditPanel.className = 'free-template-panel';
  continuityAuditPanel.id = 'freeContinuityAudit';
  continuityAuditPanel.innerHTML = '<strong>Visual continuity review</strong><p class="free-edit-note">A quick structural check of your scenes. These are suggestions, not AI judgements; review the actual images and story context before rendering.</p><div id="freeContinuityAuditResults" aria-live="polite"></div>';
  visualBiblePanel.after(continuityAuditPanel);
  const bibleStyleInput = visualBiblePanel.querySelector('#freeBibleStyle');
  const biblePaletteInput = visualBiblePanel.querySelector('#freeBiblePalette');
  const bibleCharactersInput = visualBiblePanel.querySelector('#freeBibleCharacters');
  const bibleLocationsInput = visualBiblePanel.querySelector('#freeBibleLocations');
  const bibleRulesInput = visualBiblePanel.querySelector('#freeBibleRules');
  const musicVolumeInput = editor.querySelector('#freeMusicVolume');
  const musicVolumeValue = editor.querySelector('#freeMusicVolumeValue');
  const musicMuteButton = editor.querySelector('#freeMusicMute');
  const captionToggle = editor.querySelector('#freeCaptionToggle');
  const renderQualitySelect = editor.querySelector('#freeRenderQuality');
  const captionStyleSelect = editor.querySelector('#freeCaptionStyle');
  const motionStyleSelect = editor.querySelector('#freeMotionStyle');
  let selectedSceneIndex = 0;
  const sceneTemplateSelect = editor.querySelector('#freeSceneTemplateSelect');
  const sceneTemplateStatus = editor.querySelector('#freeSceneTemplateStatus');
  const readSceneTemplates = () => { try { const value = JSON.parse(localStorage.getItem('neovidai-scene-templates') || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } };
  const refreshSceneTemplates = () => { sceneTemplateSelect.replaceChildren(new Option('Choose a saved scene template', '')); readSceneTemplates().forEach((item, index) => sceneTemplateSelect.add(new Option(item.name || 'Scene ' + (index + 1), String(index)))); };
  refreshSceneTemplates();
  function saveVisualBible() {
    const active = getPlan();
    if (!active) return;
    const lines = (value, maxItems, maxLength) => value.split('\n').map(item => item.trim().slice(0, maxLength)).filter(Boolean).slice(0, maxItems);
    const visualBible = {
      ...(active.visualBible || {}),
      style: bibleStyleInput.value.trim().slice(0, 240),
      palette: biblePaletteInput.value.trim().slice(0, 180),
      characters: lines(bibleCharactersInput.value, 8, 220),
      locations: lines(bibleLocationsInput.value, 8, 220),
      continuityRules: lines(bibleRulesInput.value, 10, 220),
      creatorBrief: active.visualContinuity || ''
    };
    updatePlan({ ...active, visualBible });
  }
  [bibleStyleInput, biblePaletteInput, bibleCharactersInput, bibleLocationsInput, bibleRulesInput].forEach(input => input.addEventListener('change', saveVisualBible));
  editor.querySelector('#freeSaveSceneTemplate').addEventListener('click', () => { const active = getPlan(); const scene = active?.scenes?.[selectedSceneIndex]; if (!scene) { sceneTemplateStatus.textContent = 'Select a scene first.'; return; } const items = readSceneTemplates(); items.unshift({ name: (scene.visual || 'Scene ' + (selectedSceneIndex + 1)).slice(0, 100), scene: { ...scene }, createdAt: new Date().toISOString() }); localStorage.setItem('neovidai-scene-templates', JSON.stringify(items.slice(0, 30))); refreshSceneTemplates(); sceneTemplateStatus.textContent = 'Scene template saved in this browser.'; });
  editor.querySelector('#freeApplySceneTemplate').addEventListener('click', () => { const item = readSceneTemplates()[Number(sceneTemplateSelect.value)]; const active = getPlan(); if (!item || !active?.scenes?.[selectedSceneIndex]) return; const scenes = active.scenes.map((scene, index) => index === selectedSceneIndex ? { ...item.scene, mediaIndex: scene.mediaIndex } : scene); updatePlan({ ...active, scenes }); sceneTemplateStatus.textContent = 'Scene template applied.'; });
  [['zoom-in', 'Zoom in'], ['zoom-out', 'Zoom out'], ['pan-up', 'Pan up'], ['pan-down', 'Pan down']].forEach(([value, label]) => motionStyleSelect.add(new Option(label, value)));
  motionStyleSelect.add(new Option('Random mix', 'random'));
  const captionControls = document.createElement('div');
  captionControls.className = 'free-quality-row';
  captionControls.innerHTML = '<label>Caption size<select id="freeCaptionSize"><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select></label><label>Caption position<select id="freeCaptionPosition"><option value="top">Top</option><option value="center">Center</option><option value="bottom">Bottom</option></select></label><label>Caption text colour<input id="freeCaptionColor" type="color" value="#ffffff"></label>';
  editor.querySelector('.free-quality-row').after(captionControls);
  const captionSizeSelect = captionControls.querySelector('#freeCaptionSize');
  const captionPositionSelect = captionControls.querySelector('#freeCaptionPosition');
  const captionColorInput = captionControls.querySelector('#freeCaptionColor');
  const narrationAudioInput = editor.querySelector('#freeNarrationAudio');
  const clearNarrationButton = editor.querySelector('#freeClearNarration');
  const narrationStatus = editor.querySelector('#freeNarrationStatus');
  const generateNarrationButton = editor.querySelector('#freeGenerateNarration');
  const voiceoverVolumeInput = editor.querySelector('#freeVoiceoverVolume');
  const voiceoverVolumeValue = editor.querySelector('#freeVoiceoverVolumeValue');
  const voiceoverSyncSelect = document.createElement('select');
  voiceoverSyncSelect.id = 'freeVoiceoverSync';
  voiceoverSyncSelect.add(new Option('Original timing', 'original'));
  voiceoverSyncSelect.add(new Option('Fit to video duration', 'fit'));
  const voiceoverSyncLabel = document.createElement('label');
  voiceoverSyncLabel.textContent = 'Narration sync';
  voiceoverSyncLabel.append(voiceoverSyncSelect);
  editor.querySelector('#freeVoiceoverVolume').closest('.free-narration-row').append(voiceoverSyncLabel);
  const transcribeButton = document.createElement('button');
  transcribeButton.type = 'button'; transcribeButton.textContent = 'Transcribe actual audio'; transcribeButton.className = 'secondary-button';
  editor.querySelector('#freeNarrationStatus').after(transcribeButton);
  const transcriptionProgress = document.createElement('progress');
  const transcriptionProgressPanel = document.createElement('div');
  transcriptionProgressPanel.className = 'transcription-progress-panel';
  transcriptionProgressPanel.style.cssText = 'margin:12px 0;padding:12px;border:1px solid var(--line,#444);border-radius:10px;background:var(--panel,#17171c)';
  transcriptionProgress.className = 'transcription-progress'; transcriptionProgress.max = 100; transcriptionProgress.value = 0; transcriptionProgress.hidden = true;
  transcriptionProgress.style.cssText = 'display:block;width:100%;height:12px;accent-color:var(--accent,#7c8cff);margin:8px 0';
  const transcriptionProgressLabel = document.createElement('strong');
  transcriptionProgressLabel.className = 'audio-caption-note'; transcriptionProgressLabel.hidden = true;
  transcriptionProgressLabel.style.cssText = 'display:block;font-size:13px;line-height:1.5';
  const transcriptionProgressDetail = document.createElement('span');
  transcriptionProgressDetail.className = 'audio-caption-note'; transcriptionProgressDetail.hidden = true;
  transcriptionProgressDetail.style.cssText = 'display:block;font-size:12px;opacity:.8;margin-top:3px';
  transcriptionProgressPanel.append(transcriptionProgressLabel, transcriptionProgress, transcriptionProgressDetail);
  transcribeButton.after(transcriptionProgressPanel);
  const captionEditor = document.createElement('section'); captionEditor.className = 'audio-caption-editor';
  editor.querySelector('#freeNarrationStatus').after(captionEditor);
  const duckingLabel = document.createElement('label');
  duckingLabel.textContent = 'Lower music under narration';
  const duckingToggle = document.createElement('input');
  duckingToggle.type = 'checkbox';
  duckingLabel.prepend(duckingToggle);
  editor.querySelector('#freeBackgroundMusicMute').closest('.free-narration-row').append(duckingLabel);
  const startNarrationRecordButton = editor.querySelector('#freeStartNarrationRecord');
  const stopNarrationRecordButton = editor.querySelector('#freeStopNarrationRecord');
  const narrationPreview = editor.querySelector('#freeNarrationPreview');
  const backgroundMusicInput = editor.querySelector('#freeBackgroundMusic');
  const clearBackgroundMusicButton = editor.querySelector('#freeClearBackgroundMusic');
  const backgroundMusicStatus = editor.querySelector('#freeBackgroundMusicStatus');
  const backgroundMusicVolumeInput = editor.querySelector('#freeBackgroundMusicVolume');
  const backgroundMusicVolumeValue = editor.querySelector('#freeBackgroundMusicVolumeValue');
  const backgroundMusicMuteButton = editor.querySelector('#freeBackgroundMusicMute');
  let localNarrationUrl = null;
  let localNarrationBlob = null;
  let localBackgroundMusicUrl = null;
  let narrationRecorder = null;
  let narrationStream = null;
  let narrationChunks = [];
  let discardNarrationRecording = false;
  let autoSaveTimer = null;
  let autoSaveQueue = Promise.resolve();
  let plan = null;
  let voices = [];
  function isSupportedAudioFile(file) {
    return file.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i.test(file.name || '');
  }
  function renderMusicControls(active) {
    const volume = Math.max(0, Math.min(100, Number.isFinite(Number(active.musicVolume)) ? Number(active.musicVolume) : 100));
    const muted = active.musicMuted !== false;
    musicVolumeInput.value = String(volume);
    musicVolumeValue.textContent = volume + '%';
    musicMuteButton.textContent = muted ? 'Unmute ambient tones' : 'Mute ambient tones';
    musicMuteButton.setAttribute('aria-pressed', String(muted));
    captionToggle.checked = active.captionEnabled !== false;
    renderQualitySelect.value = active.renderQuality === 'high' ? 'high' : 'standard';
    captionStyleSelect.value = ['clean', 'bold', 'minimal'].includes(active.captionStyle) ? active.captionStyle : 'clean';
    captionSizeSelect.value = ['small', 'medium', 'large'].includes(active.captionSize) ? active.captionSize : 'medium';
    captionPositionSelect.value = ['top', 'center', 'bottom'].includes(active.captionPosition) ? active.captionPosition : 'bottom';
    captionColorInput.value = /^#[0-9a-f]{6}$/i.test(active.captionColor || '') ? active.captionColor : '#ffffff';
    motionStyleSelect.value = ['zoom', 'zoom-in', 'zoom-out', 'pan-left', 'pan-right', 'pan-up', 'pan-down', 'static', 'random'].includes(active.motionStyle) ? active.motionStyle : 'zoom-in';
    const voiceoverVolume = Math.max(0, Math.min(100, Number.isFinite(Number(active.voiceoverVolume)) ? Number(active.voiceoverVolume) : 100));
    voiceoverVolumeInput.value = String(voiceoverVolume);
    voiceoverVolumeValue.textContent = voiceoverVolume + '%';
    voiceoverSyncSelect.value = active.voiceoverSync === 'fit' ? 'fit' : 'original';
    duckingToggle.checked = active.voiceoverDucking !== false;
    narrationStatus.textContent = active.voiceoverAudio?.name
      ? 'Narration track ready: ' + active.voiceoverAudio.name + '. It will be mixed into the next WebM export.'
      : 'No narration audio uploaded. Upload a recorded or generated voice track to include it in your exported video. Audio files are local to this browser session and must be re-added after reopening a project.';
    if (active.voiceoverAudio?.url) {
      if (narrationPreview.src !== active.voiceoverAudio.url) narrationPreview.src = active.voiceoverAudio.url;
      narrationPreview.hidden = false;
    } else {
      narrationPreview.pause();
      narrationPreview.removeAttribute('src');
      narrationPreview.hidden = true;
    }
    const backgroundVolume = Math.max(0, Math.min(100, Number.isFinite(Number(active.backgroundMusicVolume)) ? Number(active.backgroundMusicVolume) : 100));
    const backgroundMuted = active.backgroundMusicMuted === true;
    backgroundMusicVolumeInput.value = String(backgroundVolume);
    backgroundMusicVolumeValue.textContent = backgroundVolume + '%';
    backgroundMusicMuteButton.textContent = backgroundMuted ? 'Unmute track' : 'Mute track';
    backgroundMusicMuteButton.setAttribute('aria-pressed', String(backgroundMuted));
    backgroundMusicStatus.textContent = active.backgroundMusicAudio?.name
      ? 'Background music ready: ' + active.backgroundMusicAudio.name + '. It will loop and mix into the next WebM export.'
      : 'No background music uploaded. Add a local audio file to mix it into the exported video.';
    renderAudioCaptions(active);
  }
  function parseVttTimestamp(value) {
    const parts = value.trim().split(':').map(Number);
    return parts.length === 2 ? parts[0] * 60 + parts[1] : parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  function parseVtt(vtt) {
    return String(vtt || '').replace(/\r/g, '').split(/\n\n+/).map(block => block.trim()).filter(Boolean).flatMap(block => {
      const lines = block.split('\n'); const timing = lines.find(line => line.includes('-->'));
      if (!timing) return [];
      const match = timing.match(/(\d{2}(?::\d{2})?:\d{2}\.\d{3})\s+-->\s+(\d{2}(?::\d{2})?:\d{2}\.\d{3})/);
      if (!match) return [];
      const text = lines.slice(lines.indexOf(timing) + 1).join(' ').trim();
      const start = parseVttTimestamp(match[1]); const end = parseVttTimestamp(match[2]);
      return text && end > start ? [{ start, end, text }] : [];
    });
  }
  function parseWordTimestamps(words) {
    const normalized = (Array.isArray(words) ? words : []).map((item) => {
      if (Array.isArray(item)) return { text: String(item[0] || '').trim(), start: Number(item[1]), end: Number(item[2]) };
      const text = String(item?.word ?? item?.text ?? '').trim();
      return { text, start: Number(item?.start), end: Number(item?.end) };
    }).filter((item) => item.text && Number.isFinite(item.start) && Number.isFinite(item.end) && item.end > item.start);
    const captions = [];
    for (let index = 0; index < normalized.length; index += 6) {
      const group = normalized.slice(index, index + 6);
      captions.push({ start: group[0].start, end: group[group.length - 1].end, text: group.map((item) => item.text).join(' ') });
    }
    return captions;
  }
  function renderAudioCaptions(active) {
    captionEditor.replaceChildren();
    const heading = document.createElement('h4'); heading.textContent = 'Audio-synchronised captions'; captionEditor.append(heading);
    const note = document.createElement('p'); note.className = 'audio-caption-note';
    if (!active.voiceoverAudio?.url) { note.textContent = 'Upload or record narration, then transcribe the actual audio. Script text is not used for this caption track.'; captionEditor.append(note); transcribeButton.disabled = true; return; }
    transcribeButton.disabled = false;
    if (!Array.isArray(active.audioCaptions) || !active.audioCaptions.length) { note.textContent = 'No audio transcript yet. Generate captions from the uploaded recording to preserve the words actually spoken.'; captionEditor.append(note); return; }
    note.textContent = 'Edit phrase text or timestamps. Playback uses this audio-derived sequence.'; captionEditor.append(note);
    active.audioCaptions.forEach((caption, index) => {
      const row = document.createElement('div'); row.className = 'audio-caption-row';
      const start = document.createElement('input'); start.type = 'number'; start.step = '0.01'; start.min = '0'; start.value = String(caption.start);
      const end = document.createElement('input'); end.type = 'number'; end.step = '0.01'; end.min = '0'; end.value = String(caption.end);
      const text = document.createElement('input'); text.type = 'text'; text.value = caption.text;
      const save = () => {
        const current = getPlan();
        const duration = Number(current.audioDurationSeconds) || 0;
        const edited = { start: Number(start.value), end: Number(end.value), text: text.value.trim() };
        if (!Number.isFinite(edited.start) || !Number.isFinite(edited.end) || edited.start < 0 || edited.end <= edited.start || (duration > 0 && edited.end > duration)) {
          note.textContent = duration > 0
            ? 'Invalid timing: end must be after start and both times must fit within the narration duration (' + duration.toFixed(2) + ' sec).'
            : 'Invalid timing: enter non-negative start and end times, with end after start.';
          return;
        }
        const next = (current.audioCaptions || []).map((item, itemIndex) => itemIndex === index ? edited : item)
          .sort((left, right) => Number(left.start) - Number(right.start));
        updatePlan({ ...current, audioCaptions: next });
      };
      [start, end, text].forEach(input => input.addEventListener('change', save)); row.append(start, end, text); captionEditor.append(row);
    });
  }
  function toBase64(buffer) { const bytes = new Uint8Array(buffer); let binary = ''; for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + 0x8000, bytes.length))); return btoa(binary); }
  function writeWavString(view, offset, value) { for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index)); }
  function encodeMonoWav(samples, sampleRate) {
    const buffer = new ArrayBuffer(44 + samples.length * 2); const view = new DataView(buffer);
    writeWavString(view, 0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); writeWavString(view, 8, 'WAVE');
    writeWavString(view, 12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    writeWavString(view, 36, 'data'); view.setUint32(40, samples.length * 2, true);
    samples.forEach((sample, index) => { const value = Math.max(-1, Math.min(1, sample)); view.setInt16(44 + index * 2, value < 0 ? value * 32768 : value * 32767, true); });
    return buffer;
  }
  async function compactAudioChunksForTranscription(buffer) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return { duration: 0, chunks: [{ buffer, offset: 0 }] };
    const context = new AudioContextClass();
    try {
      const decoded = await context.decodeAudioData(buffer.slice(0)); const sampleRate = 16000;
      const sampleCount = Math.max(1, Math.ceil(decoded.duration * sampleRate)); const samples = new Float32Array(sampleCount);
      for (let index = 0; index < sampleCount; index += 1) {
        const sourceIndex = Math.min(decoded.length - 1, Math.floor(index * decoded.sampleRate / sampleRate)); let total = 0;
        for (let channel = 0; channel < decoded.numberOfChannels; channel += 1) total += decoded.getChannelData(channel)[sourceIndex] || 0;
        samples[index] = total / decoded.numberOfChannels;
      }
      const chunkSize = sampleRate * 2; const chunks = [];
      for (let offset = 0; offset < samples.length; offset += chunkSize) chunks.push({ buffer: encodeMonoWav(samples.slice(offset, offset + chunkSize), sampleRate), offset: offset / sampleRate });
      return { duration: decoded.duration, chunks };
    } finally { await context.close(); }
  }
  window.neovidaiTranscribeAudio = async (file, onProgress = () => {}) => {
    const prepared = await compactAudioChunksForTranscription(await file.arrayBuffer()); const captions = []; const textParts = [];
    onProgress(0, 0, prepared.chunks.length, 'ready');
    for (const [chunkIndex, chunk] of prepared.chunks.entries()) {
      let response;
      const requestBody = JSON.stringify({ action: 'transcribe', audioBase64: toBase64(chunk.buffer), audioMimeType: 'audio/wav' });
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        try {
          response = await fetch('/api/generate-image', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: requestBody });
          break;
        } catch (error) {
          if (attempt === 2) throw new Error(`Transcription request failed on audio segment ${chunkIndex + 1}/${prepared.chunks.length}. Please retry this audio. ${error.message || ''}`.trim());
        }
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Audio transcription failed.');
      const chunkCaptions = parseVtt(data.vtt).length ? parseVtt(data.vtt) : parseWordTimestamps(data.words);
      if (!chunkCaptions.length) throw new Error('The transcription provider returned words but no usable timestamps.');
      captions.push(...chunkCaptions.map((caption) => ({ ...caption, start: caption.start + chunk.offset, end: caption.end + chunk.offset })));
      textParts.push(data.text || chunkCaptions.map((caption) => caption.text).join(' '));
      onProgress(Math.round(((chunkIndex + 1) / prepared.chunks.length) * 100), chunkIndex + 1, prepared.chunks.length, 'transcribing');
    }
    return { text: textParts.join(' ').trim(), captions, duration: prepared.duration };
  };
  transcribeButton.addEventListener('click', async () => {
    const active = getPlan(); if (!active?.voiceoverAudio?.url) return;
    transcribeButton.disabled = true; transcribeButton.textContent = 'Transcribing actual audio…';
    transcriptionProgress.hidden = false; transcriptionProgressLabel.hidden = false; transcriptionProgressDetail.hidden = false; transcriptionProgress.value = 0;
    transcriptionProgressLabel.textContent = 'Preparing audio for transcription…';
    transcriptionProgressDetail.textContent = 'Decoding and splitting the narration into two-minute segments. This can take a little while.';
    const transcriptionStartedAt = Date.now();
    try {
      const selectedAudio = narrationAudioInput.files?.[0] || localNarrationBlob;
      let audioBuffer;
      if (selectedAudio) audioBuffer = await selectedAudio.arrayBuffer();
      else {
        const audioResponse = await fetch(active.voiceoverAudio.url);
        if (!audioResponse.ok) throw new Error('This local narration is no longer available. Upload the audio file again, then transcribe it.');
        audioBuffer = await audioResponse.arrayBuffer();
      }
      transcriptionProgressLabel.textContent = 'Audio prepared. Starting transcription…';
      const result = await window.neovidaiTranscribeAudio(new Blob([audioBuffer], { type: active.voiceoverAudio.type || 'audio/wav' }), (percent, segment, total, phase) => {
        transcriptionProgress.value = percent;
        if (phase === 'ready') {
          transcriptionProgressLabel.textContent = 'Audio prepared · 0%';
          transcriptionProgressDetail.textContent = total + ' segments queued. Transcription will begin now.';
          return;
        }
        const elapsedSeconds = (Date.now() - transcriptionStartedAt) / 1000;
        const averagePerSegment = segment > 0 ? elapsedSeconds / segment : 0;
        const remainingSeconds = Math.max(0, Math.ceil((total - segment) * averagePerSegment));
        const eta = remainingSeconds < 60 ? remainingSeconds + ' sec' : Math.ceil(remainingSeconds / 60) + ' min';
        transcriptionProgressLabel.textContent = 'Transcribing audio segment ' + segment + ' of ' + total + ' · ' + percent + '%';
        transcriptionProgressDetail.textContent = 'Completed ' + segment + ' of ' + total + ' segments · ' + (total - segment) + ' remaining · about ' + eta + ' left';
      });
      transcriptionProgress.value = 100; transcriptionProgressLabel.textContent = 'Transcription complete · 100%'; transcriptionProgressDetail.textContent = 'All audio segments have been transcribed. Your captions are ready to edit.';
      updatePlan({ ...active, audioCaptions: result.captions }); narrationStatus.textContent = 'Audio transcription complete. Captions match the uploaded recording and are editable below.';
    } catch (error) { narrationStatus.textContent = error.message; transcriptionProgressLabel.textContent = 'Transcription failed · ' + Math.round(transcriptionProgress.value) + '%'; transcriptionProgressDetail.textContent = 'You can retry transcription. Your uploaded narration has not been changed.'; transcribeButton.disabled = false; }
    finally { transcribeButton.textContent = 'Transcribe actual audio'; }
  });
  projectNameInput.addEventListener('change', () => {
    const active = getPlan();
    const name = projectNameInput.value.trim().slice(0, 180);
    if (active && name) {
      document.querySelector('#topic').value = name;
      updatePlan({ ...active, projectName: name });
    }
  });
  captionToggle.addEventListener('change', () => {
    const active = getPlan();
    if (active) updatePlan({ ...active, captionEnabled: captionToggle.checked });
  });
  renderQualitySelect.addEventListener('change', () => {
    const active = getPlan();
    if (active) updatePlan({ ...active, renderQuality: renderQualitySelect.value });
  });
  captionStyleSelect.addEventListener('change', () => {
    const active = getPlan();
    if (active) updatePlan({ ...active, captionStyle: captionStyleSelect.value });
  });
  voiceoverSyncSelect.addEventListener('change', () => {
    const active = getPlan();
    if (active) updatePlan({ ...active, voiceoverSync: voiceoverSyncSelect.value });
  });
  duckingToggle.addEventListener('change', () => {
    const active = getPlan();
    if (active) updatePlan({ ...active, voiceoverDucking: duckingToggle.checked });
  });
  captionSizeSelect.addEventListener('change', () => {
    const active = getPlan();
    if (active) updatePlan({ ...active, captionSize: captionSizeSelect.value });
  });
  captionPositionSelect.addEventListener('change', () => {
    const active = getPlan();
    if (active) updatePlan({ ...active, captionPosition: captionPositionSelect.value });
  });
  captionColorInput.addEventListener('change', () => {
    const active = getPlan();
    if (active) updatePlan({ ...active, captionColor: captionColorInput.value });
  });
  motionStyleSelect.addEventListener('change', () => {
    const active = getPlan();
    if (active) updatePlan({ ...active, motionStyle: motionStyleSelect.value });
  });
  musicVolumeInput.addEventListener('input', () => {
    const active = getPlan();
    if (!active) return;
    const volume = Math.max(0, Math.min(100, Number(musicVolumeInput.value) || 0));
    plan = { ...active, musicVolume: volume };
    window.neovidaiPlan = plan;
    musicVolumeValue.textContent = volume + '%';
    scheduleAutoSave(plan);
  });
  musicVolumeInput.addEventListener('change', () => {
    const active = getPlan();
    if (active) updatePlan({ ...active, musicVolume: Math.max(0, Math.min(100, Number(musicVolumeInput.value) || 0)) });
  });
  musicMuteButton.addEventListener('click', () => {
    const active = getPlan();
    if (active) updatePlan({ ...active, musicMuted: active.musicMuted !== false });
  });
  voiceoverVolumeInput.addEventListener('input', () => {
    const active = getPlan();
    if (!active) return;
    const volume = Math.max(0, Math.min(100, Number(voiceoverVolumeInput.value) || 0));
    plan = { ...active, voiceoverVolume: volume };
    window.neovidaiPlan = plan;
    voiceoverVolumeValue.textContent = volume + '%';
    scheduleAutoSave(plan);
  });
  voiceoverVolumeInput.addEventListener('change', () => {
    const active = getPlan();
    if (active) updatePlan({ ...active, voiceoverVolume: Math.max(0, Math.min(100, Number(voiceoverVolumeInput.value) || 0)) });
  });
  function stopNarrationRecording(discard = false) {
    if (!narrationRecorder) return;
    discardNarrationRecording = discard;
    if (narrationRecorder.state !== 'inactive') narrationRecorder.stop();
  }
  startNarrationRecordButton.addEventListener('click', async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      narrationStatus.textContent = 'Microphone recording is not supported in this browser. Upload an audio file instead.';
      return;
    }
    startNarrationRecordButton.disabled = true;
    narrationStatus.textContent = 'Requesting microphone access…';
    try {
      narrationStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      narrationChunks = [];
      const supportedTypes = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus'];
      const mimeType = supportedTypes.find((type) => MediaRecorder.isTypeSupported?.(type));
      narrationRecorder = new MediaRecorder(narrationStream, mimeType ? { mimeType } : undefined);
      narrationRecorder.addEventListener('dataavailable', (event) => {
        if (event.data?.size) narrationChunks.push(event.data);
      });
      narrationRecorder.addEventListener('stop', () => {
        const blob = new Blob(narrationChunks, { type: narrationRecorder?.mimeType || narrationChunks[0]?.type || 'audio/webm' });
        narrationStream?.getTracks().forEach((track) => track.stop());
        narrationStream = null;
        narrationRecorder = null;
        startNarrationRecordButton.disabled = false;
        stopNarrationRecordButton.disabled = true;
        if (discardNarrationRecording) {
          discardNarrationRecording = false;
          narrationChunks = [];
          narrationStatus.textContent = 'Recording cancelled.';
          return;
        }
        if (!blob.size) {
          narrationStatus.textContent = 'No audio was captured. Check your microphone and try again.';
          return;
        }
        if (localNarrationUrl) URL.revokeObjectURL(localNarrationUrl);
        localNarrationUrl = URL.createObjectURL(blob);
        localNarrationBlob = blob;
        const active = getPlan();
        if (active) updatePlan({ ...active, voiceoverAudio: { url: localNarrationUrl, name: 'Recorded narration', type: blob.type }, audioCaptions: null });
        narrationPreview.src = localNarrationUrl;
        narrationPreview.hidden = false;
        narrationStatus.textContent = 'Your narration recording is ready and will be mixed into the next WebM export.';
        narrationChunks = [];
      }, { once: true });
      narrationRecorder.start();
      stopNarrationRecordButton.disabled = false;
      narrationStatus.textContent = 'Recording… Speak clearly, then press Stop recording.';
    } catch (error) {
      narrationStream?.getTracks().forEach((track) => track.stop());
      narrationStream = null;
      narrationRecorder = null;
      startNarrationRecordButton.disabled = false;
      stopNarrationRecordButton.disabled = true;
      narrationStatus.textContent = 'Microphone access failed: ' + error.message + '. You can upload an audio file instead.';
    }
  });
  stopNarrationRecordButton.addEventListener('click', () => stopNarrationRecording(false));
  generateNarrationButton.addEventListener('click', async () => {
    const active = getPlan();
    if (!active) return;
    if (active.voiceoverAudio?.url && !window.confirm('Replace the current narration track with newly generated AI narration?')) return;
    if (typeof window.neovidaiGenerateNarration !== 'function') {
      narrationStatus.textContent = 'AI narration is not available. Refresh the page and try again.';
      return;
    }
    generateNarrationButton.disabled = true;
    generateNarrationButton.textContent = 'Generating narration…';
    narrationStatus.textContent = 'Generating a WAV narration track with the configured Gemini Free Tier. Keep this page open.';
    try {
      await window.neovidaiGenerateNarration(active);
    } catch (error) {
      narrationStatus.textContent = 'AI narration could not be generated: ' + error.message;
    } finally {
      generateNarrationButton.disabled = false;
      generateNarrationButton.textContent = '✦ Generate AI narration';
    }
  });
  narrationAudioInput.addEventListener('change', async () => {
    stopNarrationRecording(true);
    const active = getPlan();
    const file = narrationAudioInput.files?.[0];
    if (!active || !file) return;
    if (!isSupportedAudioFile(file)) {
      narrationStatus.textContent = 'Choose a supported audio file.';
      narrationAudioInput.value = '';
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      narrationStatus.textContent = 'Narration audio must be 100 MB or smaller.';
      narrationAudioInput.value = '';
      return;
    }
    if (localNarrationUrl) URL.revokeObjectURL(localNarrationUrl);
    localNarrationUrl = URL.createObjectURL(file);
    localNarrationBlob = file;
    const narration = { url: localNarrationUrl, name: file.name, type: file.type };
    const metadataAudio = new Audio();
    metadataAudio.preload = 'metadata';
    metadataAudio.src = localNarrationUrl;
    try {
      const duration = await new Promise((resolve, reject) => {
        metadataAudio.addEventListener('loadedmetadata', () => resolve(metadataAudio.duration), { once: true });
        metadataAudio.addEventListener('error', () => reject(new Error('Audio duration could not be read')), { once: true });
      });
      const seconds = Number(duration);
      if (Number.isFinite(seconds) && seconds > 0) {
        const scenes = Array.isArray(active.scenes) && active.scenes.length ? active.scenes : [];
        const weights = scenes.map(scene => Math.max(1, String(scene.narration || '').trim().split(/\s+/).filter(Boolean).length));
        const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
        const timedScenes = totalWeight ? scenes.map((scene, index) => ({ ...scene, durationSeconds: Number((seconds * weights[index] / totalWeight).toFixed(2)) })) : scenes;
        updatePlan({ ...active, voiceoverAudio: narration, audioDurationSeconds: seconds, scenes: timedScenes, audioCaptions: null });
        narrationStatus.textContent = 'Narration track ready: ' + file.name + ' (' + Math.round(seconds) + ' seconds). The next export will use the full audio length.';
        return;
      }
    } catch {}
    updatePlan({ ...active, voiceoverAudio: narration, audioCaptions: null });
    narrationStatus.textContent = 'Narration track ready: ' + file.name + '. Its duration could not be read, so the current scene timing will be preserved.';
  });
  clearNarrationButton.addEventListener('click', () => {
    stopNarrationRecording(true);
    const active = getPlan();
    narrationPreview.pause();
    narrationPreview.removeAttribute('src');
    narrationPreview.hidden = true;
    if (localNarrationUrl) URL.revokeObjectURL(localNarrationUrl);
    localNarrationUrl = null;
    localNarrationBlob = null;
    narrationAudioInput.value = '';
    if (active) updatePlan({ ...active, voiceoverAudio: null, audioCaptions: null });
    narrationStatus.textContent = 'Narration audio removed.';
  });
  backgroundMusicInput.addEventListener('change', () => {
    const active = getPlan();
    const file = backgroundMusicInput.files?.[0];
    if (!active || !file) return;
    if (!isSupportedAudioFile(file)) {
      backgroundMusicStatus.textContent = 'Choose a supported audio file.';
      backgroundMusicInput.value = '';
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      backgroundMusicStatus.textContent = 'Background music must be 100 MB or smaller.';
      backgroundMusicInput.value = '';
      return;
    }
    if (localBackgroundMusicUrl) URL.revokeObjectURL(localBackgroundMusicUrl);
    localBackgroundMusicUrl = URL.createObjectURL(file);
    updatePlan({ ...active, backgroundMusicAudio: { url: localBackgroundMusicUrl, name: file.name } });
    backgroundMusicStatus.textContent = 'Background music ready: ' + file.name + '. It will loop and mix into the next WebM export.';
  });
  clearBackgroundMusicButton.addEventListener('click', () => {
    const active = getPlan();
    if (localBackgroundMusicUrl) URL.revokeObjectURL(localBackgroundMusicUrl);
    localBackgroundMusicUrl = null;
    backgroundMusicInput.value = '';
    if (active) updatePlan({ ...active, backgroundMusicAudio: null });
    backgroundMusicStatus.textContent = 'Background music removed.';
  });
  backgroundMusicVolumeInput.addEventListener('input', () => {
    const active = getPlan();
    if (!active) return;
    const volume = Math.max(0, Math.min(100, Number(backgroundMusicVolumeInput.value) || 0));
    plan = { ...active, backgroundMusicVolume: volume };
    window.neovidaiPlan = plan;
    backgroundMusicVolumeValue.textContent = volume + '%';
    scheduleAutoSave(plan);
  });
  backgroundMusicVolumeInput.addEventListener('change', () => {
    const active = getPlan();
    if (active) updatePlan({ ...active, backgroundMusicVolume: Math.max(0, Math.min(100, Number(backgroundMusicVolumeInput.value) || 0)) });
  });
  backgroundMusicMuteButton.addEventListener('click', () => {
    const active = getPlan();
    if (active) updatePlan({ ...active, backgroundMusicMuted: active.backgroundMusicMuted !== true });
  });
  const getPlan = () => window.neovidaiPlan || plan;
  function savePlanInQueue(next) {
    const request = autoSaveQueue.catch(() => false).then(() => {
      return window.neovidaiSaveCurrentPlan ? window.neovidaiSaveCurrentPlan(next) : false;
    });
    autoSaveQueue = request.catch(() => false);
    window.neovidaiPendingEditorSave = request;
    return request;
  }
  function scheduleAutoSave(next) {
    if (autoSaveTimer) window.clearTimeout(autoSaveTimer);
    autoSaveTimer = window.setTimeout(() => {
      autoSaveTimer = null;
      savePlanInQueue(next).then((saved) => {
        const note = editor.querySelector('#freeVoiceNote');
        if (saved) note.textContent = 'Your latest edits were auto-saved to your private workspace.';
        else note.textContent = 'Your latest edits are active in this editor. Local saving is unavailable in this browser.';
      }).catch((error) => {
        editor.querySelector('#freeVoiceNote').textContent = 'Auto-save failed: ' + error.message;
      });
    }, 900);
  }
  window.neovidaiFlushEditorSave = async () => {
    if (autoSaveTimer) {
      window.clearTimeout(autoSaveTimer);
      autoSaveTimer = null;
      const active = getPlan();
      if (active) savePlanInQueue(active);
    }
    try {
      if (window.neovidaiPendingEditorSave) await window.neovidaiPendingEditorSave;
    } catch (error) {
      editor.querySelector('#freeVoiceNote').textContent = 'Your latest edits could not be saved: ' + error.message;
    }
  };
  function updatePlan(next) {
    if (autoSaveTimer) window.clearTimeout(autoSaveTimer);
    autoSaveTimer = null;
    plan = next;
    window.neovidaiPlan = next;
    window.dispatchEvent(new CustomEvent('neovidai:plan-updated', { detail: { plan: next } }));
    renderEditor();
    const note = editor.querySelector('#freeVoiceNote');
    savePlanInQueue(next).then(saved => {
      if (saved) note.textContent = 'Scene changes saved to your private project.';
      else note.textContent = 'Changes are active in this editor. Local saving is unavailable in this browser.';
    }).catch(error => { note.textContent = 'Changes are active, but saving failed: ' + error.message; });
  }
  async function requestSceneVideoClip(index, button, statusNote) {
    const active = getPlan();
    const scene = active?.scenes?.[index];
    if (!active || !scene || button.disabled) return;
    if (!window.confirm('Request an AI video clip for this scene? This uses the configured provider endpoint if one is available.')) return;
    button.disabled = true;
    button.textContent = 'Checking provider…';
    if (statusNote) statusNote.textContent = 'Checking whether a free text-to-video provider is configured.';
    try {
      const response = await fetch('/api/generate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: buildCompactSceneImagePrompt(active, scene), durationSeconds: Math.max(2, Math.min(10, Number(scene.durationSeconds) || 4)), aspectRatio: active.format === 'landscape' ? '16:9' : active.format === 'square' ? '1:1' : '9:16' })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'AI video clip generation is not currently available.');
      if (statusNote) statusNote.textContent = 'The provider returned a clip request response. Review it before adding media.';
    } catch (error) {
      if (statusNote) statusNote.textContent = error.message || 'AI video clip generation is currently unavailable.';
    } finally {
      button.disabled = false;
      button.textContent = 'AI video clip';
    }
  }

  const regeneratingSceneIndexes = new Set();
  async function regenerateSceneVisual(index, button, statusNote) {
    const active = getPlan();
    const scene = active?.scenes?.[index];
    if (!active || !scene || regeneratingSceneIndexes.has(index)) return;
    if (!window.confirm('Generate a new AI visual for this scene using Cloudflare Workers AI? Free quota limits apply. Continue only if you approve this provider usage.')) return;
    regeneratingSceneIndexes.add(index);
    button.disabled = true;
    button.textContent = 'Generating…';
    if (statusNote) statusNote.textContent = 'Generating a replacement for this scene. Your current visual is kept until the new one succeeds.';
    try {
      const aspectRatio = active.format === 'landscape' ? '16:9' : active.format === 'square' ? '1:1' : '9:16';
      const response = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aspectRatio,
          prompt: buildCompactSceneImagePrompt(active, scene)
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'AI scene visual generation failed.');
      if (!data.dataUrl || !data.dataUrl.startsWith('data:image/')) throw new Error('The image provider returned an invalid image.');
      const latest = getPlan();
      const latestScene = latest?.scenes?.[index];
      if (!latest || !latestScene) throw new Error('This scene is no longer available. Your existing project was not changed.');
      const media = Array.isArray(latest.media) ? [...latest.media] : [];
      let mediaIndex = Number.isInteger(latestScene.mediaIndex) && latestScene.mediaIndex >= 0 ? latestScene.mediaIndex : index;
      if (mediaIndex >= media.length) mediaIndex = media.length;
      media[mediaIndex] = { type: 'image', preview: data.dataUrl, url: data.dataUrl, page: '#', author: 'Cloudflare FLUX', generated: true };
      const scenes = latest.scenes.map((item, sceneIndex) => sceneIndex === index ? { ...item, mediaIndex } : item);
      updatePlan({ ...latest, media, scenes });
    } catch (error) {
      const message = 'Scene ' + (index + 1) + ' visual failed: ' + error.message + ' Your previous visual is unchanged. Select Retry AI visual to try again.';
      if (statusNote) statusNote.textContent = message;
      editor.querySelector('#freeVoiceNote').textContent = message;
      button.disabled = false;
      button.textContent = 'Retry AI visual';
    } finally {
      regeneratingSceneIndexes.delete(index);
    }
  }

  function renderContinuityAudit(active) {
    const output = continuityAuditPanel.querySelector('#freeContinuityAuditResults');
    const scenes = Array.isArray(active?.scenes) ? active.scenes : [];
    const issues = [];
    scenes.forEach((scene, index) => {
      const visual = String(scene.visual || '').trim();
      const prompt = String(scene.visualPrompt || '').trim();
      if (!visual && !prompt) issues.push('Scene ' + (index + 1) + ': no visual direction or AI image prompt.');
      else if (!visual) issues.push('Scene ' + (index + 1) + ': add a short visual direction for easier review.');
      if (visual && prompt && visual.toLowerCase() === prompt.toLowerCase()) issues.push('Scene ' + (index + 1) + ': visual direction and AI prompt are identical; consider adding shot, setting or camera details.');
    });
    const repeated = new Map();
    scenes.forEach((scene, index) => {
      const key = String(scene.visual || scene.visualPrompt || '').trim().toLowerCase().replace(/\\s+/g, ' ');
      if (key.length > 24) {
        if (!repeated.has(key)) repeated.set(key, []);
        repeated.get(key).push(index + 1);
      }
    });
    for (const indexes of repeated.values()) if (indexes.length > 1) issues.push('Scenes ' + indexes.join(', ') + ': identical visual descriptions may create repetitive imagery.');
    output.replaceChildren();
    const summary = document.createElement('p');
    summary.className = 'free-edit-note';
    summary.textContent = issues.length ? issues.length + ' item(s) to review across ' + scenes.length + ' scene(s).' : 'No obvious structural continuity issues found across ' + scenes.length + ' scene(s).';
    output.append(summary);
    if (issues.length) {
      const list = document.createElement('ul');
      list.className = 'free-edit-note';
      list.style.cssText = 'margin:6px 0 0;padding-left:20px;line-height:1.6';
      issues.slice(0, 12).forEach(issue => { const item = document.createElement('li'); item.textContent = issue; list.append(item); });
      if (issues.length > 12) { const more = document.createElement('li'); more.textContent = (issues.length - 12) + ' more item(s).'; list.append(more); }
      output.append(list);
    }
  }
  function renderEditor() {
    const active = getPlan();
    list.replaceChildren();
    if (!active || !Array.isArray(active.scenes)) return;
    renderContinuityAudit(active);
    renderMusicControls(active);
    projectNameInput.value = active.projectName || document.querySelector('#topic')?.value || active.title || '';
    const bible = active.visualBible && typeof active.visualBible === 'object' ? active.visualBible : {};
    bibleStyleInput.value = bible.style || active.creativeDirection || 'cinematic';
    biblePaletteInput.value = bible.palette || '';
    bibleCharactersInput.value = Array.isArray(bible.characters) ? bible.characters.join('\n') : '';
    bibleLocationsInput.value = Array.isArray(bible.locations) ? bible.locations.join('\n') : '';
    bibleRulesInput.value = Array.isArray(bible.continuityRules) ? bible.continuityRules.join('\n') : '';
    timelineTrack.replaceChildren();
    const totalSeconds = active.scenes.reduce((sum, scene) => sum + Math.max(1, Number(scene.durationSeconds) || 3), 0);
    timelineTotal.textContent = active.scenes.length + ' scenes · ' + totalSeconds + ' seconds';
    active.scenes.forEach((scene, index) => {
      const clip = document.createElement('button'); clip.type='button'; clip.className='free-timeline-clip';
      clip.style.flexGrow = String(Math.max(1, Number(scene.durationSeconds) || 3));
      const clipTitle=document.createElement('strong');clipTitle.textContent='Scene '+(index+1);
      const clipDuration=document.createElement('span');clipDuration.textContent=(Number(scene.durationSeconds)||3)+' sec';
      clip.append(clipTitle,clipDuration);
      clip.addEventListener('click',()=>{ selectedSceneIndex = index; const target = list.children[index]; const details = target?.querySelector('.free-scene-details'); if (details) details.open = true; target?.scrollIntoView({behavior:'smooth',block:'center'}); });
      timelineTrack.append(clip);
      const card = document.createElement('article'); card.className = 'free-scene';
      card.addEventListener('click', () => { selectedSceneIndex = index; });
      const details = document.createElement('details');
      details.className = 'free-scene-details';
      details.open = window.matchMedia('(min-width: 681px)').matches || index === selectedSceneIndex;
      const detailsSummary = document.createElement('summary');
      detailsSummary.textContent = 'Edit scene details · ' + String(scene.visual || scene.narration || 'Add scene content').trim().slice(0, 72);
      details.addEventListener('toggle', () => { if (details.open) selectedSceneIndex = index; });
      details.append(detailsSummary);
      const fields = document.createElement('div');
      fields.className = 'free-scene-fields';
      details.append(fields);
      const top = document.createElement('div'); top.className = 'free-scene-top';
      const heading = document.createElement('strong'); heading.textContent = 'SCENE ' + String(index + 1).padStart(2,'0');
      const actions = document.createElement('div'); actions.className = 'scene-edit-actions';
      [['↑','Move up',index===0],['↓','Move down',index===active.scenes.length-1],['Remove','Remove scene',active.scenes.length===1]].forEach(([label,title,disabled], actionIndex) => {
        const button=document.createElement('button'); button.type='button'; button.textContent=label; button.title=title; button.disabled=disabled;
        button.addEventListener('click',()=>{const copy={...active,scenes:[...active.scenes]};if(actionIndex===2){copy.scenes.splice(index,1)}else{const target=index+(actionIndex===0?-1:1);[copy.scenes[index],copy.scenes[target]]=[copy.scenes[target],copy.scenes[index]]}updatePlan(copy)});
        actions.append(button);
      });
      const regenerateButton = document.createElement('button');
      regenerateButton.type = 'button';
      regenerateButton.textContent = 'AI visual';
      regenerateButton.title = 'Generate or retry an AI visual for this scene only';
      const visualStatus = document.createElement('p');
      visualStatus.className = 'free-edit-note';
      visualStatus.setAttribute('role', 'status');
      visualStatus.setAttribute('aria-live', 'polite');
      regenerateButton.addEventListener('click', () => regenerateSceneVisual(index, regenerateButton, visualStatus));
      actions.append(regenerateButton);
      const videoClipButton = document.createElement('button');
      videoClipButton.type = 'button';
      videoClipButton.textContent = 'AI video clip';
      videoClipButton.title = 'Request a provider-backed AI video clip for this scene';
      videoClipButton.addEventListener('click', () => requestSceneVideoClip(index, videoClipButton, visualStatus));
      actions.append(videoClipButton);
      card.append(visualStatus);
      top.append(heading,actions); card.append(top);
      const durationWrap=document.createElement('label');durationWrap.className='free-duration';durationWrap.textContent='Scene duration (seconds)';
      const durationInput=document.createElement('input');durationInput.type='number';durationInput.min='2';durationInput.max='30';durationInput.step='1';durationInput.value=String(Math.max(2,Math.min(30,Number(scene.durationSeconds)||3)));
      durationInput.addEventListener('change',()=>{const copy={...getPlan(),scenes:getPlan().scenes.map((item,i)=>i===index?{...item,durationSeconds:Math.max(2,Math.min(30,Number(durationInput.value)||3))}:item)};updatePlan(copy)});
      durationWrap.append(durationInput);fields.append(durationWrap);
      [['time','Timing','text'],['visual','Visual direction','text'],['visualPrompt','AI visual prompt · edit for precise imagery','textarea'],['narration','Narration','textarea']].forEach(([key,label,type])=>{
        const wrap=document.createElement('label');wrap.textContent=label;
        const field=document.createElement(type==='textarea'?'textarea':'input');if(type!=='textarea')field.type='text';field.value=scene[key]||'';
        field.addEventListener('input',()=>{const copy={...getPlan(),scenes:getPlan().scenes.map((item,i)=>i===index?{...item,[key]:field.value}:item)};plan=copy;window.neovidaiPlan=copy;scheduleAutoSave(copy);});
        field.addEventListener('change',()=>{const copy={...getPlan(),scenes:getPlan().scenes.map((item,i)=>i===index?{...item,[key]:field.value}:item)};updatePlan(copy)});
        wrap.append(field);fields.append(wrap);
      });
      const transitionRow = document.createElement('div');
      transitionRow.className = 'free-transition-row';
      const transitionLabel = document.createElement('label');
      transitionLabel.textContent = 'Transition into this scene';
      const transitionSelect = document.createElement('select');
      [['cut', 'Cut'], ['dissolve', 'Cross dissolve'], ['fade', 'Fade from black'], ['slide', 'Slide']].forEach(([value, label]) => transitionSelect.add(new Option(label, value)));
      transitionSelect.add(new Option('Random mix', 'random'));
      transitionSelect.value = ['cut', 'dissolve', 'fade', 'slide', 'random'].includes(scene.transition) ? scene.transition : 'cut';
      transitionSelect.addEventListener('change', () => {
        const copy = { ...getPlan(), scenes: getPlan().scenes.map((item, i) => i === index ? { ...item, transition: transitionSelect.value } : item) };
        updatePlan(copy);
      });
      transitionLabel.append(transitionSelect);
      const transitionDurationLabel = document.createElement('label');
      transitionDurationLabel.textContent = 'Duration (sec)';
      const transitionDuration = document.createElement('input');
      transitionDuration.type = 'number'; transitionDuration.min = '0.2'; transitionDuration.max = '2'; transitionDuration.step = '0.1';
      transitionDuration.value = String(Math.max(0.2, Math.min(2, Number(scene.transitionDurationSeconds) || 0.7)));
      transitionDuration.disabled = transitionSelect.value === 'cut';
      transitionDuration.addEventListener('change', () => {
        const copy = { ...getPlan(), scenes: getPlan().scenes.map((item, i) => i === index ? { ...item, transitionDurationSeconds: Math.max(0.2, Math.min(2, Number(transitionDuration.value) || 0.7)) } : item) };
        updatePlan(copy);
      });
      transitionSelect.addEventListener('change', () => { transitionDuration.disabled = transitionSelect.value === 'cut'; });
      transitionDurationLabel.append(transitionDuration);
      transitionRow.append(transitionLabel, transitionDurationLabel);
      fields.append(transitionRow);
      const motionLabel = document.createElement('label');
      motionLabel.textContent = 'Motion for this scene';
      const motionSelect = document.createElement('select');
      [['', 'Use project motion'], ['zoom', 'Cinematic zoom'], ['zoom-in', 'Zoom in'], ['zoom-out', 'Zoom out'], ['pan-left', 'Pan left'], ['pan-right', 'Pan right'], ['pan-up', 'Pan up'], ['pan-down', 'Pan down'], ['static', 'Static'], ['random', 'Random mix']].forEach(([value, label]) => motionSelect.add(new Option(label, value)));
      motionSelect.value = ['zoom', 'zoom-in', 'zoom-out', 'pan-left', 'pan-right', 'pan-up', 'pan-down', 'static', 'random'].includes(scene.motionStyle) ? scene.motionStyle : '';
      motionSelect.addEventListener('change', () => {
        const copy = { ...getPlan(), scenes: getPlan().scenes.map((item, i) => {
          if (i !== index) return item;
          const next = { ...item };
          if (motionSelect.value) next.motionStyle = motionSelect.value;
          else delete next.motionStyle;
          return next;
        }) };
        updatePlan(copy);
      });
      motionLabel.append(motionSelect);
      fields.append(motionLabel);
      const mediaItems = (active.media || []).filter(item => item && (item.preview || item.url));
      const mediaWrap = document.createElement('label');
      mediaWrap.textContent = 'Visual for this scene';
      const mediaSelect = document.createElement('select');
      const automaticOption = new Option('Automatic sequence', '');
      mediaSelect.add(automaticOption);
      mediaItems.forEach((item, mediaIndex) => {
        const kind = item.type === 'video' ? 'Video' : 'Image';
        const source = item.author || item.name || 'Uploaded / stock visual';
        mediaSelect.add(new Option(kind + ' ' + (mediaIndex + 1) + ' · ' + source, String(mediaIndex)));
      });
      mediaSelect.value = Number.isInteger(scene.mediaIndex) && scene.mediaIndex >= 0 && scene.mediaIndex < mediaItems.length ? String(scene.mediaIndex) : '';
      mediaSelect.disabled = mediaItems.length === 0;
      mediaSelect.addEventListener('change', () => {
        const copy = { ...getPlan(), scenes: getPlan().scenes.map((item, i) => {
          if (i !== index) return item;
          const next = { ...item };
          if (mediaSelect.value === '') delete next.mediaIndex;
          else next.mediaIndex = Number(mediaSelect.value);
          return next;
        }) };
        updatePlan(copy);
      });
      mediaWrap.append(mediaSelect);
      fields.append(mediaWrap);
      const selectedMedia = mediaSelect.value === '' ? null : mediaItems[Number(mediaSelect.value)];
      if (selectedMedia?.preview || selectedMedia?.url) {
        const preview = document.createElement(selectedMedia.type === 'video' ? 'video' : 'img');
        preview.className = 'free-scene-media-preview';
        preview.src = selectedMedia.preview || selectedMedia.url;
        preview.alt = 'Preview of the visual assigned to scene ' + (index + 1);
        if (selectedMedia.type === 'video') { preview.controls = true; preview.playsInline = true; }
        fields.append(preview);
      }
      if (selectedMedia?.type === 'video') {
        const trimRow = document.createElement('div');
        trimRow.className = 'free-transition-row';
        const makeTrimField = (labelText, key, hint) => {
          const label = document.createElement('label'); label.textContent = labelText;
          const input = document.createElement('input'); input.type = 'number'; input.min = '0'; input.step = '0.1';
          input.placeholder = hint; input.value = Number.isFinite(Number(scene[key])) && scene[key] > 0 ? String(scene[key]) : '';
          input.addEventListener('change', () => {
            const value = Math.max(0, Number(input.value) || 0);
            const copy = { ...getPlan(), scenes: getPlan().scenes.map((item, i) => i === index ? { ...item, [key]: value } : item) };
            updatePlan(copy);
          });
          label.append(input); return label;
        };
        trimRow.append(makeTrimField('Video in-point (sec)', 'mediaTrimStartSeconds', '0'), makeTrimField('Video out-point (sec)', 'mediaTrimEndSeconds', '0 = full clip'));
        fields.append(trimRow);
        const trimHint = document.createElement('p'); trimHint.className = 'free-edit-note';
        trimHint.textContent = 'Trim applies to this scene only. Leave out-point at 0 to use the full source video.';
        fields.append(trimHint);
      }
      if (!mediaItems.length) {
        const mediaHint = document.createElement('p');
        mediaHint.className = 'free-edit-note';
        mediaHint.textContent = 'Add local visuals above or wait for stock visuals to load to assign one to this scene.';
        fields.append(mediaHint);
      }
      card.append(details);
      list.append(card);
    });
  }
  const freeTemplates = [{"title":"YouTube Short","desc":"Fast hook, three beats and a clear payoff.","duration":"45–60 sec","scenes":[["0–3 sec","Bold opening visual that stops the scroll.","You won't believe what happens next.",4],["3–18 sec","Introduce the subject with a strong visual.","First, here's what you need to know.",12],["18–40 sec","Show the key reveal or demonstration.","Now comes the surprising part.",18],["40–55 sec","Deliver the payoff and takeaway.","And that's the detail most people miss.",14],["55–60 sec","End card with a simple follow prompt.","Follow for more stories like this.",5]]},{"title":"Cinematic story","desc":"Establishing shot, conflict, reveal and ending.","duration":"60–90 sec","scenes":[["Opening","Wide atmospheric establishing shot.","In a world where everything was about to change…",8],["The setup","Introduce the hero and their ordinary world.","Everything seemed peaceful, until the warning arrived.",12],["The conflict","Build tension with close-ups and movement.","There was no turning back.",18],["The reveal","Show the unexpected discovery.","But the truth was far more dangerous.",18],["The ending","Resolve the moment with a cinematic final frame.","And so, a new chapter began.",12]]},{"title":"Food & recipe","desc":"Show the finished dish, ingredients and method.","duration":"45–60 sec","scenes":[["The food hook","Extreme close-up of the finished dish.","This is the recipe you'll want to make again.",6],["Ingredients","Overhead ingredient layout.","Here is everything you'll need.",8],["Preparation","Fast clean preparation shots.","Prepare each ingredient and season to taste.",12],["Cooking","Sizzle, stirring and texture close-ups.","Cook until golden, rich and beautifully fragrant.",15],["Final reveal","Serve and show the finished dish.","Save this recipe and enjoy.",8]]},{"title":"Documentary","desc":"Question, context, evidence and conclusion.","duration":"60–90 sec","scenes":[["The question","A striking image that frames the mystery.","What really happened, and why does it matter?",8],["Background","Show relevant places, people or objects.","To understand it, we need to look at the context.",14],["Evidence","Present the strongest verified facts.","The available evidence reveals an important pattern.",20],["Analysis","Connect the facts with clear visuals.","Together, these details help explain the bigger picture.",18],["Conclusion","End on a memorable visual.","The question now is what we learn from it.",10]]},{"title":"Product promo","desc":"Problem, product, benefits and call to action.","duration":"30–45 sec","scenes":[["The problem","Show the everyday frustration.","Still dealing with this the hard way?",5],["The product","Hero product reveal.","Meet a simpler way to get it done.",7],["Benefits","Demonstrate the key features.","Designed to make your day easier, step by step.",12],["Proof","Show it in use and the result.","See the difference for yourself.",8],["Call to action","Clean branded end card.","Learn more and get started today.",5]]}];
  freeTemplates.forEach((template, templateIndex) => {
    const button=document.createElement('button');button.type='button';button.className='free-template';
    const title=document.createElement('strong');title.textContent=template.title;
    const desc=document.createElement('span');desc.textContent=template.desc;
    button.append(title,desc);
    button.addEventListener('click',()=>{
      const active=getPlan();if(!active){editor.querySelector('#freeVoiceNote').textContent='Generate a video plan first, then apply a template.';return}
      const scenes=template.scenes.map(([time,visual,narration,durationSeconds])=>({time,visual,narration,durationSeconds}));
      updatePlan({...active,title:active.title||template.title,duration:template.duration,scenes});
      editor.querySelector('#freeVoiceNote').textContent=template.title+' template applied. Customize the scenes and timing before rendering.';
    });
    templateGrid.append(button);
  });
  function download(name, content, mime) {
    const blob=new Blob([content],{type:mime});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function plainScript() {
    const p=getPlan();if(!p)return '';
    return [p.title||'Untitled video','', 'HOOK',p.hook||'','',...(p.scenes||[]).flatMap((s,i)=>['SCENE '+(i+1)+' · '+(s.time||'')+' · '+(s.durationSeconds||3)+' seconds','VISUAL: '+(s.visual||''),'NARRATION: '+(s.narration||''),'']), 'CAPTIONS',...(p.captions||[])].join('\n');
  }
  function srtTime(seconds){const ms=Math.max(0,Math.round(seconds*1000));const h=String(Math.floor(ms/3600000)).padStart(2,'0');const m=String(Math.floor(ms%3600000/60000)).padStart(2,'0');const s=String(Math.floor(ms%60000/1000)).padStart(2,'0');const milli=String(ms%1000).padStart(3,'0');return h+':'+m+':'+s+','+milli}
  function buildCaptionSegments(text, durationSeconds) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const chunks = [];
    for (let index = 0; index < words.length; index += 6) chunks.push(words.slice(index, index + 6));
    let cursor = 0;
    return chunks.map((chunk, index) => {
      const start = cursor;
      const span = index === chunks.length - 1 ? durationSeconds - cursor : durationSeconds * (chunk.length / words.length);
      cursor += span;
      return { start, end: cursor, text: chunk.join(' ') };
    });
  }
  editor.querySelector('#freeAddScene').addEventListener('click',()=>{const p=getPlan();if(!p)return;if(p.scenes.length>=40){editor.querySelector('#freeVoiceNote').textContent='A project can contain up to 40 scenes. Remove a scene before adding another.';return}updatePlan({...p,scenes:[...p.scenes,{time:'New scene',visual:'Describe the visual for this scene.',narration:'Write the narration for this scene.',durationSeconds:3,transition:'cut',transitionDurationSeconds:0.7}]})});
  editor.querySelector('#freeExportScript').addEventListener('click',()=>{const p=getPlan();if(!p)return;download('neovidai-edited-script.txt',plainScript(),'text/plain;charset=utf-8')});
  editor.querySelector('#freeExportSrt').addEventListener('click',()=>{const p=getPlan();if(!p)return;let cursor=0;let cue=0;const entries=[];(p.scenes||[]).forEach(scene=>{const duration=Math.max(2,Math.min(30,Number(scene.durationSeconds)||3));buildCaptionSegments(scene.narration,duration).forEach(segment=>{cue+=1;entries.push(cue+'\n'+srtTime(cursor+segment.start)+' --> '+srtTime(cursor+segment.end)+'\n'+segment.text)});cursor+=duration});const srt=entries.join('\n\n');download('neovidai-subtitles-estimated.srt',srt+'\n','text/plain;charset=utf-8');editor.querySelector('#freeVoiceNote').textContent='SRT captions use the same estimated word-group timing as the burned-in captions. Adjust scene duration or narration pacing if needed.'});
  const localMediaInput = editor.querySelector('#freeLocalMedia');
  const localMediaUrls = [];
  localMediaInput.addEventListener('change', () => {
    const files = Array.from(localMediaInput.files || []);
    if (files.length > 12) { editor.querySelector('#freeVoiceNote').textContent = 'Choose up to 12 images or videos at a time.'; localMediaInput.value = ''; return; }
    if (files.some(file => !file.type.startsWith('image/') && !file.type.startsWith('video/'))) { editor.querySelector('#freeVoiceNote').textContent = 'Only image and video files are supported.'; localMediaInput.value = ''; return; }
    if (files.some(file => file.size > 100 * 1024 * 1024)) { editor.querySelector('#freeVoiceNote').textContent = 'Each local visual must be 100 MB or smaller.'; localMediaInput.value = ''; return; }
    localMediaUrls.splice(0).forEach(url => URL.revokeObjectURL(url));
    const uploads = files.map(file => {
      const url = URL.createObjectURL(file); localMediaUrls.push(url);
      return { type: file.type.startsWith('video/') ? 'video' : 'image', url, preview: url, author: 'Your device' };
    });
    const active = getPlan(); if (!active) return;
    updatePlan({ ...active, media: uploads, scenes: (active.scenes || []).map(scene => { const next = { ...scene }; delete next.mediaIndex; return next; }) });
    editor.querySelector('#freeVoiceNote').textContent = uploads.length + ' local visual(s) ready for this session. They are not uploaded to a cloud provider.';
  });
  editor.querySelector('#freeClearMedia').addEventListener('click', () => {
    localMediaUrls.splice(0).forEach(url => URL.revokeObjectURL(url));
    localMediaInput.value = '';
    const active = getPlan(); if (active) { const copy={...active,scenes:(active.scenes||[]).map(scene=>{const next={...scene};delete next.mediaIndex;return next;})}; delete copy.media; updatePlan(copy); }
    editor.querySelector('#freeVoiceNote').textContent = 'Local visuals cleared. Stock visuals can be loaded again from the media search.';
  });
  function loadVoices(){if(!('speechSynthesis'in window)){editor.querySelector('#freeVoiceNote').textContent='This browser does not support device speech synthesis.';editor.querySelector('#freeSpeak').disabled=true;return}voices=window.speechSynthesis.getVoices();const previous=voiceSelect.value;voiceSelect.replaceChildren(new Option('Default device voice',''));voices.forEach((v,i)=>voiceSelect.add(new Option(v.name+' ('+v.lang+')',String(i))));voiceSelect.value=previous}
  if('speechSynthesis'in window){loadVoices();window.speechSynthesis.onvoiceschanged=loadVoices}
  editor.querySelector('#freeSpeak').addEventListener('click',()=>{const p=getPlan();if(!p||!('speechSynthesis'in window))return;window.speechSynthesis.cancel();const text=(p.scenes||[]).map(s=>s.narration).filter(Boolean).join(' ');if(!text){editor.querySelector('#freeVoiceNote').textContent='Add narration to at least one scene first.';return}const utterance=new SpeechSynthesisUtterance(text);const selected=voiceSelect.value;if(selected!==''&&voices[Number(selected)])utterance.voice=voices[Number(selected)];utterance.rate=1;window.speechSynthesis.speak(utterance);editor.querySelector('#freeVoiceNote').textContent='Playing a device-generated preview. Voice availability and sound quality depend on your browser and operating system.'});
  editor.querySelector('#freeStopSpeak').addEventListener('click',()=>{if('speechSynthesis'in window)window.speechSynthesis.cancel()});
  window.addEventListener('neovidai:plan-ready',()=>{stopNarrationRecording(true);if(autoSaveTimer)window.clearTimeout(autoSaveTimer);autoSaveTimer=null;plan=getPlan();localMediaUrls.splice(0).forEach(url=>URL.revokeObjectURL(url));localMediaInput.value='';if(localNarrationUrl&&plan.voiceoverAudio?.url!==localNarrationUrl){URL.revokeObjectURL(localNarrationUrl);localNarrationUrl=null;localNarrationBlob=null;narrationAudioInput.value=''}if(localBackgroundMusicUrl&&plan.backgroundMusicAudio?.url!==localBackgroundMusicUrl){URL.revokeObjectURL(localBackgroundMusicUrl);localBackgroundMusicUrl=null;backgroundMusicInput.value=''}renderEditor()});
  window.addEventListener('neovidai:audio-source-ready', (event) => {
    const file = event.detail?.file; const active = getPlan();
    if (!file || !active) return;
    if (localNarrationUrl) URL.revokeObjectURL(localNarrationUrl);
    localNarrationBlob = file; localNarrationUrl = URL.createObjectURL(file);
    updatePlan({ ...active, voiceoverAudio: { url: localNarrationUrl, name: file.name, type: file.type }, audioCaptions: active.audioCaptions || null });
    narrationStatus.textContent = 'Audio narration attached. Captions use the words and timing from this recording.';
    renderEditor();
  });
  window.addEventListener('neovidai:plan-updated',()=>{plan=getPlan()});
  window.addEventListener('neovidai:media-ready',()=>{plan=getPlan();renderEditor()});
  const observer=new MutationObserver(()=>{if(!panel.hidden&&window.neovidaiPlan){plan=window.neovidaiPlan;renderEditor()}});
  observer.observe(panel,{attributes:true,attributeFilter:['hidden']});
})();
