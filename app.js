const form = document.querySelector('#videoForm');
const topic = document.querySelector('#topic');
const format = document.querySelector('#format');
const detailLevel = document.querySelector('#detailLevel');
const inputMode = document.querySelector('#inputMode');
const scriptInput = document.querySelector('#script');
const topicInputWrap = document.querySelector('#topicInputWrap');
const scriptInputWrap = document.querySelector('#scriptInputWrap');
const topicLabel = document.querySelector('#topicLabel');
const previewFormat = document.querySelector('#previewFormat');
const previewTitle = document.querySelector('#previewTitle');
const toast = document.querySelector('#toast');
const projectList = document.querySelector('#projectList');
const youtubeButton = document.querySelector('#youtubeButton');
const planPanel = document.querySelector('#planPanel');
const planTitle = document.querySelector('#planTitle');
const planHook = document.querySelector('#planHook');
const planDuration = document.querySelector('#planDuration');
const planVoice = document.querySelector('#planVoice');
const planMedia = document.querySelector('#planMedia');
const mediaSource = document.querySelector('#mediaSource');
const captionStyle = document.querySelector('#captionStyle');
const motionStyle = document.querySelector('#motionStyle');
const transitionStyle = document.querySelector('#transitionStyle');
const renderQuality = document.querySelector('#renderQuality');
const quotaNote = document.querySelector('#quotaNote');
['Random per scene'].forEach((label) => {
  const value = 'random';
  [motionStyle, transitionStyle].forEach((control) => {
    if (!control.querySelector(`option[value="${value}"]`)) control.add(new Option(label, value));
  });
});
const sceneList = document.querySelector('#sceneList');
const storyboardTools = document.querySelector('#storyboardTools');
const storyboardStrip = document.querySelector('#storyboardStrip');
const storyboardSummary = document.querySelector('#storyboardSummary');
const addSceneButton = document.querySelector('#addSceneButton');
storyboardTools.hidden = true;
const renderButton = document.querySelector('#renderButton');
const renderProgress = document.querySelector('#renderProgress');
const renderPercent = document.querySelector('#renderPercent');
const renderProgressBar = document.querySelector('#renderProgressBar');
const downloadLink = document.querySelector('#downloadLink');
const draftPreview = document.createElement('video');
draftPreview.className = 'draft-preview';
draftPreview.controls = true;
draftPreview.playsInline = true;
draftPreview.preload = 'metadata';
draftPreview.hidden = true;
downloadLink.insertAdjacentElement('beforebegin', draftPreview);
const uploadButton = document.querySelector('#uploadButton');
const cloudinaryLink = document.querySelector('#cloudinaryLink');
const youtubePublishPanel = document.querySelector('#youtubePublishPanel');
const youtubeChannelStatus = document.querySelector('#youtubeChannelStatus');
const youtubeTitle = document.querySelector('#youtubeTitle');
const youtubeDescription = document.querySelector('#youtubeDescription');
const youtubePrivacy = document.querySelector('#youtubePrivacy');
const publishYoutubeButton = document.querySelector('#publishYoutubeButton');
const youtubeVideoLink = document.querySelector('#youtubeVideoLink');
const mp4Link = document.createElement('a');
mp4Link.className = 'download-link';
mp4Link.target = '_blank';
mp4Link.rel = 'noreferrer';
mp4Link.textContent = 'Open MP4 version →';
mp4Link.hidden = true;
cloudinaryLink.insertAdjacentElement('afterend', mp4Link);
const mp4DownloadLink = document.createElement('a');
mp4DownloadLink.className = 'download-link';
mp4DownloadLink.download = 'neovidai-video.mp4';
mp4DownloadLink.textContent = 'Download MP4 ↓';
mp4DownloadLink.hidden = true;
mp4Link.insertAdjacentElement('afterend', mp4DownloadLink);

function toDownloadUrl(url) {
  return url ? url.replace('/video/upload/', '/video/upload/fl_attachment:neovidai-video/') : '';
}
const mediaGrid = document.querySelector('#mediaGrid');
const mediaNote = document.querySelector('#mediaNote');
const localMediaInput = document.querySelector('#localMedia');
const exportProjectsButton = document.querySelector('#exportProjectsButton');
const importProjectsButton = document.querySelector('#importProjectsButton');
const projectImportInput = document.querySelector('#projectImportInput');
const narrationSource = document.querySelector('#narrationSource');
const narrationAudio = document.querySelector('#narrationAudio');
const narrationUploadWrap = document.querySelector('#narrationUploadWrap');
const narrationAudioNote = document.querySelector('#narrationAudioNote');
const narrationPreview = document.querySelector('#narrationPreview');

const formatLabels = { short: '9:16', landscape: '16:9', square: '1:1' };
const voiceProfiles = {
  'Warm confident narrator': 'JBFqnCBsd6RMkjVDRZzb',
  'Clear conversational narrator': '21m00Tcm4TlvDq8ikWAM',
  'Energetic host': 'ErXwobaYiN019PkySvjV'
};
let toastTimer;
let currentPlan = null;
let draftUrl = null;
let draftBlob = null;
let sessionMedia = [];
let mediaRequestId = 0;
let isRendering = false;
let uploadedNarrationFile = null;
let uploadedNarrationUrl = null;
const projectStorageKey = 'neovidai-projects';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
}

function getSavedProjects() {
  try { return JSON.parse(localStorage.getItem(projectStorageKey) || '[]'); } catch { return []; }
}

function saveProjects(projects) {
  localStorage.setItem(projectStorageKey, JSON.stringify(projects.slice(0, 20)));
}

function projectBackup(project) {
  return {
    ...project,
    media: (project.media || []).filter((item) => !item.local && !item.generated).map((item) => ({ type: item.type, preview: item.preview, url: item.url, page: item.page, author: item.author }))
  };
}

function downloadTextFile(filename, content, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function saveProject(status = 'Plan ready') {
  if (!currentPlan) return;
  const projects = getSavedProjects();
  const existing = projects.find((project) => project.id === currentPlan.id);
  const project = { ...currentPlan, id: currentPlan.id || crypto.randomUUID(), topic: currentPlan.title || topic.value.trim(), sourceText: currentPlan.sourceText || topic.value.trim(), format: format.value, detailLevel: detailLevel.value, captionStyle: captionStyle.value, motionStyle: motionStyle.value, transitionStyle: transitionStyle.value, renderQuality: renderQuality.value, narrationSource: narrationSource.value, status, updatedAt: new Date().toISOString() };
  const persistedProject = { ...project, media: (project.media || []).filter((item) => !item.local && !item.generated) };
  currentPlan = project;
  inputMode.value = project.sourceMode || 'topic';
  updateInputMode();
  if (inputMode.value === 'script') scriptInput.value = project.sourceText || project.topic || '';
  const next = existing ? projects.map((item) => item.id === project.id ? persistedProject : item) : [persistedProject, ...projects];
  saveProjects(next);
  renderSavedProjects();
}

function renderSavedProjects() {
  projectList.querySelectorAll('[data-saved-project]').forEach((row) => row.remove());
  getSavedProjects().forEach((project, index) => {
    const row = document.createElement('div');
    row.className = 'table-row saved-project-row';
    row.dataset.savedProject = project.id;
    const date = new Date(project.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    row.innerHTML = `<span class="project-name"><span class="project-thumb thumb-one">${String(index + 1).padStart(2, '0')}</span><strong>${escapeHtml(project.topic || project.title || 'Untitled project')}</strong></span><span>${escapeHtml(formatLabels[project.format] || project.format || 'Short · 9:16')}</span><span>${date}</span><span class="project-actions"><span class="status-pill green">${escapeHtml(project.status || 'Plan ready')}</span><button type="button" data-project-action="duplicate">Copy</button><button type="button" data-project-action="delete">Delete</button></span>`;
    row.addEventListener('click', () => openSavedProject(project.id));
    row.querySelector('[data-project-action="duplicate"]').addEventListener('click', (event) => { event.stopPropagation(); duplicateProject(project.id); });
    row.querySelector('[data-project-action="delete"]').addEventListener('click', (event) => { event.stopPropagation(); deleteProject(project.id); });
    projectList.appendChild(row);
  });
}

exportProjectsButton.addEventListener('click', () => {
  const projects = getSavedProjects().map(projectBackup);
  if (!projects.length) return showToast('There are no saved projects to export yet.');
  downloadTextFile(`neovidai-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'NEOVIDAI', version: 1, exportedAt: new Date().toISOString(), projects }, null, 2));
  showToast(`${projects.length} project${projects.length === 1 ? '' : 's'} exported.`);
});

importProjectsButton.addEventListener('click', () => projectImportInput.click());
projectImportInput.addEventListener('change', async () => {
  const file = projectImportInput.files?.[0];
  projectImportInput.value = '';
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) return showToast('That backup is too large to import.');
  try {
    const data = JSON.parse(await file.text());
    const imported = Array.isArray(data) ? data : data.projects;
    if (!Array.isArray(imported) || !imported.length) throw new Error('The backup contains no projects.');
    const valid = imported.filter((project) => project && typeof project === 'object' && Array.isArray(project.scenes) && project.scenes.length && (project.title || project.topic)).map((project) => ({ ...projectBackup(project), id: project.id || crypto.randomUUID(), updatedAt: project.updatedAt || new Date().toISOString(), status: project.status || 'Plan ready' }));
    if (!valid.length) throw new Error('No valid projects were found in that backup.');
    const existing = getSavedProjects();
    const merged = [...valid, ...existing.filter((project) => !valid.some((item) => item.id === project.id))];
    saveProjects(merged);
    renderSavedProjects();
    showToast(`${valid.length} project${valid.length === 1 ? '' : 's'} imported.`);
  } catch (error) {
    showToast(error.message || 'Could not import that backup.');
  }
});

function duplicateProject(id) {
  const project = getSavedProjects().find((item) => item.id === id);
  if (!project) return;
  saveProjects([{ ...project, id: crypto.randomUUID(), topic: `${project.topic || project.title} copy`, status: 'Plan ready', updatedAt: new Date().toISOString() }, ...getSavedProjects()]);
  renderSavedProjects();
  showToast('Project duplicated.');
}

function deleteProject(id) {
  if (!window.confirm('Delete this saved project?')) return;
  saveProjects(getSavedProjects().filter((item) => item.id !== id));
  renderSavedProjects();
  showToast('Project deleted.');
}

function openSavedProject(id) {
  const project = getSavedProjects().find((item) => item.id === id);
  if (!project) return;
  currentPlan = project;
  inputMode.value = project.sourceMode || 'topic';
  updateInputMode();
  topic.value = inputMode.value === 'topic' ? project.sourceText || project.topic || '' : '';
  scriptInput.value = inputMode.value === 'script' ? project.sourceText || project.topic || '' : '';
  format.value = project.format || 'short';
  detailLevel.value = project.detailLevel || 'standard';
  if ([...mediaSource.options].some((option) => option.value === project.mediaSource)) mediaSource.value = project.mediaSource;
  narrationSource.value = project.narrationSource === 'upload' ? 'upload' : 'elevenlabs';
  narrationUploadWrap.hidden = narrationSource.value !== 'upload';
  narrationPreview.hidden = true;
  narrationPreview.removeAttribute('src');
  narrationAudioNote.textContent = narrationSource.value === 'upload' ? 'Choose the narration file again to render this project.' : 'Choose an MP3, WAV, M4A, or browser-supported audio file.';
  if ([...document.querySelector('#voice').options].some((option) => option.value === project.voice)) document.querySelector('#voice').value = project.voice;
  captionStyle.value = project.captionStyle || 'clean';
  motionStyle.value = project.motionStyle || 'zoom';
  transitionStyle.value = project.transitionStyle || 'fade';
  renderQuality.value = project.renderQuality || 'draft';
  updatePreview();
  planTitle.textContent = project.title;
  planHook.textContent = project.hook;
  planDuration.textContent = project.duration;
  planVoice.textContent = project.narrationSource === 'upload' ? 'Uploaded audio' : project.voice;
  planMedia.textContent = project.mediaSource;
  renderSceneEditor(project.scenes || []);
  updateQuotaNote();
  planPanel.hidden = false;
  cloudinaryLink.href = project.cloudinaryUrl || '';
  cloudinaryLink.hidden = !project.cloudinaryUrl;
  mp4Link.href = project.mp4Url || '';
  mp4Link.hidden = !project.mp4Url;
  mp4DownloadLink.href = toDownloadUrl(project.mp4Url);
  mp4DownloadLink.hidden = !project.mp4Url;
  youtubePublishPanel.hidden = !project.mp4Url;
  youtubeTitle.value = project.title || '';
  youtubeDescription.value = project.hook ? `${project.hook}\n\nCreated with NEOVIDAI.` : 'Created with NEOVIDAI.';
  youtubeVideoLink.href = project.youtubeUrl || '';
  youtubeVideoLink.hidden = !project.youtubeUrl;
  loadMedia(project.topic || project.title);
  showToast('Project reopened from your history.');
  planPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function renderSceneEditor(scenes) {
  sceneList.innerHTML = '';
  storyboardTools.hidden = !scenes.length;
  const totalWeight = scenes.reduce((sum, scene) => sum + (Number(scene.duration) || 1), 0);
  storyboardStrip.innerHTML = scenes.map((scene, index) => `<i title="Scene ${index + 1}" style="flex:${Number(scene.duration) || 1}"></i>`).join('');
  storyboardSummary.textContent = `${scenes.length} scene${scenes.length === 1 ? '' : 's'} · ${totalWeight} timing weight${totalWeight === 1 ? '' : 's'}`;
  scenes.forEach((scene, index) => {
    const article = document.createElement('article');
    article.className = 'scene-item scene-editor';
    const number = document.createElement('span');
    number.className = 'scene-number';
    number.textContent = `0${index + 1}`;
    const fields = document.createElement('div');
    fields.className = 'scene-fields';
    const mediaOptions = (currentPlan?.media || []).map((item, mediaIndex) => `<option value="${mediaIndex}">${item.type === 'video' ? 'Video' : 'Image'} ${mediaIndex + 1}${item.author ? ` · ${item.author}` : ''}</option>`).join('');
    const selectedMediaIndex = Number.isInteger(scene.mediaIndex) ? scene.mediaIndex : index % Math.max((currentPlan?.media || []).length, 1);
    const selectedMedia = currentPlan?.media?.[selectedMediaIndex];
    fields.innerHTML = `<div class="scene-thumbnail">${selectedMedia?.preview ? `<img src="${selectedMedia.preview}" alt="Scene ${index + 1} visual preview">` : '<span>Visual preview</span>'}</div><div class="scene-field-head"><span class="scene-time">SCENE ${index + 1}</span><span class="scene-actions"><button type="button" data-scene-action="up" ${index === 0 ? 'disabled' : ''}>↑</button><button type="button" data-scene-action="down" ${index === scenes.length - 1 ? 'disabled' : ''}>↓</button><button type="button" data-scene-action="delete" ${scenes.length === 1 ? 'disabled' : ''}>×</button></span></div><label>Visual reference<input data-scene-field="visual" value=""></label><label>Caption / narration<textarea data-scene-field="narration" rows="3"></textarea></label><label class="scene-duration">Timing (weight)<input data-scene-field="duration" type="number" min="1" max="120" step="1" value="${Number(scene.duration) || 1}"></label>${mediaOptions ? `<label>Scene media<select data-scene-field="media">${mediaOptions}</select></label>` : ''}`;
    fields.querySelector('[data-scene-field="visual"]').value = scene.visual || '';
    fields.querySelector('[data-scene-field="narration"]').value = scene.narration || '';
    const mediaSelect = fields.querySelector('[data-scene-field="media"]');
    if (mediaSelect) mediaSelect.value = scene.mediaIndex ?? (index % (currentPlan.media.length || 1));
    fields.querySelectorAll('[data-scene-field]').forEach((input) => {
      input.addEventListener('input', () => {
        const field = input.dataset.sceneField;
        currentPlan.scenes[index][field] = field === 'duration' ? Math.max(1, Number(input.value) || 1) : field === 'media' ? Number(input.value) : input.value;
        if (field === 'media') {
          const nextMedia = currentPlan.media?.[Number(input.value)];
          const thumbnail = fields.querySelector('.scene-thumbnail');
          thumbnail.innerHTML = nextMedia?.preview ? `<img src="${nextMedia.preview}" alt="Scene ${index + 1} visual preview">` : '<span>Visual preview</span>';
        }
        if (field === 'duration') {
          const weights = currentPlan.scenes.reduce((sum, item) => sum + (Number(item.duration) || 1), 0);
          storyboardSummary.textContent = `${currentPlan.scenes.length} scene${currentPlan.scenes.length === 1 ? '' : 's'} · ${weights} timing weight${weights === 1 ? '' : 's'}`;
          const segment = storyboardStrip.children[index];
          if (segment) segment.style.flex = String(currentPlan.scenes[index][field]);
        }
        if (field === 'narration' || field === 'duration') updateQuotaNote();
        if (field === 'narration') currentPlan.sourceScript = '';
        saveProject(currentPlan.status || 'Plan ready');
        markDraftStale();
      });
    });
    fields.querySelectorAll('[data-scene-action]').forEach((button) => button.addEventListener('click', () => {
      const action = button.dataset.sceneAction;
      if (action === 'delete' && scenes.length > 1) currentPlan.scenes.splice(index, 1);
      if (action === 'up' && index > 0) [currentPlan.scenes[index - 1], currentPlan.scenes[index]] = [currentPlan.scenes[index], currentPlan.scenes[index - 1]];
      if (action === 'down' && index < currentPlan.scenes.length - 1) [currentPlan.scenes[index + 1], currentPlan.scenes[index]] = [currentPlan.scenes[index], currentPlan.scenes[index + 1]];
      renderSceneEditor(currentPlan.scenes);
      saveProject(currentPlan.status || 'Plan ready');
      markDraftStale();
    }));
    article.append(number, fields);
    sceneList.appendChild(article);
  });
}

addSceneButton.addEventListener('click', () => {
  if (!currentPlan) return;
  currentPlan.scenes.push({ time: `Scene ${currentPlan.scenes.length + 1}`, visual: 'New visual reference', narration: 'Add narration for this scene.', duration: 1 });
  renderSceneEditor(currentPlan.scenes);
  saveProject(currentPlan.status || 'Plan ready');
  markDraftStale();
});

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3500);
}

function updateInputMode() {
  const scriptMode = inputMode.value === 'script';
  topicInputWrap.hidden = scriptMode;
  scriptInputWrap.hidden = !scriptMode;
  topicLabel.textContent = scriptMode ? 'Video script' : 'Video topic';
}

function markDraftStale() {
  if (!draftBlob) return;
  renderButton.disabled = false;
  renderButton.textContent = '↻ Re-render updated draft';
  uploadButton.hidden = true;
  cloudinaryLink.hidden = true;
  mp4Link.hidden = true;
  mp4DownloadLink.hidden = true;
  youtubePublishPanel.hidden = true;
  youtubeVideoLink.hidden = true;
}

function updatePreview() {
  previewFormat.textContent = formatLabels[format.value];
  const value = topic.value.trim();
  if (value) {
    const shortTitle = value.length > 43 ? `${value.slice(0, 40)}…` : value;
    previewTitle.innerHTML = shortTitle.replace(/\n/g, '<br />');
  } else {
    previewTitle.innerHTML = 'Your next story<br />starts here.';
  }
}

topic.addEventListener('input', updatePreview);
format.addEventListener('change', () => {
  updatePreview();
  markDraftStale();
});
captionStyle.addEventListener('change', () => {
  if (currentPlan) {
    currentPlan.captionStyle = captionStyle.value;
    saveProject(currentPlan.status || 'Plan ready');
    markDraftStale();
  }
});
[motionStyle, transitionStyle, renderQuality].forEach((control) => control.addEventListener('change', () => {
  if (currentPlan) {
    currentPlan[control.id] = control.value;
    saveProject(currentPlan.status || 'Plan ready');
    markDraftStale();
  }
}));

mediaSource.addEventListener('change', () => {
  if (!currentPlan) return;
  currentPlan.mediaSource = mediaSource.value;
  saveProject(currentPlan.status || 'Plan ready');
  markDraftStale();
  loadMedia(currentPlan.title || topic.value.trim());
});

narrationSource.addEventListener('change', () => {
  const usingUpload = narrationSource.value === 'upload';
  narrationUploadWrap.hidden = !usingUpload;
  if (usingUpload) {
    narrationAudioNote.textContent = uploadedNarrationFile ? `${uploadedNarrationFile.name} ready for rendering.` : 'Choose the narration file before rendering.';
  } else {
    narrationAudioNote.textContent = 'Choose an MP3, WAV, M4A, or browser-supported audio file.';
  }
  if (currentPlan) {
    currentPlan.narrationSource = narrationSource.value;
    saveProject(currentPlan.status || 'Plan ready');
    markDraftStale();
    updateQuotaNote();
  }
});

narrationAudio.addEventListener('change', () => {
  const file = narrationAudio.files?.[0];
  if (!file) return;
  if (file.size > 100 * 1024 * 1024) {
    narrationAudio.value = '';
    uploadedNarrationFile = null;
    narrationAudioNote.textContent = 'That audio file is larger than 100 MB.';
    showToast('Choose an audio file smaller than 100 MB.');
    return;
  }
  uploadedNarrationFile = file;
  if (uploadedNarrationUrl) URL.revokeObjectURL(uploadedNarrationUrl);
  uploadedNarrationUrl = URL.createObjectURL(file);
  narrationPreview.src = uploadedNarrationUrl;
  narrationPreview.hidden = false;
  narrationSource.value = 'upload';
  narrationUploadWrap.hidden = false;
  narrationAudioNote.textContent = `${file.name} ready · ${(file.size / 1024 / 1024).toFixed(1)} MB`;
  if (currentPlan) {
    currentPlan.narrationSource = 'upload';
    saveProject(currentPlan.status || 'Plan ready');
    markDraftStale();
  }
  showToast('Uploaded narration is ready to use.');
});

detailLevel.addEventListener('change', () => {
  if (currentPlan) {
    currentPlan.detailLevel = detailLevel.value;
    saveProject(currentPlan.status || 'Plan ready');
    markDraftStale();
  }
});

function updateQuotaNote() {
  const text = currentPlan?.sourceScript || (currentPlan?.scenes || []).map((scene) => scene.narration).join(' ');
  const usingUpload = narrationSource.value === 'upload';
  quotaNote.textContent = usingUpload ? (uploadedNarrationFile ? 'Uploaded narration will be used locally · ElevenLabs credits will not be used.' : 'Upload an audio file to use custom narration.') : (text.length > 2000 ? 'Long narration: ElevenLabs may require more credits than your remaining quota.' : 'Voice quota check ready.');
  quotaNote.classList.toggle('warning', !usingUpload && text.length > 2000);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const value = (inputMode.value === 'script' ? scriptInput.value : topic.value).trim();
  if (!value) {
    (inputMode.value === 'script' ? scriptInput : topic).focus();
    showToast(inputMode.value === 'script' ? 'Paste a script to get started.' : 'Give your video a topic to get started.');
    return;
  }

  const submitButton = form.querySelector('.primary-button');
  submitButton.disabled = true;
  submitButton.innerHTML = '<span>◌</span> Generating plan…';
  fetch('/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: value, script: inputMode.value === 'script' ? value : '', inputMode: inputMode.value, detailLevel: detailLevel.value, format: format.options[format.selectedIndex].text, voice: document.querySelector('#voice').value, mediaSource: mediaSource.value }) })
    .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Generation failed.'); return data; })
    .then((plan) => {
      currentPlan = { ...plan, id: crypto.randomUUID(), captionStyle: captionStyle.value, sourceText: value, sourceMode: inputMode.value, narrationSource: narrationSource.value };
      currentPlan.motionStyle = motionStyle.value;
      currentPlan.transitionStyle = transitionStyle.value;
      currentPlan.renderQuality = renderQuality.value;
      currentPlan.detailLevel = detailLevel.value;
      planTitle.textContent = plan.title;
      planHook.textContent = plan.hook;
      planDuration.textContent = plan.duration;
      planVoice.textContent = narrationSource.value === 'upload' ? 'Uploaded audio' : plan.voice;
      planMedia.textContent = plan.mediaSource;
      renderSceneEditor(currentPlan.scenes || []);
      updateQuotaNote();
      planPanel.hidden = false;
      loadMedia(plan.title || value.slice(0, 120));
      saveProject('Plan ready');
      showToast(plan.status === 'demo' ? 'Demo plan created. Add GEMINI_API_KEY for live generation.' : 'Your video plan is ready to review.');
      planPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    })
    .catch((error) => showToast(error.message))
    .finally(() => { submitButton.disabled = false; submitButton.innerHTML = '<span>✦</span> Generate video plan <span class="arrow">→</span>'; });
});

async function loadMedia(query) {
  const requestId = ++mediaRequestId;
  const planId = currentPlan?.id;
  mediaGrid.innerHTML = '<span class="media-loading">Finding visuals…</span>';
  try {
    if (mediaSource.value.startsWith('AI-generated')) {
      mediaNote.textContent = 'Generating custom FLUX visuals through Cloudflare…';
      const aspectRatio = format.value === 'landscape' ? '16:9' : format.value === 'square' ? '1:1' : '9:16';
      const generated = [];
      const failures = [];
      for (const scene of currentPlan.scenes || []) {
        try {
          const response = await fetch('/api/generate-image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aspectRatio, prompt: `Create a cinematic, realistic background image for a short-form video scene. No text, no captions, no logos. Story topic: ${currentPlan.title}. Scene visual: ${scene.visual}. Scene narration: ${scene.narration}. Match the requested scene exactly and keep the composition clear behind captions.` }) });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || 'Cloudflare image generation failed.');
          generated.push({ type: 'image', preview: data.dataUrl, url: data.dataUrl, page: '#', author: 'Cloudflare FLUX', generated: true });
        } catch (error) {
          failures.push(error.message || 'One AI visual failed.');
        }
      }
      if (!generated.length) throw new Error(failures[0] || 'No AI visuals could be generated. Check the Cloudflare Workers AI settings.');
      if (requestId !== mediaRequestId || currentPlan?.id !== planId) return;
      currentPlan.media = [...generated, ...sessionMedia];
      saveProject(currentPlan.status || 'Plan ready');
      renderSceneEditor(currentPlan.scenes || []);
      mediaNote.textContent = failures.length ? `FLUX visuals ready for ${generated.length}/${currentPlan.scenes.length} scenes. ${failures.length} scene${failures.length === 1 ? '' : 's'} will use the fallback background.` : 'FLUX-generated visuals are being used in the rendered scenes.';
      mediaGrid.innerHTML = generated.map((item) => `<a class="media-card" href="#" aria-label="AI-generated visual"><img src="${item.preview}" alt="AI-generated visual"><span>AI image</span></a>`).join('') || '<span class="media-loading">No generated visuals yet.</span>';
      return;
    }
    const response = await fetch(`/api/media?q=${encodeURIComponent(query)}`);
    const data = await response.json();
    if (requestId !== mediaRequestId || currentPlan?.id !== planId) return;
    currentPlan.media = [...(data.items || []), ...sessionMedia];
    saveProject(currentPlan.status || 'Plan ready');
    renderSceneEditor(currentPlan.scenes || []);
    mediaNote.textContent = data.source === 'pixabay' ? 'Pixabay visuals will be used automatically in the rendered scenes · attribution included' : 'Add PIXABAY_API_KEY in Vercel to search stock visuals.';
    mediaGrid.innerHTML = currentPlan.media.length ? currentPlan.media.map((item) => `<a class="media-card" href="${escapeHtml(item.url || item.page || '#')}" target="_blank" rel="noreferrer" download="neovidai-scene-${escapeHtml(item.type || 'image')}.jpg"><img src="${escapeHtml(item.preview || '')}" alt="${escapeHtml(item.author || 'Stock visual')}"><span>${item.generated ? 'AI image' : escapeHtml(item.type || 'image')}</span></a>`).join('') : '<span class="media-loading">No stock media found yet.</span>';
  } catch (error) {
    if (requestId !== mediaRequestId || currentPlan?.id !== planId) return;
    mediaNote.textContent = error.message || 'Visual search is unavailable right now.';
    mediaGrid.innerHTML = '<span class="media-loading">No visuals loaded. You can still render with the fallback background.</span>';
    showToast(mediaNote.textContent);
  }
}

document.querySelector('#newProjectButton').addEventListener('click', () => {
  sessionMedia.forEach((item) => URL.revokeObjectURL(item.url));
  sessionMedia = [];
  uploadedNarrationFile = null;
  if (uploadedNarrationUrl) URL.revokeObjectURL(uploadedNarrationUrl);
  uploadedNarrationUrl = null;
  currentPlan = null;
  draftBlob = null;
  if (draftUrl) URL.revokeObjectURL(draftUrl);
  draftUrl = null;
  topic.value = '';
  scriptInput.value = '';
  inputMode.value = 'topic';
  updateInputMode();
  localMediaInput.value = '';
  narrationAudio.value = '';
  narrationPreview.hidden = true;
  narrationPreview.removeAttribute('src');
  narrationSource.value = 'elevenlabs';
  narrationUploadWrap.hidden = true;
  narrationAudioNote.textContent = 'Choose an MP3, WAV, M4A, or browser-supported audio file.';
  captionStyle.value = 'clean';
  motionStyle.value = 'zoom';
  transitionStyle.value = 'fade';
  renderQuality.value = 'draft';
  detailLevel.value = 'standard';
  planPanel.hidden = true;
  draftPreview.hidden = true;
  downloadLink.hidden = true;
  uploadButton.hidden = true;
  cloudinaryLink.hidden = true;
  mp4Link.hidden = true;
  updatePreview();
  topic.focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

inputMode.addEventListener('change', updateInputMode);

localMediaInput.addEventListener('change', () => {
  sessionMedia.forEach((item) => URL.revokeObjectURL(item.url));
  sessionMedia = [...localMediaInput.files].map((file) => {
    const url = URL.createObjectURL(file);
    return { type: file.type.startsWith('video/') ? 'video' : 'image', preview: url, url, page: '#', author: 'Your upload', local: true };
  });
  if (currentPlan) loadMedia(topic.value.trim() || currentPlan.title);
});

youtubeButton.addEventListener('click', async () => {
  try {
    const response = await fetch('/api/youtube/status');
    const status = await response.json();
    if (status.connected) return showToast('YouTube is already connected.');
    window.location.href = '/api/auth/youtube';
  } catch {
    showToast('Start the NEOVIDAI server before connecting YouTube.');
  }
});

async function refreshYouTubeStatus() {
  try {
    const response = await fetch('/api/youtube/status');
    const status = await response.json();
    if (status.connected) {
      youtubeChannelStatus.textContent = `Connected: ${status.channel?.title || 'YouTube channel'}`;
      youtubeButton.textContent = '✓ YouTube connected';
      if (currentPlan?.mp4Url) youtubePublishPanel.hidden = false;
    } else {
      youtubeChannelStatus.textContent = 'Connect a channel to publish';
    }
  } catch {
    youtubeChannelStatus.textContent = 'YouTube connection unavailable';
  }
}

publishYoutubeButton.addEventListener('click', async () => {
  if (!currentPlan?.mp4Url) return showToast('Save the rendered video to Cloudinary first.');
  publishYoutubeButton.disabled = true;
  publishYoutubeButton.textContent = 'Publishing…';
  try {
    const response = await fetch('/api/youtube/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ videoUrl: currentPlan.mp4Url, title: youtubeTitle.value.trim() || currentPlan.title || 'NEOVIDAI video', description: youtubeDescription.value.trim(), privacyStatus: youtubePrivacy.value }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'YouTube upload failed.');
    currentPlan.youtubeUrl = data.url;
    saveProject('Published to YouTube');
    youtubeVideoLink.href = data.url;
    youtubeVideoLink.hidden = false;
    showToast('Video published to YouTube.');
  } catch (error) {
    showToast(error.message);
  } finally {
    publishYoutubeButton.disabled = false;
    publishYoutubeButton.textContent = '↗ Publish to YouTube';
  }
});

if (new URLSearchParams(window.location.search).get('youtube') === 'connected') showToast('YouTube connected successfully.');
refreshYouTubeStatus();

function wrapCanvasText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  words.forEach((word) => {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) { lines.push(line); line = word; } else line = next;
  });
  if (line) lines.push(line);
  return lines;
}

function loadRenderImage(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve({ kind: 'image', source: image });
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

function loadRenderMedia(item) {
  if (!item) return Promise.resolve(null);
  if (item.type !== 'video' || !item.url) return loadRenderImage(item.preview || item.url);
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.onloadeddata = () => {
      video.play().catch(() => {});
      resolve({ kind: 'video', source: video });
    };
    video.onerror = () => loadRenderImage(item.preview).then(resolve);
    video.src = item.url;
    video.load();
  });
}

function drawCoverMedia(ctx, media, width, height, offset = 0, progress = 0, motion = 'zoom') {
  if (!media?.source) return false;
  const source = media.source;
  const sourceWidth = source.videoWidth || source.naturalWidth || source.width;
  const sourceHeight = source.videoHeight || source.naturalHeight || source.height;
  if (!sourceWidth || !sourceHeight) return false;
  const motionScale = motion === 'zoom' ? 1 + progress * 0.08 : 1;
  const scale = Math.max(width / sourceWidth, height / sourceHeight) * motionScale;
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  const direction = motion === 'pan-left' ? -1 : motion === 'pan-right' ? 1 : 0;
  const x = (width - drawWidth) / 2 + offset + direction * progress * Math.max(0, drawWidth - width) * 0.45;
  const y = (height - drawHeight) / 2;
  ctx.drawImage(source, x, y, drawWidth, drawHeight);
  return true;
}

async function renderVisualDraft(plan) {
  if (!('MediaRecorder' in window)) throw new Error('This browser does not support video rendering.');
  if (!plan?.scenes?.length) throw new Error('No scenes are available to render. Generate or add at least one scene first.');
  const narration = plan.sourceMode === 'script' && plan.sourceScript ? plan.sourceScript : (plan.scenes || []).map((scene) => scene.narration).join(' ');
  if (!narration.trim()) throw new Error('Add narration to at least one scene before rendering.');
  const reportProgress = arguments[1] || (() => {});
  reportProgress(5);
  let audioBytes;
  if ((plan.narrationSource || narrationSource.value) === 'upload') {
    if (!uploadedNarrationFile) throw new Error('Upload a narration audio file before rendering.');
    audioBytes = await uploadedNarrationFile.arrayBuffer();
  } else {
    const voiceResponse = await fetch('/api/voice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: narration, voiceId: voiceProfiles[document.querySelector('#voice').value] }) });
    if (!voiceResponse.ok) { const error = await voiceResponse.json().catch(() => ({})); throw new Error(error.error || 'Voiceover generation failed.'); }
    audioBytes = await voiceResponse.arrayBuffer();
  }
  const audioContext = new AudioContext();
  const audioBuffer = await audioContext.decodeAudioData(audioBytes);
  reportProgress(15);
  const audioDestination = audioContext.createMediaStreamDestination();
  const audioSource = audioContext.createBufferSource();
  audioSource.buffer = audioBuffer;
  audioSource.connect(audioDestination);
  audioSource.connect(audioContext.destination);
  const canvas = document.createElement('canvas');
  const dimensions = plan.format === 'landscape' ? (plan.renderQuality === 'high' ? [1920, 1080] : [1280, 720]) : plan.format === 'square' ? (plan.renderQuality === 'high' ? [1440, 1440] : [1080, 1080]) : (plan.renderQuality === 'high' ? [1080, 1920] : [720, 1280]);
  canvas.width = dimensions[0]; canvas.height = dimensions[1];
  const ctx = canvas.getContext('2d');
  const videoStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([...videoStream.getVideoTracks(), ...audioDestination.stream.getAudioTracks()]);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus') ? 'video/webm;codecs=vp9,opus' : 'video/webm';
  const recorder = new MediaRecorder(combinedStream, { mimeType });
  const chunks = [];
  recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
  const finished = new Promise((resolve) => { recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' })); });
  recorder.start();
  audioSource.start();
  const scenes = plan.scenes || [];
  const media = (plan.media || []).filter((item) => item.preview || item.url);
  const motionChoices = ['zoom', 'pan-left', 'pan-right', 'static'];
  const transitionChoices = ['fade', 'cut', 'slide'];
  const sceneMotions = scenes.map(() => plan.motionStyle === 'random' ? motionChoices[Math.floor(Math.random() * motionChoices.length)] : (plan.motionStyle || 'zoom'));
  const sceneTransitions = scenes.map(() => plan.transitionStyle === 'random' ? transitionChoices[Math.floor(Math.random() * transitionChoices.length)] : (plan.transitionStyle || 'fade'));
  const sceneMedia = await Promise.all(scenes.map((_, index) => {
      const selectedIndex = Number.isInteger(scenes[index].mediaIndex) ? scenes[index].mediaIndex : index % Math.max(media.length, 1);
    const item = media.length ? media[selectedIndex % media.length] : null;
    return loadRenderMedia(item);
  }));
  reportProgress(20);
  const totalTiming = scenes.reduce((sum, scene) => sum + (Number(scene.duration) || 1), 0);
  const captionPresets = {
    clean: { font: '400 24px Arial', color: '#d6c1bc', shadow: 'rgba(0,0,0,.55)' },
    bold: { font: '800 29px Arial', color: '#ffffff', shadow: 'rgba(0,0,0,.9)' },
    minimal: { font: '400 20px Arial', color: '#ffffff', shadow: 'rgba(0,0,0,.35)' }
  };
  const captions = captionPresets[plan.captionStyle] || captionPresets.clean;
  for (let index = 0; index < scenes.length; index += 1) {
    const scene = scenes[index];
    const selectedIndex = Number.isInteger(scene.mediaIndex) ? scene.mediaIndex : index % Math.max(media.length, 1);
    const item = media.length ? media[selectedIndex % media.length] : null;
    const started = performance.now();
    const sceneLength = (audioBuffer.duration * 1000) * ((Number(scene.duration) || 1) / Math.max(totalTiming, 1));
    while (performance.now() - started < sceneLength) {
      const progress = Math.min((performance.now() - started) / sceneLength, 1);
      const hue = (index * 58 + progress * 25) % 360;
      const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      gradient.addColorStop(0, `hsl(${hue}, 35%, 13%)`);
      gradient.addColorStop(1, `hsl(${(hue + 45) % 360}, 42%, 24%)`);
      ctx.fillStyle = gradient; ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (sceneMedia[index]) {
        ctx.save();
        ctx.globalAlpha = 0.78;
        drawCoverMedia(ctx, sceneMedia[index], canvas.width, canvas.height, Math.sin(progress * Math.PI) * -18, progress, sceneMotions[index]);
        ctx.restore();
        const imageShade = ctx.createLinearGradient(0, 0, 0, canvas.height);
        imageShade.addColorStop(0, 'rgba(10, 8, 12, .34)');
        imageShade.addColorStop(.48, 'rgba(10, 8, 12, .56)');
        imageShade.addColorStop(1, 'rgba(10, 8, 12, .82)');
        ctx.fillStyle = imageShade;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      if (sceneTransitions[index] === 'fade' && progress < 0.12) {
        ctx.fillStyle = `rgba(5, 5, 8, ${Math.max(0, 0.72 - progress * 6)})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else if (sceneTransitions[index] === 'slide' && progress < 0.16) {
        ctx.fillStyle = `rgba(5, 5, 8, ${Math.max(0, 0.45 - progress * 2.8)})`;
        ctx.fillRect(0, 0, canvas.width * Math.max(0, 1 - progress * 6), canvas.height);
      }
      ctx.fillStyle = 'rgba(255, 112, 70, .15)'; ctx.beginPath(); ctx.arc(canvas.width * (.7 + progress * .05), canvas.height * .22, 180 + progress * 40, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff9a78'; ctx.font = '500 20px monospace'; ctx.fillText(`NEOVIDAI / 00${index + 1}`, 52, 82);
      ctx.fillStyle = '#f5f3ef'; ctx.font = '800 47px Arial';
      const titleY = Math.round(canvas.height * .38);
      const contentWidth = canvas.width - 104;
      const titleLines = wrapCanvasText(ctx, index === 0 ? plan.title : '', contentWidth);
      titleLines.slice(0, 4).forEach((line, lineIndex) => ctx.fillText(line, 52, titleY + lineIndex * 58));
      ctx.fillStyle = captions.color; ctx.font = captions.font; ctx.shadowColor = captions.shadow; ctx.shadowBlur = plan.captionStyle === 'bold' ? 8 : 4;
      const captionY = Math.min(canvas.height - 180, titleY + 270);
      wrapCanvasText(ctx, scene.narration, contentWidth).slice(0, 3).forEach((line, lineIndex) => ctx.fillText(line, 52, captionY + lineIndex * 34));
      ctx.shadowBlur = 0;
      const progressY = canvas.height - 95;
      const progressWidth = canvas.width - 104;
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(52, progressY, progressWidth, 3); ctx.fillStyle = '#ff7046'; ctx.fillRect(52, progressY, progressWidth * ((index + progress) / scenes.length), 3);
      ctx.fillStyle = '#aaa5aa'; ctx.font = '400 16px monospace'; ctx.fillText(`SCENE ${index + 1} / ${scenes.length}`, 52, canvas.height - 40);
      ctx.fillStyle = '#aaa5aa'; ctx.font = '400 13px monospace'; ctx.fillText(item?.generated ? 'VISUALS: FLUX AI' : item?.local ? 'VISUALS: YOUR UPLOAD' : item ? 'VISUALS: PIXABAY' : 'VISUALS: NEOVIDAI', 52, canvas.height - 65);
      await new Promise((resolve) => requestAnimationFrame(resolve));
      reportProgress(20 + Math.round(((index + progress) / Math.max(scenes.length, 1)) * 80));
    }
  }
  recorder.stop();
  const result = await finished;
  audioContext.close();
  return result;
}

renderButton.addEventListener('click', async () => {
  if (!currentPlan) return;
  isRendering = true;
  renderButton.disabled = true;
  renderButton.textContent = '◌ Rendering draft…';
  renderProgress.hidden = false;
  renderPercent.textContent = '0%';
  renderProgressBar.style.width = '0%';
  try {
    const blob = await renderVisualDraft(currentPlan, (percent) => {
      renderPercent.textContent = `${percent}%`;
      renderProgressBar.style.width = `${percent}%`;
      renderProgressBar.setAttribute('aria-valuenow', String(percent));
    });
    draftBlob = blob;
    if (draftUrl) URL.revokeObjectURL(draftUrl);
    draftUrl = URL.createObjectURL(blob);
    draftPreview.src = draftUrl;
    draftPreview.hidden = false;
    downloadLink.href = draftUrl;
    downloadLink.hidden = false;
    uploadButton.hidden = false;
    saveProject('Rendered');
    renderButton.disabled = false;
    renderButton.textContent = '✓ Draft rendered · Render again';
    renderPercent.textContent = '100%';
    renderProgressBar.style.width = '100%';
    showToast('Visual video draft rendered and ready to download.');
  } catch (error) {
    renderButton.disabled = false;
    renderButton.textContent = '▶ Render video with voice';
    renderProgress.hidden = true;
    showToast(error.message);
  } finally {
    isRendering = false;
  }
});

window.addEventListener('beforeunload', (event) => {
  if (!isRendering) return;
  event.preventDefault();
  event.returnValue = 'Your video is still rendering.';
});

uploadButton.addEventListener('click', async () => {
  if (!draftBlob) return;
  uploadButton.disabled = true;
  uploadButton.textContent = 'Uploading…';
  try {
    const signatureResponse = await fetch('/api/cloudinary');
    const signature = await signatureResponse.json();
    if (!signatureResponse.ok) throw new Error(signature.error || 'Cloudinary is not configured.');
    const body = new FormData();
    body.append('file', draftBlob, 'neovidai-video-draft.webm');
    body.append('api_key', signature.apiKey);
    body.append('timestamp', signature.timestamp);
    body.append('folder', signature.folder);
    body.append('signature', signature.signature);
    const response = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloudName}/video/upload`, { method: 'POST', body });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || 'Cloudinary upload failed.');
    cloudinaryLink.href = data.secure_url;
    cloudinaryLink.hidden = false;
    mp4Link.href = data.secure_url.replace('/video/upload/', '/video/upload/f_mp4/').replace(/\.[^/.]+$/, '.mp4');
    mp4Link.hidden = false;
    mp4DownloadLink.href = toDownloadUrl(mp4Link.href);
    mp4DownloadLink.hidden = false;
    currentPlan.cloudinaryUrl = data.secure_url;
    currentPlan.mp4Url = mp4Link.href;
    youtubeTitle.value = currentPlan.title || '';
    youtubeDescription.value = currentPlan.hook ? `${currentPlan.hook}\n\nCreated with NEOVIDAI.` : 'Created with NEOVIDAI.';
    youtubePublishPanel.hidden = false;
    uploadButton.textContent = '✓ Saved to Cloudinary';
    uploadButton.disabled = false;
    saveProject('Saved to Cloudinary');
    showToast('Video saved. Your MP4 version is ready from the link below.');
  } catch (error) {
    uploadButton.disabled = false;
    uploadButton.textContent = '☁ Save to Cloudinary';
    showToast(error.message);
  }
});

updatePreview();
renderSavedProjects();
