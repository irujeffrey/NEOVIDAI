function buildCompactSceneImagePrompt(plan, scene) {
  const text = (value, limit) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, limit);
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

const form = document.querySelector('#videoForm');
const topic = document.querySelector('#topic');
const inputMode = document.querySelector('#inputMode');
const scriptInput = document.querySelector('#script');
const scriptInputWrap = document.querySelector('#scriptInputWrap');
const audioInputWrap = document.querySelector('#audioInputWrap');
const audioSource = document.querySelector('#audioSource');
const audioSourceStatus = document.querySelector('#audioSourceStatus');
audioSource?.addEventListener('change', () => { if (audioSourceStatus) audioSourceStatus.textContent = audioSource.files?.[0] ? 'Audio selected. Click Generate video plan to transcribe it.' : ''; });
const topicInputWrap = document.querySelector('#topicInputWrap');
const topicLabel = document.querySelector('#topicLabel');
const detailLevel = document.querySelector('#detailLevel');
const format = document.querySelector('#format');
const previewFormat = document.querySelector('#previewFormat');
const previewTitle = document.querySelector('#previewTitle');
const toast = document.querySelector('#toast');
const projectList = document.querySelector('#projectList');
const youtubeButton = document.querySelector('#youtubeButton');
const accountButton = document.querySelector('#accountButton');
const authDialog = document.querySelector('#authDialog');
const authForm = document.querySelector('#authForm');
const authHelp = document.querySelector('#authHelp');
const authSubmit = document.querySelector('#authSubmit');
const closeAuth = document.querySelector('#closeAuth');
let currentUser = null;
let pendingAiMediaGeneration = false;
let currentProjectId = null;
let projectSavePromise = null;
const planPanel = document.querySelector('#planPanel');
const planTitle = document.querySelector('#planTitle');
const planHook = document.querySelector('#planHook');
const planDuration = document.querySelector('#planDuration');
const planVoice = document.querySelector('#planVoice');
const planMedia = document.querySelector('#planMedia');
const sceneList = document.querySelector('#sceneList');
const renderButton = document.querySelector('#renderButton');
const renderProgressPanel = document.createElement('section');
renderProgressPanel.id = 'renderProgressPanel';
renderProgressPanel.setAttribute('role', 'status');
renderProgressPanel.setAttribute('aria-live', 'polite');
renderProgressPanel.hidden = true;
renderProgressPanel.style.cssText = 'margin:10px 0;padding:12px;border:1px solid var(--line,#444);border-radius:10px;background:var(--panel,#17171c)';
renderProgressPanel.innerHTML = '<strong id="renderProgressLabel">Preparing render…</strong><progress id="renderProgressBar" max="100" value="0" style="display:block;width:100%;height:12px;margin:9px 0;accent-color:var(--accent,#ff8b69)"></progress><span id="renderProgressDetail" style="font-size:12px;opacity:.8"></span>';
renderButton?.insertAdjacentElement('afterend', renderProgressPanel);
const renderProgressBar = renderProgressPanel.querySelector('#renderProgressBar');
const renderProgressLabel = renderProgressPanel.querySelector('#renderProgressLabel');
const renderProgressDetail = renderProgressPanel.querySelector('#renderProgressDetail');
const cancelRenderButton = document.createElement('button');
cancelRenderButton.type = 'button'; cancelRenderButton.className = 'secondary-button'; cancelRenderButton.textContent = 'Cancel render'; cancelRenderButton.hidden = true;
renderButton?.insertAdjacentElement('afterend', cancelRenderButton);
let renderCancelRequested = false;
const renderHistory = document.querySelector('#renderHistory');
const renderHistoryList = document.querySelector('#renderHistoryList');
const downloadLink = document.querySelector('#downloadLink');
const thumbnailPreview = document.createElement('img');
thumbnailPreview.className = 'thumbnail-preview';
thumbnailPreview.alt = 'Professional 16:9 video thumbnail preview';
thumbnailPreview.hidden = true;
const thumbnailStudio = document.querySelector('#thumbnailStudio');
const thumbnailStudioPreview = document.querySelector('#thumbnailStudioPreview');
const thumbnailHeadline = document.querySelector('#thumbnailHeadline');
const thumbnailKicker = document.querySelector('#thumbnailKicker');
const thumbnailTheme = document.querySelector('#thumbnailTheme');
const regenerateThumbnailButton = document.querySelector('#regenerateThumbnail');
const generateThumbnailArtworkButton = document.querySelector('#generateThumbnailArtwork');
const thumbnailDownloadLink = document.querySelector('#thumbnailDownloadLink');
thumbnailDownloadLink.download = 'neovidai-thumbnail.png';
thumbnailDownloadLink.textContent = 'Download professional thumbnail (PNG)';
thumbnailDownloadLink.hidden = true;
thumbnailStudioPreview?.append(thumbnailPreview);
let thumbnailSourceBlob = null;
let thumbnailArtworkBlob = null;
let thumbnailArtworkBusy = false;
let thumbnailDesignBusy = false;
const draftPreview = document.createElement('video');
draftPreview.className = 'draft-preview';
draftPreview.controls = true;
draftPreview.playsInline = true;
draftPreview.preload = 'metadata';
draftPreview.hidden = true;
downloadLink.insertAdjacentElement('beforebegin', draftPreview);
const uploadButton = document.querySelector('#uploadButton');
const cloudinaryLink = document.querySelector('#cloudinaryLink');
const mp4Link = document.createElement('a');
mp4Link.className = 'download-link';
mp4Link.target = '_blank';
mp4Link.rel = 'noreferrer';
mp4Link.textContent = 'Download MP4 version →';
mp4Link.download = 'neovidai-video.mp4';
mp4Link.hidden = true;
cloudinaryLink.insertAdjacentElement('afterend', mp4Link);
const mediaGrid = document.querySelector('#mediaGrid');
const mediaNote = document.querySelector('#mediaNote');
const mediaSource = document.querySelector('#mediaSource');
const mediaSearch = document.querySelector('#mediaSearch');
const mediaSearchButton = document.querySelector('#mediaSearchButton');
let mediaRequestId = 0;
const publishPlatform = document.querySelector('#publishPlatform');
const publishTitle = document.querySelector('#publishTitle');
const publishDescription = document.querySelector('#publishDescription');
const publishHashtags = document.querySelector('#publishHashtags');
const publishTags = document.querySelector('#publishTags');
const generatePublishMetadataButton = document.querySelector('#generatePublishMetadata');
const youtubeCategory = document.querySelector('#youtubeCategory');
const youtubeCategoryHint = document.querySelector('#youtubeCategoryHint');
const youtubeMadeForKids = document.querySelector('#youtubeMadeForKids');
const youtubeSyntheticMedia = document.querySelector('#youtubeSyntheticMedia');
const youtubeLanguage = document.querySelector('#youtubeLanguage');
const youtubeUploadThumbnail = document.querySelector('#youtubeUploadThumbnail');
const youtubeCustomThumbnail = document.querySelector('#youtubeCustomThumbnail');
const downloadPublishPack = document.querySelector('#downloadPublishPack');
const publishStatus = document.querySelector('#publishStatus');
const youtubeChannelStatus = document.querySelector('#youtubeChannelStatus');
const youtubePrivacy = document.querySelector('#youtubePrivacy');
const youtubePublishMode = document.querySelector('#youtubePublishMode');
const youtubeScheduleWrap = document.querySelector('#youtubeScheduleWrap');
const youtubeScheduleAt = document.querySelector('#youtubeScheduleAt');
const publishYoutubeButton = document.querySelector('#publishYoutubeButton');
const youtubeVideoLink = document.querySelector('#youtubeVideoLink');
const publishingHistoryPanel = document.querySelector('#publishingHistoryPanel');
const publishingHistoryList = document.querySelector('#publishingHistoryList');
const mediaLibraryGrid = document.querySelector('#mediaLibraryGrid');
const mediaLibrarySearch = document.querySelector('#mediaLibrarySearch');
const projectStatusFilter = document.querySelector('#projectStatusFilter');
const projectSort = document.querySelector('#projectSort');
const saveProjectTemplateButton = document.querySelector('#saveProjectTemplate');
const applyProjectTemplateButton = document.querySelector('#applyProjectTemplate');
const projectTemplateSelect = document.querySelector('#projectTemplateSelect');
const projectTemplateStatus = document.querySelector('#projectTemplateStatus');
let youtubeConnected = false;
const projectFilters = { query: '', status: 'all', sort: 'updated_desc' };
const exportLocalBackupButton = document.querySelector('#exportLocalBackup');
const importLocalBackupButton = document.querySelector('#importLocalBackupButton');
const importLocalBackupFile = document.querySelector('#importLocalBackupFile');

const formatLabels = { short: '9:16', landscape: '16:9', square: '1:1' };

let localProjectDbPromise = null;
function openLocalProjectDb() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('This browser does not support local project storage.'));
  if (!localProjectDbPromise) {
    localProjectDbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open('neovidai-personal-workspace', 2);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('media')) db.createObjectStore('media', { keyPath: 'projectId' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Could not open local project storage.'));
    });
  }
  return localProjectDbPromise;
}

async function getLocalProjects() {
  const db = await openLocalProjectDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction('projects', 'readonly').objectStore('projects').getAll();
    request.onsuccess = () => resolve((request.result || []).sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at))));
    request.onerror = () => reject(request.error || new Error('Could not load local projects.'));
  });
}

async function getLocalProject(id) {
  const db = await openLocalProjectDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction('projects', 'readonly').objectStore('projects').get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error('Could not find the local project.'));
  });
}

function restoreLocalMediaItems(items) {
  return (Array.isArray(items) ? items : []).map((item) => {
    if (!item?.localBlob || typeof URL.createObjectURL !== 'function') return item;
    const url = URL.createObjectURL(item.localBlob);
    return { ...item, preview: url, url };
  });
}

function restoreLocalAudioTrack(track) {
  if (!track?.localBlob || typeof URL.createObjectURL !== 'function') return null;
  return { url: URL.createObjectURL(track.localBlob), name: track.name || 'Saved audio', type: track.type || track.localBlob.type };
}

async function getLocalMedia(projectId) {
  const db = await openLocalProjectDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction('media', 'readonly').objectStore('media').get(projectId);
    request.onsuccess = () => {
      const record = request.result || {};
      const items = restoreLocalMediaItems(record.items || []);
      items.voiceoverAudio = restoreLocalAudioTrack(record.audio?.voiceoverAudio);
      items.backgroundMusicAudio = restoreLocalAudioTrack(record.audio?.backgroundMusicAudio);
      resolve(items);
    };
    request.onerror = () => reject(request.error || new Error('Could not load saved project visuals.'));
  });
}

async function putLocalMedia(projectId, items, audio = {}) {
  if (!projectId || !Array.isArray(items)) return;
  const db = await openLocalProjectDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('media', 'readwrite');
    transaction.objectStore('media').put({ projectId, items, audio, updated_at: new Date().toISOString() });
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error('Could not save project visuals in this browser.'));
    transaction.onabort = () => reject(transaction.error || new Error('Project visual save was cancelled.'));
  });
}

async function serializeLocalMediaItem(item) {
  if (!item || typeof item !== 'object') return null;
  const localUrl = [item.preview, item.url].find((value) => typeof value === 'string' && value.startsWith('blob:'));
  if (localUrl) {
    const response = await fetch(localUrl);
    if (!response.ok) throw new Error('A local visual could not be read for saving.');
    const blob = await response.blob();
    if (!/^image\//i.test(blob.type) && !/^video\//i.test(blob.type)) return null;
    if (blob.size > 25 * 1024 * 1024) throw new Error('A local visual is larger than the 25 MB per-file storage limit.');
    return {
      type: typeof item.type === 'string' ? item.type.slice(0, 20) : (blob.type.startsWith('video/') ? 'video' : 'image'),
      preview: '', url: '', page: '#',
      author: typeof item.author === 'string' ? item.author.slice(0, 80) : 'Local upload',
      generated: false, localBlob: blob
    };
  }
  return sanitizeBackupMedia([item])[0] || null;
}

async function serializeLocalAudioTrack(track) {
  if (!track || typeof track !== 'object') return null;
  const localUrl = typeof track.url === 'string' && track.url.startsWith('blob:') ? track.url : null;
  if (!localUrl) return null;
  const response = await fetch(localUrl);
  if (!response.ok) throw new Error('An audio track could not be read for saving.');
  const blob = await response.blob();
  if (!blob.type.startsWith('audio/')) throw new Error('A saved audio track has an unsupported file type.');
  if (blob.size > 25 * 1024 * 1024) throw new Error('An audio track is larger than the 25 MB per-file storage limit.');
  return { name: typeof track.name === 'string' ? track.name.slice(0, 180) : 'Saved audio', type: blob.type, localBlob: blob };
}

async function cacheProjectMedia(projectId, items, audioTracks = {}) {
  try {
    const storedItems = (await Promise.all((Array.isArray(items) ? items : []).slice(0, 40).map(serializeLocalMediaItem))).filter(Boolean);
    const audio = {
      voiceoverAudio: await serializeLocalAudioTrack(audioTracks.voiceoverAudio),
      backgroundMusicAudio: await serializeLocalAudioTrack(audioTracks.backgroundMusicAudio)
    };
    if (storedItems.length || !items?.length || audio.voiceoverAudio || audio.backgroundMusicAudio) {
      await putLocalMedia(projectId, storedItems, audio);
    }
    return true;
  } catch (error) {
    if (mediaNote) mediaNote.textContent = 'Your project was saved, but this browser could not cache its media: ' + error.message;
    return false;
  }
}

async function deleteLocalMedia(projectId) {
  if (!projectId) return;
  const db = await openLocalProjectDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('media', 'readwrite');
    transaction.objectStore('media').delete(projectId);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error('Could not remove saved project visuals.'));
  });
}

async function putLocalProject(project) {
  const db = await openLocalProjectDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('projects', 'readwrite');
    transaction.objectStore('projects').put(project);
    transaction.oncomplete = () => resolve(project);
    transaction.onerror = () => reject(transaction.error || new Error('Could not save the local project.'));
    transaction.onabort = () => reject(transaction.error || new Error('Local project save was cancelled.'));
  });
}

async function deleteLocalProject(id) {
  const db = await openLocalProjectDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['projects', 'media'], 'readwrite');
    transaction.objectStore('projects').delete(id);
    transaction.objectStore('media').delete(id);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error('Could not delete the local project.'));
  });
}

function makeSafeProjectPlan(plan) {
  const safePlan = { ...plan };
  delete safePlan.media;
  delete safePlan.voiceoverAudio;
  delete safePlan.backgroundMusicAudio;
  if (Array.isArray(safePlan.scenes)) {
    safePlan.scenes = safePlan.scenes.map((scene) => {
      const safeScene = { ...scene };
      delete safeScene.mediaIndex;
      return safeScene;
    });
  }
  return safePlan;
}

async function saveLocalProject(plan, title) {
  const existing = currentProjectId ? await getLocalProject(currentProjectId) : null;
  const now = new Date().toISOString();
  const project = {
    id: existing?.id || (crypto.randomUUID ? crypto.randomUUID() : 'local-' + Date.now() + '-' + Math.random().toString(16).slice(2)),
    title: (title || plan.title || 'Untitled project').slice(0, 180),
    format: format.value,
    status: 'script_ready',
    plan: makeSafeProjectPlan(plan),
    created_at: existing?.created_at || now,
    updated_at: now
  };
  await putLocalProject(project);
  if (Array.isArray(plan.media) || plan.voiceoverAudio || plan.backgroundMusicAudio) {
    await cacheProjectMedia(project.id, plan.media || [], { voiceoverAudio: plan.voiceoverAudio, backgroundMusicAudio: plan.backgroundMusicAudio });
  }
  currentProjectId = project.id;
  await loadProjects();
  return project;
}

function sanitizeBackupMedia(items) {
  if (!Array.isArray(items)) return [];
  return items.slice(0, 40).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    if (item.generated === true) {
      if (typeof item.preview !== 'string' || !/^data:image\/(?:jpeg|png|webp);base64,/i.test(item.preview) || item.preview.length > 8 * 1024 * 1024) return [];
      return [{ type: 'image', preview: item.preview, url: item.preview, page: '#', author: 'Cloudflare FLUX', generated: true }];
    }
    const preview = safeHttpsUrl(item.preview);
    const page = safeHttpsUrl(item.page);
    if (!preview || !page) return [];
    return [{
      type: typeof item.type === 'string' ? item.type.slice(0, 20) : 'media',
      preview,
      url: safeHttpsUrl(item.url) || preview,
      page,
      author: typeof item.author === 'string' ? item.author.slice(0, 80) : '',
      generated: false
    }];
  });
}

function safeHttpsUrl(value) {
  try { const parsed = new URL(value); return parsed.protocol === 'https:' ? parsed.href : ''; }
  catch { return ''; }
}
let toastTimer;
let currentPlan = null;
let publishingSaveQueue = Promise.resolve();
let draftUrl = null;
let thumbnailUrl = null;
let draftBlob = null;

function clearThumbnail() {
  if (thumbnailUrl) URL.revokeObjectURL(thumbnailUrl);
  thumbnailUrl = null;
  thumbnailSourceBlob = null;
  thumbnailArtworkBlob = null;
  thumbnailPreview.hidden = true;
  thumbnailDownloadLink.hidden = true;
  if (thumbnailStudio) thumbnailStudio.hidden = true;
  thumbnailPreview.removeAttribute('src');
  thumbnailDownloadLink.removeAttribute('href');
}

function buildThumbnailArtworkPrompt(plan) {
  const clean = (value, limit) => String(value || '').replace(/\\s+/g, ' ').trim().slice(0, limit);
  const scenes = Array.isArray(plan?.scenes) ? plan.scenes : [];
  const story = scenes.slice(0, 5).map(scene => clean(scene?.visualPrompt || scene?.visual || scene?.narration, 220)).filter(Boolean).join('; ');
  const narration = scenes.slice(0, 4).map(scene => clean(scene?.narration, 160)).filter(Boolean).join(' ');
  const parts = [
    'Create a premium, original YouTube thumbnail key-art image for a cinematic video. Landscape 16:9 composition, photorealistic, highly detailed, professional movie-poster art direction, dramatic lighting, clear visual hierarchy, one instantly readable focal subject, rich depth and atmosphere.',
    'Video title and subject: ' + clean(plan?.title, 180),
    'Story hook: ' + clean(plan?.hook, 240),
    'Story summary: ' + clean(plan?.sourceText || plan?.sourceScript || narration, 650),
    'Visual story cues: ' + story.slice(0, 650),
    'Style direction: ' + clean(plan?.creativeDirection || plan?.visualBible?.style || 'Hollywood cinematic realism', 140),
    'Palette: ' + clean(plan?.visualBible?.palette || 'cinematic deep shadows with controlled warm highlights', 120),
    'Create a fresh scene that symbolizes the story; do not reproduce a frame, screenshot, collage, storyboard, or contact sheet. No words, letters, captions, typography, logos, watermarks, borders, UI, or fake text. Leave uncluttered negative space on the left for a headline overlay. Do not invent recognizable real people or celebrities.'
  ];
  return parts.join(' ').slice(0, 1850);
}

async function generateOriginalThumbnailArtwork() {
  if (!currentPlan || thumbnailArtworkBusy || !thumbnailSourceBlob) return;
  thumbnailArtworkBusy = true;
  if (generateThumbnailArtworkButton) {
    generateThumbnailArtworkButton.disabled = true;
    generateThumbnailArtworkButton.textContent = 'Creating original artwork…';
  }
  try {
    const response = await fetch('/api/generate-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aspectRatio: '16:9', prompt: buildThumbnailArtworkPrompt(currentPlan) })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Original thumbnail artwork could not be generated.');
    if (typeof data.dataUrl !== 'string' || !data.dataUrl.startsWith('data:image/')) throw new Error('The image provider returned an invalid thumbnail artwork file.');
    const artworkResponse = await fetch(data.dataUrl);
    if (!artworkResponse.ok) throw new Error('The generated thumbnail artwork could not be loaded.');
    thumbnailArtworkBlob = await artworkResponse.blob();
    if (!thumbnailArtworkBlob.type.startsWith('image/')) throw new Error('The generated thumbnail artwork is not a valid image.');
    await refreshProfessionalThumbnail();
    showToast('Original thumbnail artwork created.');
  } catch (error) {
    showToast(error.message || 'Original thumbnail artwork generation failed.');
  } finally {
    thumbnailArtworkBusy = false;
    if (generateThumbnailArtworkButton) {
      generateThumbnailArtworkButton.disabled = false;
      generateThumbnailArtworkButton.textContent = '✦ Generate original AI artwork';
    }
  }
}

async function refreshProfessionalThumbnail() {
  if (!thumbnailSourceBlob || !window.NEOVIDAIThumbnailStudio || thumbnailDesignBusy) return;
  thumbnailDesignBusy = true;
  if (regenerateThumbnailButton) { regenerateThumbnailButton.disabled = true; regenerateThumbnailButton.textContent = 'Designing thumbnail…'; }
  try {
    const blob = await window.NEOVIDAIThumbnailStudio.createThumbnail({
      imageBlob: thumbnailSourceBlob,
      artworkBlob: thumbnailArtworkBlob,
      title: thumbnailHeadline?.value || currentPlan?.title || planTitle?.textContent || 'A story worth watching',
      kicker: thumbnailKicker?.value || '',
      theme: thumbnailTheme?.value || 'cinematic'
    });
    if (thumbnailUrl) URL.revokeObjectURL(thumbnailUrl);
    thumbnailUrl = URL.createObjectURL(blob);
    thumbnailPreview.src = thumbnailUrl;
    thumbnailPreview.hidden = false;
    thumbnailDownloadLink.href = thumbnailUrl;
    thumbnailDownloadLink.hidden = false;
    thumbnailStudio.hidden = false;
  } catch (error) {
    showToast(error.message || 'Thumbnail design failed.');
  } finally {
    thumbnailDesignBusy = false;
    if (regenerateThumbnailButton) { regenerateThumbnailButton.disabled = false; regenerateThumbnailButton.textContent = '✦ Update thumbnail design'; }
  }
}

function clearRenderedDraft() {
  draftBlob = null;
  if (draftUrl) URL.revokeObjectURL(draftUrl);
  draftUrl = null;
  draftPreview.pause();
  draftPreview.removeAttribute('src');
  draftPreview.load();
  draftPreview.hidden = true;
  downloadLink.hidden = true;
  clearThumbnail();
  uploadButton.hidden = true;
  cloudinaryLink.hidden = true;
  mp4Link.hidden = true;
}

function generateVideoPublishingMetadata(plan) {
  const scenes = Array.isArray(plan?.scenes) ? plan.scenes : [];
  const source = [plan?.title, plan?.hook, plan?.sourceText, plan?.sourceScript, ...scenes.flatMap(scene => [scene?.visual, scene?.visualPrompt, scene?.narration])]
    .filter(value => typeof value === 'string').join(' ');
  const words = source.toLowerCase().match(/[a-z0-9][a-z0-9'-]{2,}/g) || [];
  const stop = new Set('the and for with that this from your you are was were has have had its into about after before then than them they their there here what when where which while will would could should can may might not but all any each how why who our out use using used video scene story make made more most some such just very over under also through between'.split(' '));
  const counts = new Map();
  for (const word of words) if (!stop.has(word) && !/^\d+$/.test(word)) counts.set(word, (counts.get(word) || 0) + 1);
  const keywords = [...counts].sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0])).map(([word]) => word).slice(0, 12);
  const title = String(plan?.title || plan?.sourceText || 'NEOVIDAI video').replace(/\s+/g, ' ').trim().slice(0, 100);
  const hook = String(plan?.hook || '').trim();
  const summary = scenes.map(scene => String(scene?.narration || scene?.visual || '').trim()).filter(Boolean).slice(0, 4).join(' ');
  const descriptionParts = [hook, summary && summary !== hook ? summary : '', keywords.length ? 'Topics: ' + keywords.slice(0, 6).join(', ') + '.' : '', 'Created with NEOVIDAI.'];
  const hashtags = [...new Set(['#NEOVIDAI', ...keywords.slice(0, 5).map(word => '#' + word.replace(/[^a-z0-9]/g, ''))])].join(' ');
  return { title, description: descriptionParts.filter(Boolean).join('\n\n').slice(0, 5000), hashtags, tags: keywords.slice(0, 12).join(', ') };
}

function getPublishingMetadata(plan) {
  const saved = plan?.publishing || {};
  const generated = generateVideoPublishingMetadata(plan || {});
  return {
    platform: ['youtube', 'tiktok', 'instagram', 'facebook'].includes(saved.platform) ? saved.platform : 'youtube',
    title: typeof saved.title === 'string' ? saved.title : generated.title,
    description: typeof saved.description === 'string' ? saved.description : generated.description,
    hashtags: typeof saved.hashtags === 'string' ? saved.hashtags : generated.hashtags,
    tags: typeof saved.tags === 'string' ? saved.tags : generated.tags
  };
}

function updatePublishingPlatformUI() {
  const platform = publishPlatform?.value || 'youtube';
  const note = document.getElementById('platformCapabilityNote');
  const youtubeControls = document.getElementById('youtubePublishingActions');
  if (youtubeControls) youtubeControls.hidden = platform !== 'youtube';
  if (note) {
    const messages = {
      youtube: 'YouTube direct publishing and scheduling are available after a rendered MP4 is saved to Cloudinary. Upload still requires your confirmation.',
      tiktok: 'TikTok is not connected for direct publishing. You can prepare and download the title, caption and hashtags package here.',
      instagram: 'Instagram Reels is not connected for direct publishing. You can prepare and download the title, caption and hashtags package here.',
      facebook: 'Facebook direct publishing is not connected. You can prepare and download the title, caption and hashtags package here.'
    };
    note.textContent = messages[platform] || messages.youtube;
  }
  if (publishYoutubeButton) publishYoutubeButton.disabled = platform !== 'youtube' || !youtubeConnected || !((window.neovidaiPlan || currentPlan)?.mp4Url);
}

function renderPublishingPanel(plan) {
  if (!publishPlatform || !publishTitle || !publishDescription || !publishHashtags || !downloadPublishPack) return;
  if (generatePublishMetadataButton) generatePublishMetadataButton.disabled = !plan;
  if (!plan) {
    publishPlatform.value = 'youtube';
    publishTitle.value = '';
    publishDescription.value = '';
    publishHashtags.value = '';
    if (publishTags) publishTags.value = '';
    downloadPublishPack.disabled = true;
    publishStatus.textContent = 'Generate or open a project to prepare its publishing details.';
    renderPublishingHistory(null);
    updatePublishingPlatformUI();
    return;
  }
  const category = window.NEOVIDAIYouTubeCategory?.chooseYouTubeCategory(plan) || { id: '24', name: 'Entertainment' };
  if (youtubeCategory) youtubeCategory.value = category.id;
  if (youtubeCategoryHint) youtubeCategoryHint.textContent = 'Automatically selected: ' + category.name + '. You can change it before publishing.';
  const metadata = getPublishingMetadata(plan);
  publishPlatform.value = metadata.platform;
  publishTitle.value = metadata.title;
  publishDescription.value = metadata.description;
  publishHashtags.value = metadata.hashtags;
  if (publishTags) publishTags.value = metadata.tags;
  downloadPublishPack.disabled = false;
  publishStatus.textContent = 'Publishing details are ready to edit. Download a package when you are satisfied.';
  renderPublishingHistory(plan);
  updatePublishingPlatformUI();
}

function renderPublishingHistory(plan) {
  if (!publishingHistoryPanel || !publishingHistoryList) return;
  const history = Array.isArray(plan?.publishingHistory) ? plan.publishingHistory : [];
  publishingHistoryPanel.hidden = history.length === 0;
  publishingHistoryList.replaceChildren();
  history.slice(0, 12).forEach((entry) => {
    const row = document.createElement('div'); row.className = 'publishing-history-item';
    const label = document.createElement('strong'); label.textContent = (entry.platform || 'YouTube') + ' · ' + (entry.visibility || 'private');
    const detail = document.createElement('small'); detail.textContent = (entry.scheduledAt ? 'Scheduled for ' + new Date(entry.scheduledAt).toLocaleString() + ' · added ' : '') + new Date(entry.at).toLocaleString() + (entry.title ? ' · ' + entry.title : '');
    row.append(label, detail);
    if (entry.url) { const link = document.createElement('a'); link.href = entry.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = 'Open video'; row.append(link); }
    publishingHistoryList.append(row);
  });
}

function readProjectTemplates() {
  try { const parsed = JSON.parse(localStorage.getItem('neovidai-project-templates') || '[]'); return Array.isArray(parsed) ? parsed : []; } catch { return []; }
}
function writeProjectTemplates(items) { localStorage.setItem('neovidai-project-templates', JSON.stringify(items.slice(0, 20))); }
function refreshProjectTemplateSelect() {
  if (!projectTemplateSelect) return;
  projectTemplateSelect.replaceChildren(new Option('Choose a saved project template', ''));
  readProjectTemplates().forEach((item, index) => projectTemplateSelect.add(new Option(item.name || 'Template ' + (index + 1), String(index))));
}
function cloneTemplatePlan(plan, title) {
  const copy = JSON.parse(JSON.stringify(makeSafeProjectPlan(plan || {})));
  copy.title = title; delete copy.id; delete copy.youtubeUrl; delete copy.youtubeVideoId; delete copy.mp4Url; delete copy.renderHistory; delete copy.publishingHistory; copy.status = 'draft';
  return copy;
}
saveProjectTemplateButton?.addEventListener('click', () => {
  const active = window.neovidaiPlan || currentPlan;
  if (!active) { if (projectTemplateStatus) projectTemplateStatus.textContent = 'Generate or open a project first.'; return; }
  const name = (active.title || 'Untitled project').trim().slice(0, 120);
  const items = readProjectTemplates().filter((item) => item.name !== name);
  items.unshift({ name, plan: makeSafeProjectPlan(active), createdAt: new Date().toISOString() }); writeProjectTemplates(items); refreshProjectTemplateSelect();
  if (projectTemplateStatus) projectTemplateStatus.textContent = 'Project template saved in this browser.';
});
applyProjectTemplateButton?.addEventListener('click', async () => {
  const item = readProjectTemplates()[Number(projectTemplateSelect?.value)];
  if (!item) return;
  currentProjectId = null; currentPlan = cloneTemplatePlan(item.plan, item.name + ' copy'); window.neovidaiPlan = currentPlan; renderPlan(currentPlan);
  await window.neovidaiSaveCurrentPlan?.(currentPlan); showToast('Project template applied.');
});

async function loadMediaLibrary() {
  if (!mediaLibraryGrid) return;
  try {
    const projects = await getLocalProjects(); const entries = [];
    for (const project of projects) { const items = await getLocalMedia(project.id).catch(() => []); items.forEach((item) => entries.push({ ...item, projectTitle: project.title })); }
    const query = (mediaLibrarySearch?.value || '').trim().toLowerCase();
    const filtered = entries.filter((item) => !query || [item.type, item.author, item.projectTitle].join(' ').toLowerCase().includes(query));
    mediaLibraryGrid.replaceChildren();
    if (!filtered.length) { const empty = document.createElement('p'); empty.className = 'muted small'; empty.textContent = 'No saved generated or stock visuals match this search.'; mediaLibraryGrid.append(empty); return; }
    filtered.slice(0, 100).forEach((item) => { const card = document.createElement('article'); card.className = 'media-library-card'; const src = item.preview || item.url; if (src) { const preview = document.createElement(item.type === 'video' ? 'video' : 'img'); preview.src = src; preview.alt = item.author || 'Saved visual'; if (item.type === 'video') { preview.controls = true; preview.muted = true; preview.playsInline = true; } card.append(preview); } const text = document.createElement('small'); text.textContent = (item.type || 'media') + ' · ' + (item.author || 'Saved') + ' · ' + (item.projectTitle || 'Project'); const use = document.createElement('button'); use.type = 'button'; use.className = 'secondary-button'; use.textContent = 'Use in current project'; use.addEventListener('click', () => { if (!currentPlan) { showToast('Open or generate a project first.'); return; } const next = { ...currentPlan, media: [...(currentPlan.media || []), { ...item }] }; currentPlan = next; window.neovidaiPlan = next; window.dispatchEvent(new CustomEvent('neovidai:media-ready', { detail: { items: next.media } })); window.neovidaiSaveCurrentPlan?.(next); showToast('Visual added to the current project.'); }); card.append(text, use); mediaLibraryGrid.append(card); });
  } catch (error) { mediaLibraryGrid.textContent = 'Media library unavailable: ' + error.message; }
}
mediaLibrarySearch?.addEventListener('input', loadMediaLibrary);
document.querySelector('#refreshMediaLibrary')?.addEventListener('click', loadMediaLibrary);

function savePublishingMetadata() {
  if (!currentPlan) return;
  const active = window.neovidaiPlan || currentPlan;
  const next = {
    ...active,
    publishing: {
      platform: publishPlatform.value,
      title: publishTitle.value.trim(),
      description: publishDescription.value.trim(),
      hashtags: publishHashtags.value.trim(),
      tags: publishTags?.value.trim() || ''
    }
  };
  currentPlan = next;
  window.neovidaiPlan = next;
  window.dispatchEvent(new CustomEvent('neovidai:plan-updated', { detail: { plan: next, source: 'publishing' } }));
  publishStatus.textContent = 'Publishing details updated in this editor…';
  if (window.neovidaiSaveCurrentPlan) {
    publishingSaveQueue = publishingSaveQueue
      .catch(() => false)
      .then(() => window.neovidaiSaveCurrentPlan(next))
      .then((saved) => {
        publishStatus.textContent = saved
          ? 'Publishing details saved to your private project.'
          : 'Publishing details are active here, but local saving is unavailable in this browser.';
      })
      .catch((error) => {
        publishStatus.textContent = 'Details updated, but saving failed: ' + error.message;
      });
    window.neovidaiPendingPublishingSave = publishingSaveQueue;
  }
}

function renderPlan(plan) {
  window.neovidaiPlan = plan;
  window.dispatchEvent(new CustomEvent('neovidai:plan-ready', { detail: { plan } }));
  planTitle.textContent = plan.title || 'Your video plan';
  planHook.textContent = plan.hook || '';
  planDuration.textContent = plan.duration || '';
  planVoice.textContent = plan.voice || '';
  planMedia.textContent = plan.mediaSource || '';
  renderRenderHistory(plan);
  sceneList.replaceChildren();
  (Array.isArray(plan.scenes) ? plan.scenes : []).forEach((scene, index) => {
    const item = document.createElement('article');
    item.className = 'scene-item';
    const number = document.createElement('span');
    number.className = 'scene-number';
    number.textContent = String(index + 1).padStart(2, '0');
    const content = document.createElement('div');
    const time = document.createElement('span');
    time.className = 'scene-time';
    time.textContent = scene.time || '';
    const visual = document.createElement('strong');
    visual.textContent = scene.visual || 'Scene';
    const narrationText = document.createElement('p');
    narrationText.textContent = scene.narration || '';
    content.append(time, visual, narrationText);
    item.append(number, content);
    sceneList.append(item);
  });
  planPanel.hidden = false;
  renderPublishingPanel(plan);
  updatePublishingPlatformUI();
  if (youtubeVideoLink) {
    youtubeVideoLink.href = plan?.youtubeUrl || '';
    youtubeVideoLink.hidden = !plan?.youtubeUrl;
  }
}

function renderRenderHistory(plan) {
  if (!renderHistory || !renderHistoryList) return;
  const history = Array.isArray(plan?.renderHistory) ? plan.renderHistory.slice(0, 8) : [];
  renderHistory.hidden = history.length === 0;
  renderHistoryList.replaceChildren();
  history.forEach((entry) => {
    const item = document.createElement('div'); item.className = 'render-history-item ' + (entry.status === 'failed' ? 'failed' : 'success');
    const label = document.createElement('span'); label.textContent = entry.status === 'failed' ? 'Render failed' : entry.status === 'started' ? 'Render started' : 'Render completed';
    const detail = document.createElement('small'); detail.textContent = new Date(entry.at).toLocaleString() + (entry.duration ? ' · ' + entry.duration + ' sec' : '') + (entry.error ? ' · ' + entry.error : '');
    item.append(label, detail); renderHistoryList.append(item);
  });
}

async function recordRenderHistory(status, errorMessage = '') {
  if (!currentPlan) return;
  const entry = { status, at: new Date().toISOString(), duration: Number(currentPlan.audioDurationSeconds) || undefined, error: status === 'failed' ? String(errorMessage).slice(0, 180) : undefined };
  currentPlan = { ...currentPlan, renderHistory: [entry, ...(Array.isArray(currentPlan.renderHistory) ? currentPlan.renderHistory : [])].slice(0, 8) };
  window.neovidaiPlan = currentPlan;
  renderRenderHistory(currentPlan);
  if (window.neovidaiSaveCurrentPlan) await window.neovidaiSaveCurrentPlan(currentPlan);
}

function updateAccount(user) {
  currentUser = user || null;
  accountButton.textContent = currentUser ? 'Sign out' : 'Cloud sign-in';
  const profile = document.querySelector('.profile');
  if (profile && currentUser) {
    const name = profile.querySelector('strong');
    const detail = profile.querySelector('small');
    if (name) name.textContent = currentUser.email || 'Creator';
    if (detail) detail.textContent = 'Personal creator account';
  } else if (profile) {
    const name = profile.querySelector('strong');
    const detail = profile.querySelector('small');
    if (name) name.textContent = 'Creator';
    if (detail) detail.textContent = 'Personal account';
  }
}

async function loadProjects() {
  try {
    let data;
    if (currentUser) {
      const response = await fetch('/api/projects');
      data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load projects.');
    } else {
      data = { projects: await getLocalProjects() };
    }
    projectList.replaceChildren();
    const header = document.createElement('div');
    header.className = 'table-row table-head';
    ['Project', 'Format', 'Updated', 'Status'].forEach((label) => {
      const cell = document.createElement('span');
      cell.textContent = label;
      header.append(cell);
    });
    projectList.append(header);
    const projects = (data.projects || []).filter((project) => {
      const queryMatch = !projectFilters.query || [project.title, project.status, project.format].join(' ').toLowerCase().includes(projectFilters.query);
      const statusMatch = projectFilters.status === 'all' || (project.status || 'draft') === projectFilters.status;
      return queryMatch && statusMatch;
    }).sort((a, b) => {
      if (projectFilters.sort === 'title_asc') return String(a.title || '').localeCompare(String(b.title || ''));
      const delta = String(a.updated_at || '').localeCompare(String(b.updated_at || ''));
      return projectFilters.sort === 'updated_asc' ? delta : -delta;
    });
    projects.forEach((project, index) => {
      const row = document.createElement('div');
      row.className = 'table-row';
      const name = document.createElement('span');
      name.className = 'project-name';
      const thumb = document.createElement('span');
      thumb.className = `project-thumb thumb-${['one', 'two', 'three'][index % 3]}`;
      thumb.textContent = String(index + 1).padStart(2, '0');
      const title = document.createElement('strong');
      title.textContent = project.title;
      name.append(thumb, title);
      const removeButton = document.createElement('button');
      removeButton.type = 'button';
      removeButton.className = 'project-delete';
      removeButton.textContent = 'Delete';
      removeButton.setAttribute('aria-label', 'Delete ' + project.title);
      removeButton.addEventListener('click', async (event) => {
        event.stopPropagation();
        if (!window.confirm('Delete "' + project.title + '" permanently from your private workspace?')) return;
        removeButton.disabled = true;
        try {
          if (currentUser) {
            const response = await fetch('/api/projects?id=' + encodeURIComponent(project.id), { method: 'DELETE' });
            if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.error || 'Could not delete project.'); }
          } else {
            await deleteLocalProject(project.id);
          }
          if (currentUser) await deleteLocalMedia(project.id).catch(() => false);
          if (currentProjectId === project.id) { currentProjectId = null; currentPlan = null; planPanel.hidden = true; renderPublishingPanel(null); }
          showToast('Project deleted.');
          await loadProjects();
        } catch (error) { showToast(error.message); removeButton.disabled = false; }
      });
      const duplicateButton = document.createElement('button');
      duplicateButton.type = 'button';
      duplicateButton.className = 'project-delete';
      duplicateButton.textContent = 'Duplicate';
      duplicateButton.setAttribute('aria-label', 'Duplicate ' + project.title);
      duplicateButton.addEventListener('click', async (event) => {
        event.stopPropagation();
        duplicateButton.disabled = true;
        try {
          const title = ('Copy of ' + project.title).slice(0, 180);
          const plan = { ...(project.plan || {}), title };
          let duplicateId = null;
          if (currentUser) {
            const response = await fetch('/api/projects', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ title, format: project.format, plan, status: 'script_ready' })
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || 'Could not duplicate project.');
            duplicateId = data.project?.id || null;
          } else {
            duplicateId = crypto.randomUUID ? crypto.randomUUID() : 'local-' + Date.now() + '-' + Math.random().toString(16).slice(2);
            const now = new Date().toISOString();
            await putLocalProject({ ...project, id: duplicateId, title, plan: makeSafeProjectPlan(plan), status: 'script_ready', created_at: now, updated_at: now });
          }
          const savedMedia = await getLocalMedia(project.id).catch(() => []);
          if (duplicateId && (savedMedia.length || savedMedia.voiceoverAudio || savedMedia.backgroundMusicAudio)) {
            await cacheProjectMedia(duplicateId, savedMedia, { voiceoverAudio: savedMedia.voiceoverAudio, backgroundMusicAudio: savedMedia.backgroundMusicAudio });
          }
          showToast('Project duplicated.');
          await loadProjects();
        } catch (error) {
          showToast(error.message);
          duplicateButton.disabled = false;
        }
      });
      name.append(duplicateButton, removeButton);
      const projectFormat = document.createElement('span');
      projectFormat.textContent = project.format === 'short' ? 'Short · 9:16' : project.format === 'landscape' ? 'Landscape · 16:9' : 'Square · 1:1';
      const updated = document.createElement('span');
      updated.textContent = project.updated_at ? new Date(project.updated_at).toLocaleString() : 'Recently';
      const status = document.createElement('span');
      status.className = 'status-pill green';
      status.textContent = ({ script_ready: 'Script ready', rendering: 'Rendering', rendered: 'Rendered', render_failed: 'Render failed', published: 'Published', archived: 'Archived' })[project.status] || 'Draft';
      row.append(name, projectFormat, updated, status);
      row.tabIndex = 0;
      row.addEventListener('click', async () => {
        if (window.neovidaiFlushEditorSave) await window.neovidaiFlushEditorSave();
        if (window.neovidaiPendingPublishingSave) await window.neovidaiPendingPublishingSave;
        currentProjectId = project.id;
        currentPlan = project.plan || null;
        if (currentPlan) {
          const savedMedia = await getLocalMedia(project.id).catch(() => []);
          if (savedMedia.length) currentPlan.media = savedMedia;
          if (savedMedia.voiceoverAudio) currentPlan.voiceoverAudio = savedMedia.voiceoverAudio;
          if (savedMedia.backgroundMusicAudio) currentPlan.backgroundMusicAudio = savedMedia.backgroundMusicAudio;
        }
        renderButton.disabled = false;
        renderButton.textContent = '▶ Render free video draft';
        clearRenderedDraft();
        if (!currentPlan) return;
        if (!currentPlan.mp4Url && project.render_url) {
          currentPlan.mp4Url = project.render_url.replace('/video/upload/', '/video/upload/f_mp4/').replace(/\.[^/.]+$/, '.mp4');
        }
        inputMode.value = currentPlan.sourceMode === 'script' ? 'script' : 'topic';
        topic.value = currentPlan.sourceMode === 'script' ? '' : (currentPlan.sourceText || project.title);
        if (scriptInput) scriptInput.value = currentPlan.sourceMode === 'script' ? (currentPlan.sourceScript || currentPlan.sourceText || '') : '';
        updateInputMode();
        format.value = project.format;
        if (currentPlan.mediaSource && Array.from(mediaSource.options).some((option) => option.value === currentPlan.mediaSource)) {
          mediaSource.value = currentPlan.mediaSource;
        }
        const voiceInput = document.querySelector('#voice');
        if (currentPlan.voice && Array.from(voiceInput.options).some((option) => option.value === currentPlan.voice)) {
          voiceInput.value = currentPlan.voice;
        }
        renderPlan(currentPlan);
        window.neovidaiNavigate?.('studio');
        if (project.render_url) {
          cloudinaryLink.href = project.render_url;
          cloudinaryLink.hidden = false;
        } else {
          cloudinaryLink.hidden = true;
        }
        loadMedia(project.title);
        planPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      projectList.append(row);
    });
    if (!projects.length) {
      const empty = document.createElement('div');
      empty.className = 'table-row project-empty';
      empty.textContent = 'No saved projects yet. Generate your first video plan.';
      projectList.append(empty);
    }
    refreshProjectTemplateSelect();
    loadMediaLibrary();
  } catch (error) {
    projectList.replaceChildren();
    const empty = document.createElement('div');
    empty.className = 'table-row project-empty';
    empty.textContent = currentUser ? error.message : 'Local workspace unavailable: ' + error.message;
    projectList.append(empty);
  }
}

async function checkAccount() {
  try {
    const response = await fetch('/api/auth/me');
    const data = await response.json();
    updateAccount(data.authenticated ? data.user : null);
    await loadProjects();
  } catch {
    updateAccount(null);
    await loadProjects();
  }
  await refreshYouTubeStatus();
}

async function setCurrentProjectStatus(status) {
  if (!currentProjectId) return false;
  if (currentUser) {
    const response = await fetch('/api/projects?id=' + encodeURIComponent(currentProjectId), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Could not update project status.');
  } else {
    const project = await getLocalProject(currentProjectId);
    if (!project) return false;
    project.status = status;
    project.updated_at = new Date().toISOString();
    await putLocalProject(project);
  }
  await loadProjects();
  return true;
}

async function saveProject(plan, title) {
  if (!currentUser) {
    await saveLocalProject(plan, title);
    return;
  }
  const response = await fetch('/api/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: title.slice(0, 180), format: format.value, plan, status: 'script_ready' })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Project could not be saved.');
  currentProjectId = data.project?.id || null;
  await loadProjects();
}


window.neovidaiSaveCurrentPlan = async (plan) => {
  const safePlan = makeSafeProjectPlan(plan);
  if (projectSavePromise) await projectSavePromise;
  if (!currentUser) {
    await saveLocalProject(plan, topic.value.trim() || safePlan.title || 'Untitled project');
    return true;
  }
  if (!currentProjectId) {
    await saveProject(safePlan, topic.value.trim() || safePlan.title || 'Untitled project');
    if (currentProjectId && (Array.isArray(plan.media) || plan.voiceoverAudio || plan.backgroundMusicAudio)) {
      await cacheProjectMedia(currentProjectId, plan.media || [], { voiceoverAudio: plan.voiceoverAudio, backgroundMusicAudio: plan.backgroundMusicAudio });
    }
    return Boolean(currentProjectId);
  }
  const response = await fetch('/api/projects?id=' + encodeURIComponent(currentProjectId), {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ plan: safePlan, title: (topic.value.trim() || safePlan.title || 'Untitled project').slice(0,180), format: format.value })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Could not save your scene edits.');
  if (Array.isArray(plan.media) || plan.voiceoverAudio || plan.backgroundMusicAudio) {
    await cacheProjectMedia(currentProjectId, plan.media || [], { voiceoverAudio: plan.voiceoverAudio, backgroundMusicAudio: plan.backgroundMusicAudio });
  }
  return true;
};

accountButton.addEventListener('click', async () => {
  if (currentUser) {
    if (window.neovidaiFlushEditorSave) await window.neovidaiFlushEditorSave();
    await fetch('/api/auth/logout', { method: 'POST' });
    updateAccount(null);
    await checkAccount();
    showToast('You have signed out.');
  } else {
    if (window.neovidaiFlushEditorSave) await window.neovidaiFlushEditorSave();
    if (window.neovidaiPendingPublishingSave) await window.neovidaiPendingPublishingSave;
    authDialog.showModal();
  }
});
closeAuth.addEventListener('click', () => authDialog.close());
authForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  authSubmit.disabled = true;
  authSubmit.textContent = 'Signing in…';
  authHelp.textContent = '';
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: document.querySelector('#authEmail').value, password: document.querySelector('#authPassword').value })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Sign-in failed.');
    if (currentPlan) currentProjectId = null;
    updateAccount(data.user);
    authDialog.close();
    authForm.reset();
    await loadProjects();
    await refreshYouTubeStatus();
    if (pendingAiMediaGeneration && currentPlan && mediaSource.value.startsWith('AI-generated')) {
      pendingAiMediaGeneration = false;
      loadMedia(currentPlan.title || '');
    }
    showToast(currentPlan
      ? 'Welcome back. Cloud projects are loaded. Your open local project remains on this device until you edit and save it to cloud.'
      : 'Welcome back. Your cloud projects are loaded.');
  } catch (error) {
    authHelp.textContent = error.message;
  } finally {
    authSubmit.disabled = false;
    authSubmit.textContent = 'Sign in';
  }
});

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3500);
}

function updatePreview() {
  previewFormat.textContent = formatLabels[format.value];
  const value = (inputMode?.value === 'script' ? scriptInput?.value : topic.value).trim();
  if (value) {
    const shortTitle = value.length > 43 ? `${value.slice(0, 40)}…` : value;
    previewTitle.textContent = shortTitle;
  } else {
    previewTitle.textContent = 'Your next story\nstarts here.';
  }
}

const projectSearch = document.querySelector('#projectSearch');
projectSearch?.addEventListener('input', () => {
  projectFilters.query = projectSearch.value.trim().toLowerCase(); loadProjects();
});
projectStatusFilter?.addEventListener('change', () => { projectFilters.status = projectStatusFilter.value; loadProjects(); });
projectSort?.addEventListener('change', () => { projectFilters.sort = projectSort.value; loadProjects(); });
document.querySelector('.icon-button[aria-label="Notifications"]')?.addEventListener('click', () => {
  showToast('You are up to date. Publishing alerts will appear here when channel connections are available.');
});

[publishPlatform, publishTitle, publishDescription, publishHashtags, publishTags].forEach((field) => {
  field?.addEventListener('change', savePublishingMetadata);
});
publishPlatform?.addEventListener('change', updatePublishingPlatformUI);
regenerateThumbnailButton?.addEventListener('click', refreshProfessionalThumbnail);
generateThumbnailArtworkButton?.addEventListener('click', generateOriginalThumbnailArtwork);
thumbnailHeadline?.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); refreshProfessionalThumbnail(); } });

generatePublishMetadataButton?.addEventListener('click', () => {
  const active = window.neovidaiPlan || currentPlan;
  if (!active) return;
  const generated = generateVideoPublishingMetadata(active);
  publishTitle.value = generated.title;
  publishDescription.value = generated.description;
  publishHashtags.value = generated.hashtags;
  if (publishTags) publishTags.value = generated.tags;
  savePublishingMetadata();
  publishStatus.textContent = 'Title, description, hashtags and search tags generated from this video. Review and edit before publishing.';
  showToast('Publishing details generated from your video.');
});
downloadPublishPack?.addEventListener('click', () => {
  if (!currentPlan) return;
  const metadata = getPublishingMetadata(window.neovidaiPlan || currentPlan);
  const platformNames = { youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram Reels', facebook: 'Facebook Reels' };
  const content = [
    'NEOVIDAI — PUBLISHING PACKAGE',
    'Platform: ' + (platformNames[metadata.platform] || 'YouTube'),
    '',
    'TITLE',
    metadata.title,
    '',
    'DESCRIPTION / CAPTION',
    metadata.description,
    '',
    'HASHTAGS',
    metadata.hashtags,
    '',
    'YOUTUBE SEARCH TAGS',
    metadata.tags,
    '',
    'Note: Generated metadata is based on the current video plan. Review it before publishing.'
  ].join('\n');
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const slug = (metadata.title || 'neovidai-publishing-pack').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'neovidai-publishing-pack';
  anchor.href = url;
  anchor.download = slug + '-publishing.txt';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
exportLocalBackupButton?.addEventListener('click', async () => {
  try {
    if (window.neovidaiFlushEditorSave) await window.neovidaiFlushEditorSave();
    if (projectSavePromise) await projectSavePromise;
    const projects = await getLocalProjects();
    if (!projects.length) { showToast('There are no local projects to back up yet.'); return; }
    const backup = {
      format: 'neovidai-local-workspace',
      version: 1,
      exported_at: new Date().toISOString(),
      projects: await Promise.all(projects.map(async (project) => ({
        ...project,
        plan: makeSafeProjectPlan(project.plan),
        media: sanitizeBackupMedia(await getLocalMedia(project.id).catch(() => []))
      })))
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    if (blob.size > 50 * 1024 * 1024) throw new Error('This workspace backup is larger than 50 MB. Export fewer projects or remove some large visuals first.');
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'neovidai-local-workspace-backup.json';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Local workspace backup downloaded.');
  } catch (error) { showToast('Backup failed: ' + error.message); }
});
importLocalBackupButton?.addEventListener('click', () => importLocalBackupFile?.click());
importLocalBackupFile?.addEventListener('change', async () => {
  const file = importLocalBackupFile.files?.[0];
  if (!file) return;
  try {
    if (file.size > 50 * 1024 * 1024) throw new Error('Backup files must be 50 MB or smaller.');
    const backup = JSON.parse(await file.text());
    if (backup?.format !== 'neovidai-local-workspace' || backup.version !== 1 || !Array.isArray(backup.projects) || backup.projects.length > 100) {
      throw new Error('This is not a supported NEOVIDAI workspace backup.');
    }
    let imported = 0;
    for (const item of backup.projects) {
      if (!item || typeof item.title !== 'string' || !item.title.trim() || !item.plan || typeof item.plan !== 'object' ||
          !Array.isArray(item.plan.scenes) || item.plan.scenes.length < 1 || item.plan.scenes.length > 40) continue;
      const now = new Date().toISOString();
      const record = {
        id: typeof item.id === 'string' && item.id.length <= 100 ? item.id : (crypto.randomUUID ? crypto.randomUUID() : 'local-' + Date.now() + '-' + Math.random().toString(16).slice(2)),
        title: item.title.trim().slice(0, 180),
        format: ['short', 'landscape', 'square'].includes(item.format) ? item.format : 'short',
        status: 'script_ready',
        plan: makeSafeProjectPlan(item.plan),
        created_at: typeof item.created_at === 'string' ? item.created_at : now,
        updated_at: now
      };
      await putLocalProject(record);
      const media = sanitizeBackupMedia(item.media);
      if (media.length) await cacheProjectMedia(record.id, media);
      imported += 1;
    }
    if (!imported) throw new Error('No valid projects were found in that backup.');
    if (!currentUser) await loadProjects();
    const visibilityNote = currentUser ? ' Sign out of cloud sync to view the local projects.' : '';
    showToast(imported + ' local project' + (imported === 1 ? '' : 's') + ' imported.' + visibilityNote + ' Generated and stock visuals are included when available; local uploads and narration files must be re-added.');
  } catch (error) {
    showToast('Import failed: ' + error.message);
  } finally {
    importLocalBackupFile.value = '';
  }
});
topic.addEventListener('input', updatePreview);
scriptInput?.addEventListener('input', updatePreview);
function updateInputMode() {
  const mode = inputMode?.value || 'topic';
  if (topicInputWrap) topicInputWrap.hidden = mode !== 'topic';
  if (scriptInputWrap) scriptInputWrap.hidden = mode !== 'script';
  if (audioInputWrap) audioInputWrap.hidden = mode !== 'audio';
  if (topicLabel) topicLabel.textContent = mode === 'script' ? 'Complete video script' : mode === 'audio' ? 'Audio source' : 'Video topic';
  updatePreview();
}
function fitScenesToAudioDuration(scenes, durationSeconds) {
  const duration = Math.max(2, Number(durationSeconds) || 0);
  if (!Array.isArray(scenes) || !scenes.length || !duration) return scenes;
  const weights = scenes.map((scene) => Math.max(1, String(scene.narration || '').trim().split(/\s+/).filter(Boolean).length));
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  return scenes.map((scene, index) => ({ ...scene, durationSeconds: Number((duration * weights[index] / totalWeight).toFixed(2)) }));
}
inputMode?.addEventListener('change', updateInputMode);
updateInputMode();
format.addEventListener('change', () => {
  updatePreview();
  if (!currentPlan) return;
  currentPlan = { ...currentPlan, format: format.value };
  window.neovidaiPlan = currentPlan;
  window.dispatchEvent(new CustomEvent('neovidai:plan-updated', { detail: { plan: currentPlan, source: 'editor' } }));
  if (window.neovidaiSaveCurrentPlan) {
    window.neovidaiSaveCurrentPlan(currentPlan).catch((error) => showToast('Format changed, but saving failed: ' + error.message));
  }
});

window.neovidaiGenerateNarration = async (targetPlan = window.neovidaiPlan) => {
  if (!targetPlan || !Array.isArray(targetPlan.scenes) || !targetPlan.scenes.length) throw new Error('Generate a video plan before creating narration.');
  const narrationText = targetPlan.scenes.map(scene => String(scene.narration || '').trim()).filter(Boolean).join('\n\n').trim();
  if (!narrationText) throw new Error('There is no scene narration to speak.');
  if (narrationText.length > 12000) throw new Error('This narration is too long for one automatic voice-generation request. Shorten the script or split it into smaller videos.');
  const response = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: narrationText, voice: targetPlan.voice || document.querySelector('#voice')?.value || 'Warm confident narrator' })
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'Automatic narration could not be generated.');
  }
  const blob = await response.blob();
  if (!blob.type.startsWith('audio/')) throw new Error('The narration service returned an unsupported audio file.');
  const url = URL.createObjectURL(blob);
  const metadataAudio = new Audio();
  metadataAudio.preload = 'metadata';
  metadataAudio.src = url;
  const duration = await new Promise(resolve => {
    metadataAudio.addEventListener('loadedmetadata', () => resolve(Number.isFinite(metadataAudio.duration) ? metadataAudio.duration : null), { once: true });
    metadataAudio.addEventListener('error', () => resolve(null), { once: true });
  });
  const nextPlan = {
    ...targetPlan,
    voiceoverAudio: { url, name: 'AI narration · Gemini Free Tier.wav', type: blob.type },
    voiceoverSync: duration ? 'fit' : (targetPlan.voiceoverSync || 'original'),
    ...(duration ? {
      audioDurationSeconds: duration,
      scenes: fitScenesToAudioDuration(targetPlan.scenes, duration),
      duration: Math.round(duration) + ' seconds · generated narration'
    } : {})
  };
  currentPlan = nextPlan;
  window.neovidaiPlan = nextPlan;
  window.dispatchEvent(new CustomEvent('neovidai:plan-updated', { detail: { plan: nextPlan, source: 'ai-narration' } }));
  try {
    await window.neovidaiSaveCurrentPlan?.(nextPlan);
  } catch (error) {
    showToast('Narration generated, but project saving failed: ' + error.message);
  }
  showToast('AI narration generated and attached. It will be included in your next video export.');
  return nextPlan;
};

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const mode = ['script', 'audio'].includes(inputMode?.value) ? inputMode.value : 'topic';
  let value = (mode === 'script' ? scriptInput?.value : topic.value).trim();
  let audioTranscript = mode === 'script' ? (window.neovidaiPendingAudioTranscript || null) : null;
  if (mode === 'audio') {
    const file = audioSource?.files?.[0];
    if (!file) { showToast('Choose an audio file first.'); audioSource?.focus(); return; }
    if (typeof window.neovidaiTranscribeAudio !== 'function') { showToast('Audio transcription is still loading. Refresh and try again.'); return; }
    let transcriptionPanel = document.querySelector('#audioTranscriptionProgress');
    if (!transcriptionPanel && audioSourceStatus) {
      transcriptionPanel = document.createElement('section');
      transcriptionPanel.id = 'audioTranscriptionProgress';
      transcriptionPanel.setAttribute('role', 'status');
      transcriptionPanel.setAttribute('aria-live', 'polite');
      transcriptionPanel.style.cssText = 'margin:10px 0 16px;padding:12px;border:1px solid var(--line,#444);border-radius:10px;background:var(--panel,#17171c)';
      transcriptionPanel.innerHTML = '<strong class="audio-transcription-label"></strong><progress max="100" value="0" style="display:block;width:100%;height:12px;margin:9px 0;accent-color:var(--accent,#ff8b69)"></progress><span class="audio-transcription-detail" style="font-size:12px;opacity:.8"></span>';
      audioSourceStatus.after(transcriptionPanel);
    }
    const progressBar = transcriptionPanel?.querySelector('progress');
    const progressLabel = transcriptionPanel?.querySelector('.audio-transcription-label');
    const progressDetail = transcriptionPanel?.querySelector('.audio-transcription-detail');
    const startedAt = Date.now();
    if (transcriptionPanel) transcriptionPanel.hidden = false;
    if (progressLabel) progressLabel.textContent = 'Preparing audio for transcription…';
    if (progressDetail) progressDetail.textContent = 'Reading the audio and preparing segments.';
    if (progressBar) progressBar.value = 0;
    if (audioSourceStatus) audioSourceStatus.textContent = 'Transcribing the actual spoken audio… 0%';
    try {
      audioTranscript = await window.neovidaiTranscribeAudio(file, (percent, segment, total, phase) => {
        const safePercent = Math.max(0, Math.min(100, Number(percent) || 0));
        if (progressBar) progressBar.value = safePercent;
        if (phase === 'ready') {
          if (progressLabel) progressLabel.textContent = 'Audio prepared · 0%';
          if (progressDetail) progressDetail.textContent = total + ' audio segments queued. Transcription is starting.';
          if (audioSourceStatus) audioSourceStatus.textContent = 'Transcribing the actual spoken audio… 0%';
          return;
        }
        const elapsed = (Date.now() - startedAt) / 1000;
        const average = segment > 0 ? elapsed / segment : 0;
        const remaining = Math.max(0, Math.ceil((total - segment) * average));
        const eta = remaining >= 60 ? Math.floor(remaining / 60) + 'm ' + (remaining % 60) + 's' : remaining + 's';
        if (progressLabel) progressLabel.textContent = 'Transcribing actual spoken audio · ' + safePercent + '%';
        if (progressDetail) progressDetail.textContent = 'Completed ' + segment + ' of ' + total + ' segments · ' + (total - segment) + ' remaining · about ' + eta + ' left';
        if (audioSourceStatus) audioSourceStatus.textContent = 'Transcribing the actual spoken audio… ' + safePercent + '%';
      });
      if (progressBar) progressBar.value = 100;
      if (progressLabel) progressLabel.textContent = 'Transcription complete · 100%';
      if (progressDetail) progressDetail.textContent = 'All spoken words captured. Building your video plan…';
      value = audioTranscript.text.trim();
      window.neovidaiPendingAudioTranscript = audioTranscript;
      if (scriptInput) scriptInput.value = value;
      if (inputMode) inputMode.value = 'script';
      updateInputMode();
      let reviewNote = document.querySelector('#audioTranscriptReviewNote');
      if (!reviewNote && scriptInput) {
        reviewNote = document.createElement('small');
        reviewNote.id = 'audioTranscriptReviewNote';
        reviewNote.className = 'form-note';
        reviewNote.style.cssText = 'display:block;margin-top:8px;padding:10px;border-left:3px solid var(--accent,#ff8b69);background:var(--panel,#17171c);border-radius:6px';
        scriptInput.after(reviewNote);
      }
      if (reviewNote) reviewNote.textContent = 'Review and correct the transcript above. When it is ready, click Generate video plan. Your original narration audio remains selected.';
      if (audioSourceStatus) audioSourceStatus.textContent = 'Transcript ready for your review.';
      showToast('Transcript ready. Review or edit the words, then generate your video plan.');
      return;
    } catch (error) {
      if (progressLabel) progressLabel.textContent = 'Transcription failed · ' + Math.round(progressBar?.value || 0) + '%';
      if (progressDetail) progressDetail.textContent = 'You can retry with this audio file. ' + error.message;
      if (audioSourceStatus) audioSourceStatus.textContent = 'Audio transcription failed: ' + error.message;
      showToast(error.message);
      return;
    }
  }
  if (!value) {
    (mode === 'script' ? scriptInput : topic)?.focus();
    showToast(mode === 'script' ? 'Paste your video script first.' : 'The audio did not contain a usable transcript.');
    return;
  }
  if (currentUser && !window.confirm('Live Gemini planning may use your configured API quota. Provider charges may apply if your free allowance is exceeded. NEOVIDAI will not upgrade your plan. Continue only if you approve this provider usage.')) return;

  if (window.neovidaiFlushEditorSave) await window.neovidaiFlushEditorSave();
  currentProjectId = null;
  projectSavePromise = null;
  const submitButton = form.querySelector('.primary-button');
  submitButton.disabled = true;
  form.setAttribute('aria-busy', 'true');
  submitButton.innerHTML = '<span>◌</span> Generating plan…';
  fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      inputMode: mode === 'topic' ? 'topic' : 'script',
      topic: mode === 'topic' ? value : '',
      script: mode === 'topic' ? '' : value,
      detailLevel: detailLevel?.value || 'standard',
      format: format.options[format.selectedIndex].text,
      voice: document.querySelector('#voice').value,
      mediaSource: document.querySelector('#mediaSource').value,
      creativeDirection: document.querySelector('#creativeDirection').value,
      visualContinuity: document.querySelector('#visualContinuity').value.trim()
    })
  })
    .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Generation failed.'); return data; })
    .then((plan) => {
      plan.sourceMode = mode;
      plan.sourceText = value;
      if (mode !== 'topic') plan.sourceScript = value;
      if (audioTranscript) {
        plan.audioCaptions = value.trim() === audioTranscript.text.trim() ? audioTranscript.captions : null;
        plan.audioDurationSeconds = audioTranscript.duration;
        plan.scenes = fitScenesToAudioDuration(plan.scenes, audioTranscript.duration);
        plan.duration = `${Math.round(audioTranscript.duration)} seconds · narration length`;
      }
      currentPlan = plan;
      renderPlan(plan);
      planPanel.hidden = false;
      loadMedia(plan.title || value.slice(0, 100));
      if (audioTranscript) window.dispatchEvent(new CustomEvent('neovidai:audio-source-ready', { detail: { file: audioSource.files[0] } }));
      projectSavePromise = saveProject(plan, plan.title || value.slice(0, 180)).catch((error) => { showToast(`Plan created, but saving failed: ${error.message}`); return null; });
      if (plan.status === 'ready' && mode !== 'audio' && !audioTranscript) {
        projectSavePromise.then(() => window.neovidaiGenerateNarration(plan)).catch((error) => {
          showToast('Your video plan is ready, but automatic narration was not generated: ' + error.message);
        });
      }
      showToast(!currentUser
        ? (plan.status === 'demo' ? 'Demo plan created and saved on this device. Add GEMINI_API_KEY for live AI generation.' : 'Your plan was created and saved on this device.')
        : plan.status === 'demo' ? 'Demo plan created. Add GEMINI_API_KEY for live generation.' : 'Your video plan is ready to review.');
      planPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    })
    .catch((error) => showToast(error.message))
    .finally(() => { submitButton.disabled = false; form.removeAttribute('aria-busy'); submitButton.innerHTML = '<span>✦</span> Generate video plan <span class="arrow">→</span>'; });
});

function renderMediaItems(items) {
  mediaGrid.replaceChildren();
  if (items.length) {
    items.forEach((item) => {
      const previewUrl = item.generated ? item.preview : safeHttpsUrl(item.preview);
      const pageUrl = item.generated ? '#' : safeHttpsUrl(item.page);
      if (!previewUrl || (!item.generated && !pageUrl)) return;
      const card = document.createElement(item.generated ? 'div' : 'a');
      card.className = 'media-card';
      if (!item.generated) {
        card.href = pageUrl;
        card.target = '_blank';
        card.rel = 'noopener noreferrer';
      }
      const image = document.createElement('img');
      image.src = previewUrl;
      image.alt = item.generated ? 'AI-generated scene visual' : item.author ? 'Stock visual by ' + item.author : 'Stock visual';
      image.loading = 'lazy';
      const type = document.createElement('span');
      type.textContent = item.generated ? 'AI generated' : item.type || 'media';
      card.append(image, type);
      mediaGrid.append(card);
    });
  } else {
    const empty = document.createElement('span');
    empty.className = 'media-loading';
    empty.textContent = 'No visuals found yet.';
    mediaGrid.append(empty);
  }
}

async function loadMedia(query) {
  const requestId = ++mediaRequestId;
  const planId = currentPlan?.id;
  const wantsAI = mediaSource.value.startsWith('AI-generated');
  const wantsUploads = mediaSource.value.startsWith('User uploads');
  const cachedMedia = Array.isArray(currentPlan?.media) ? currentPlan.media : [];
  const matchingCache = cachedMedia.filter((item) => wantsAI
    ? item.generated === true
    : wantsUploads
      ? typeof item.preview === 'string' && item.preview.startsWith('blob:')
      : item.generated !== true && !(typeof item.preview === 'string' && item.preview.startsWith('blob:')));
  if (matchingCache.length) {
    currentPlan.media = matchingCache;
    window.neovidaiPlan = currentPlan;
    mediaNote.textContent = wantsAI
      ? 'Restored ' + matchingCache.length + ' AI-generated visual(s) saved in this browser. Missing scenes can use the editor fallback.'
      : 'Restored stock visuals saved in this browser.';
    renderMediaItems(matchingCache);
    window.dispatchEvent(new CustomEvent('neovidai:media-ready'));
    return;
  }
  if (wantsUploads) {
    mediaGrid.replaceChildren();
    mediaNote.textContent = 'Add your own images or videos in the Scene Editor. Local uploads must be re-added after reopening a project.';
    renderMediaItems([]);
    return;
  }
  if (mediaSource.value.startsWith('AI-generated')) {
    if (!currentUser) {
      pendingAiMediaGeneration = true;
      mediaGrid.replaceChildren();
      mediaNote.textContent = 'Sign in with your private creator account before generating AI scene images.';
      showToast('Sign in is required for protected AI image generation.');
      return;
    }
    const approved = window.confirm('Generate one image for each scene using Cloudflare Workers AI? Free quota limits apply. Provider charges may apply if your account exceeds its free allowance. NEOVIDAI will not upgrade your plan. Continue only if you approve this provider usage.');
    if (!approved) {
      mediaGrid.replaceChildren();
      mediaNote.textContent = 'AI image generation was cancelled. Choose stock media or upload your own visuals instead.';
      return;
    }
  }
  mediaGrid.replaceChildren();
  const loading = document.createElement('span');
  loading.className = 'media-loading';
  const visualProgress = document.createElement('section');
  visualProgress.id = 'sceneVisualProgress';
  visualProgress.setAttribute('role', 'status');
  visualProgress.setAttribute('aria-live', 'polite');
  visualProgress.style.cssText = 'width:100%;margin:8px 0;padding:10px;border:1px solid var(--line,#444);border-radius:9px;background:var(--panel,#17171c)';
  visualProgress.innerHTML = '<strong class="scene-visual-progress-label">Preparing scene visuals…</strong><progress max="100" value="0" style="display:block;width:100%;height:10px;margin:8px 0;accent-color:var(--accent,#ff8b69)"></progress><small class="scene-visual-progress-detail"></small>';
  const visualProgressBar = visualProgress.querySelector('progress');
  const visualProgressLabel = visualProgress.querySelector('.scene-visual-progress-label');
  const visualProgressDetail = visualProgress.querySelector('.scene-visual-progress-detail');
  loading.textContent = mediaSource.value.startsWith('AI-generated') ? 'Generating scene visuals…' : 'Finding visuals…';
  mediaGrid.append(loading);
  if (mediaSource.value.startsWith('AI-generated')) mediaGrid.append(visualProgress);
  try {
    let items = [];
    if (mediaSource.value.startsWith('AI-generated')) {
      mediaNote.textContent = 'Creating custom scene images with Cloudflare FLUX. This may take a little while.';
      const aspectRatio = format.value === 'landscape' ? '16:9' : format.value === 'square' ? '1:1' : '9:16';
      const failures = [];
      const sceneTotal = (currentPlan.scenes || []).length;
      let attempted = 0;
      visualProgressLabel.textContent = 'Generating AI scene visuals · 0%';
      visualProgressDetail.textContent = '0 of ' + sceneTotal + ' scenes processed. Each scene is generated separately.';
      for (const [index, scene] of (currentPlan.scenes || []).entries()) {
        if (requestId !== mediaRequestId || currentPlan?.id !== planId) return;
        try {
          const response = await fetch('/api/generate-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              aspectRatio,
              prompt: buildCompactSceneImagePrompt(currentPlan, scene)
            })
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || 'Cloudflare image generation failed.');
          if (!data.dataUrl || !data.dataUrl.startsWith('data:image/')) throw new Error('The image provider returned an invalid image.');
          items.push({ type: 'image', preview: data.dataUrl, url: data.dataUrl, page: '#', author: 'Cloudflare FLUX', generated: true });
        } catch (error) {
          failures.push('Scene ' + (index + 1) + ': ' + (error.message || 'image generation failed.'));
        } finally {
          attempted = index + 1;
          const percent = sceneTotal ? Math.round(attempted / sceneTotal * 100) : 100;
          visualProgressBar.value = percent;
          visualProgressLabel.textContent = 'Generating AI scene visuals · ' + percent + '%';
          visualProgressDetail.textContent = attempted + ' of ' + sceneTotal + ' scenes processed · ' + items.length + ' ready · ' + failures.length + ' failed.';
          mediaNote.textContent = 'Generating scene visuals… ' + attempted + '/' + sceneTotal + ' processed (' + percent + '%).';
        }
      }
      if (requestId !== mediaRequestId || currentPlan?.id !== planId) return;
      if (!items.length) throw new Error(failures[0] || 'No AI visuals could be generated. Check the Cloudflare Workers AI settings.');
      currentPlan.media = items;
      window.neovidaiPlan = currentPlan;
      window.dispatchEvent(new CustomEvent('neovidai:media-ready'));
      if (window.neovidaiSaveCurrentPlan) {
        window.neovidaiPendingMediaSave = Promise.resolve(window.neovidaiSaveCurrentPlan(currentPlan)).catch(() => false);
      }
      visualProgressBar.value = 100;
      visualProgressLabel.textContent = failures.length ? 'Scene visual generation finished · ' + items.length + '/' + sceneTotal + ' ready' : 'All scene visuals ready · 100%';
      visualProgressDetail.textContent = failures.length ? failures.join(' | ') : 'Every scene has a generated visual. You can review or regenerate individual scenes in the Scene Editor.';
      mediaNote.textContent = failures.length
        ? `AI visuals ready for ${items.length}/${currentPlan.scenes.length} scenes. ${failures.length} scene(s) will use the editor fallback.`
        : 'AI-generated FLUX visuals are ready and assigned automatically across your scenes.';
    } else {
      const response = await fetch(`/api/media?q=${encodeURIComponent(query)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Stock media search failed.');
      items = data.items || [];
      if (requestId !== mediaRequestId || currentPlan?.id !== planId) return;
      currentPlan.media = items;
      window.neovidaiPlan = currentPlan;
      window.dispatchEvent(new CustomEvent('neovidai:media-ready'));
      mediaNote.textContent = data.source === 'pixabay' ? 'Pixabay visuals will be used automatically in the rendered scenes · attribution included' : 'Add PIXABAY_API_KEY in Vercel to search stock visuals.';
    }
    if (window.neovidaiSaveCurrentPlan) {
      window.neovidaiPendingMediaSave = Promise.resolve(window.neovidaiSaveCurrentPlan(currentPlan)).catch(() => false);
    }
    renderMediaItems(items);
  } catch (error) {
    if (requestId !== mediaRequestId || currentPlan?.id !== planId) return;
    mediaNote.textContent = error.message || 'Visual generation is unavailable right now.';
    mediaGrid.replaceChildren();
    const message = document.createElement('span');
    message.className = 'media-loading';
    message.textContent = 'No visuals loaded. You can switch to stock media or check the Cloudflare AI configuration.';
    mediaGrid.append(message);
    showToast(mediaNote.textContent);
  }
}

async function searchStockMedia() {
  const query = mediaSearch?.value.trim();
  if (!query) return showToast('Enter a media search phrase first.');
  if (mediaSource?.value.startsWith('AI-generated')) return showToast('Switch Media source to Stock media before searching Pixabay.');
  await loadMedia(query);
}

mediaSearchButton?.addEventListener('click', searchStockMedia);
mediaSearch?.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') { event.preventDefault(); searchStockMedia(); }
});

document.querySelector('#newProjectButton').addEventListener('click', async () => {
  window.neovidaiNavigate?.('studio');
  if (window.neovidaiFlushEditorSave) await window.neovidaiFlushEditorSave();
  currentPlan = null;
  currentProjectId = null;
  projectSavePromise = null;
  planPanel.hidden = true;
  renderPublishingPanel(null);
  clearRenderedDraft();
  renderButton.disabled = false;
  renderButton.textContent = '▶ Render free video draft';
  topic.value = '';
  updatePreview();
  topic.focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

async function refreshYouTubeStatus() {
  try {
    const response = await fetch('/api/youtube/status');
    const status = await response.json();
    youtubeConnected = Boolean(response.ok && status.connected);
    youtubeChannelStatus.textContent = youtubeConnected
      ? 'Connected: ' + (status.channel?.title || 'YouTube channel')
      : (status.error || 'YouTube is not connected.');
    youtubeButton.textContent = youtubeConnected ? '✓ YouTube connected' : '↗ Connect YouTube';
    updatePublishingPlatformUI();
  } catch {
    youtubeConnected = false;
    youtubeChannelStatus.textContent = 'YouTube connection could not be checked.';
    youtubeButton.textContent = '↗ Connect YouTube';
    updatePublishingPlatformUI();
  }
}

function updateYouTubeScheduleControls() {
  const scheduled = youtubePublishMode?.value === 'schedule';
  if (youtubeScheduleWrap) youtubeScheduleWrap.hidden = !scheduled;
  if (youtubeScheduleAt) {
    youtubeScheduleAt.required = scheduled;
    const minimum = new Date(Date.now() + 2 * 60_000);
    const localMinimum = new Date(minimum.getTime() - minimum.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    youtubeScheduleAt.min = localMinimum;
  }
  if (youtubePrivacy) {
    if (scheduled) youtubePrivacy.value = 'private';
    youtubePrivacy.disabled = scheduled;
  }
  if (publishYoutubeButton) publishYoutubeButton.textContent = scheduled ? '◷ Schedule video on YouTube' : '↗ Publish rendered video to YouTube';
}
youtubePublishMode?.addEventListener('change', updateYouTubeScheduleControls);
updateYouTubeScheduleControls();

publishYoutubeButton?.addEventListener('click', async () => {
  const active = window.neovidaiPlan || currentPlan;
  if (!active?.mp4Url) {
    showToast('Render your video and save it to Cloudinary before publishing.');
    return;
  }
  const category = window.NEOVIDAIYouTubeCategory?.chooseYouTubeCategory(active) || { id: '24', name: 'Entertainment' };
  if (youtubeCategory) youtubeCategory.value = category.id;
  if (youtubeCategoryHint) youtubeCategoryHint.textContent = 'Automatically selected: ' + category.name + '. You can change it before publishing.';
  const isScheduled = youtubePublishMode?.value === 'schedule';
  let publishAt = null;
  if (isScheduled) {
    publishAt = youtubeScheduleAt?.value ? new Date(youtubeScheduleAt.value) : null;
    if (!publishAt || !Number.isFinite(publishAt.getTime()) || publishAt.getTime() <= Date.now() + 60_000) {
      showToast('Choose a publication time at least one minute in the future.');
      return;
    }
    if (!window.confirm('Schedule this video to publish automatically on YouTube at ' + publishAt.toLocaleString() + '?')) return;
  } else if (youtubePrivacy.value === 'public' && !window.confirm('This will publish the video publicly on your YouTube channel. Anyone may be able to view it. Continue?')) return;
  publishYoutubeButton.disabled = true;
  publishYoutubeButton.textContent = isScheduled ? 'Scheduling…' : 'Publishing…';
  youtubeChannelStatus.textContent = isScheduled ? 'Uploading and scheduling your video on YouTube. Keep this page open.' : 'Uploading your video to YouTube. Keep this page open.';
  try {
    const tags = (publishTags?.value || '').split(',').map(tag => tag.trim()).filter(Boolean).slice(0, 30);
    const description = [publishDescription.value.trim(), publishHashtags.value.trim()].filter(Boolean).join('\n\n');
    const response = await fetch('/api/youtube/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        videoUrl: active.mp4Url,
        title: publishTitle.value.trim() || active.title || 'NEOVIDAI video',
        description,
        tags,
        categoryId: youtubeCategory?.value || '24',
        language: youtubeLanguage?.value || 'en',
        madeForKids: Boolean(youtubeMadeForKids?.checked),
        containsSyntheticMedia: Boolean(youtubeSyntheticMedia?.checked),
        privacyStatus: isScheduled ? 'private' : youtubePrivacy.value,
        ...(isScheduled ? { publishAt: publishAt.toISOString() } : {})
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'YouTube upload failed.');
    let thumbnailWarning = '';
    if (youtubeUploadThumbnail?.checked && data.id && (youtubeCustomThumbnail?.files?.[0] || thumbnailUrl)) {
      try {
        const customFile = youtubeCustomThumbnail?.files?.[0];
        let thumbBlob;
        if (customFile) {
          if (!['image/png', 'image/jpeg'].includes(customFile.type)) throw new Error('Choose a PNG or JPEG thumbnail image.');
          if (customFile.size > 2 * 1024 * 1024) throw new Error('Custom thumbnail must be 2 MB or smaller.');
          thumbBlob = customFile;
        } else {
          const thumbResponse = await fetch(thumbnailUrl);
          if (!thumbResponse.ok) throw new Error('Generated thumbnail could not be read.');
          thumbBlob = await thumbResponse.blob();
          if (thumbBlob.size > 2 * 1024 * 1024) throw new Error('Generated thumbnail exceeds YouTube’s 2 MB limit.');
        }
        const bytes = new Uint8Array(await thumbBlob.arrayBuffer());
        let binary = '';
        for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
        const thumbUpload = await fetch('/api/youtube/thumbnail', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ videoId: data.id, mimeType: thumbBlob.type || 'image/png', imageBase64: btoa(binary) })
        });
        const thumbData = await thumbUpload.json();
        if (!thumbUpload.ok) throw new Error(thumbData.error || 'YouTube thumbnail upload failed.');
      } catch (thumbError) { thumbnailWarning = ' Video uploaded, but thumbnail was not set: ' + thumbError.message; }
    }
    const publishEntry = {
      platform: 'YouTube',
      title: publishTitle.value.trim() || active.title || 'NEOVIDAI video',
      videoId: data.id || '',
      url: data.url || '',
      visibility: isScheduled ? 'scheduled' : youtubePrivacy.value,
      scheduledAt: data.scheduledAt || null,
      at: new Date().toISOString()
    };
    currentPlan = { ...active, youtubeUrl: data.url, youtubeVideoId: data.id, publishingHistory: [publishEntry, ...(Array.isArray(active.publishingHistory) ? active.publishingHistory : [])].slice(0, 12) };
    window.neovidaiPlan = currentPlan;
    renderPublishingHistory(currentPlan);
    if (window.neovidaiSaveCurrentPlan) await window.neovidaiSaveCurrentPlan(currentPlan);
    if (!isScheduled) {
      try { await setCurrentProjectStatus('published'); }
      catch (statusError) { youtubeChannelStatus.textContent = 'Published, but project status could not be updated: ' + statusError.message; }
    }
    if (youtubeVideoLink) {
      youtubeVideoLink.href = data.url || '';
      youtubeVideoLink.hidden = !data.url;
      youtubeVideoLink.textContent = isScheduled ? 'Open scheduled YouTube video' : 'Open published YouTube video';
    }
    const scheduledLabel = data.scheduledAt ? new Date(data.scheduledAt).toLocaleString() : publishAt?.toLocaleString();
    youtubeChannelStatus.textContent = (isScheduled ? 'Scheduled for ' + scheduledLabel : 'Published: ' + (data.title || currentPlan.title)) + thumbnailWarning;
    showToast(isScheduled ? 'Your video has been scheduled on YouTube.' : 'Your video has been published to YouTube.');
  } catch (error) {
    youtubeChannelStatus.textContent = error.message;
    showToast(error.message);
  } finally {
    publishYoutubeButton.textContent = youtubePublishMode?.value === 'schedule' ? '◷ Schedule video on YouTube' : '↗ Publish rendered video to YouTube';
    updatePublishingPlatformUI();
  }
});


window.neovidaiSeriesPublishing = {
  isConnected: () => youtubeConnected,
  async upload(blob, filename) {
    const signatureResponse = await fetch('/api/cloudinary');
    const signature = await signatureResponse.json();
    if (!signatureResponse.ok) throw new Error(signature.error || 'Cloudinary is not configured.');
    const body = new FormData();
    body.append('file', blob, filename || 'neovidai-series-part.webm');
    body.append('api_key', signature.apiKey);
    body.append('timestamp', signature.timestamp);
    body.append('folder', signature.folder);
    body.append('signature', signature.signature);
    const response = await fetch('https://api.cloudinary.com/v1_1/' + signature.cloudName + '/video/upload', { method: 'POST', body });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || 'Cloudinary upload failed.');
    return {
      secureUrl: data.secure_url,
      mp4Url: data.secure_url.replace('/video/upload/', '/video/upload/f_mp4/').replace(/\.[^/.]+$/, '.mp4'),
      publicId: data.public_id
    };
  },
  async publish({ mp4Url, title, publishAt, thumbnailFile, thumbnailUrl }) {
    if (!youtubeConnected) throw new Error('Connect your YouTube channel first.');
    const scheduled = Boolean(publishAt);
    const response = await fetch('/api/youtube/status', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        videoUrl: mp4Url,
        title: String(title || 'NEOVIDAI video').slice(0, 100),
        description: [publishDescription?.value?.trim() || '', publishHashtags?.value?.trim() || ''].filter(Boolean).join('\n\n'),
        tags: (publishTags?.value || '').split(',').map(tag => tag.trim()).filter(Boolean).slice(0, 30),
        categoryId: youtubeCategory?.value || '24',
        language: youtubeLanguage?.value || 'en',
        madeForKids: Boolean(youtubeMadeForKids?.checked),
        containsSyntheticMedia: Boolean(youtubeSyntheticMedia?.checked),
        privacyStatus: scheduled ? 'private' : (youtubePrivacy?.value || 'private'),
        ...(scheduled ? { publishAt: new Date(publishAt).toISOString() } : {})
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'YouTube upload failed.');
    let thumbnailWarning = '';
    if (data.id && (thumbnailFile || thumbnailUrl)) {
      try {
        let blob = thumbnailFile;
        if (!blob && thumbnailUrl) {
          const imageResponse = await fetch(thumbnailUrl);
          if (!imageResponse.ok) throw new Error('Generated thumbnail could not be read.');
          blob = await imageResponse.blob();
        }
        if (!['image/png', 'image/jpeg'].includes(blob.type) || blob.size > 2 * 1024 * 1024) throw new Error('YouTube thumbnails must be PNG or JPEG and no larger than 2 MB.');
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let binary = '';
        for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
        const thumbResponse = await fetch('/api/youtube/thumbnail', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ videoId: data.id, mimeType: blob.type, imageBase64: btoa(binary) })
        });
        const thumbData = await thumbResponse.json();
        if (!thumbResponse.ok) throw new Error(thumbData.error || 'Thumbnail upload failed.');
      } catch (error) { thumbnailWarning = ' Video uploaded, but thumbnail was not set: ' + error.message; }
    }
    return { ...data, thumbnailWarning, scheduled };
  }
};

youtubeButton.addEventListener('click', async () => {
  if (!currentUser) {
    authDialog.showModal();
    showToast('Sign in before connecting your YouTube channel.');
    return;
  }
  try {
    const response = await fetch('/api/youtube/status');
    const status = await response.json();
    if (response.ok && status.connected) {
      await refreshYouTubeStatus();
      showToast('Your YouTube channel is already connected.');
      return;
    }
    window.location.href = '/api/auth/youtube';
  } catch {
    showToast('Could not reach the YouTube connection service.');
  }
});

if (new URLSearchParams(window.location.search).get('youtube') === 'connected') {
  showToast('YouTube connected successfully.');
  window.history.replaceState({}, document.title, window.location.pathname);
}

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

function loadRenderImage(url, timeoutMs = 15000) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const image = new Image();
    let settled = false;
    const timeout = window.setTimeout(() => finish(null), Math.max(1, Number(timeoutMs) || 15000));
    const finish = (media) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      resolve(media);
    };
    image.crossOrigin = 'anonymous';
    image.onload = () => finish({ kind: 'image', source: image });
    image.onerror = () => finish(null);
    try { image.src = url; } catch { finish(null); }
  });
}

function waitForRenderAudio(audio, timeoutMs = 15000) {
  if (!audio) return Promise.resolve(false);
  if (audio.readyState >= 3) return Promise.resolve(true);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ready) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      audio.removeEventListener('canplay', onReady);
      audio.removeEventListener('error', onError);
      resolve(ready);
    };
    const onReady = () => finish(true);
    const onError = () => finish(false);
    const timeout = window.setTimeout(() => finish(false), Math.max(1, Number(timeoutMs) || 15000));
    audio.addEventListener('canplay', onReady, { once: true });
    audio.addEventListener('error', onError, { once: true });
    try {
      audio.load();
      if (audio.readyState >= 3) finish(true);
    } catch {
      finish(false);
    }
  });
}

function loadRenderMedia(item, timeoutMs = 15000) {
  if (!item) return Promise.resolve(null);
  if (item.type !== 'video' || !item.url) return loadRenderImage(item.preview || item.url);
  return new Promise((resolve) => {
    const video = document.createElement('video');
    let settled = false;
    const timeout = window.setTimeout(() => usePreview(), Math.max(1, Number(timeoutMs) || 15000));
    const finish = (media) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      resolve(media);
    };
    const usePreview = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      loadRenderImage(item.preview).then(resolve).catch(() => resolve(null));
    };
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.loop = false;
    video.playsInline = true;
    video.preload = 'auto';
    video.onloadeddata = () => {
      video.play().catch(() => {});
      finish({ kind: 'video', source: video });
    };
    video.onerror = usePreview;
    try {
      video.src = item.url;
      video.load();
    } catch {
      usePreview();
    }
  });
}

function drawCoverMedia(ctx, media, width, height, offset = 0, zoom = 0, offsetY = 0) {
  if (!media?.source) return false;
  const source = media.source;
  const sourceWidth = source.videoWidth || source.naturalWidth || source.width;
  const sourceHeight = source.videoHeight || source.naturalHeight || source.height;
  if (!sourceWidth || !sourceHeight) return false;
  const scale = Math.max(width / sourceWidth, height / sourceHeight) * (1 + Math.max(0, Math.min(0.12, zoom)));
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  const x = (width - drawWidth) / 2 + offset;
  const y = (height - drawHeight) / 2 + offsetY;
  ctx.drawImage(source, x, y, drawWidth, drawHeight);
  return true;
}

function createAmbientMusic(audioContext, destination, duration, plan = {}) {
  const musicGain = audioContext.createGain();
  const volumePercent = Math.max(0, Math.min(100, Number.isFinite(Number(plan.musicVolume)) ? Number(plan.musicVolume) : 100));
  const peakGain = plan.musicMuted !== false ? 0.0001 : 0.035 * (volumePercent / 100);
  musicGain.gain.setValueAtTime(0.0001, audioContext.currentTime);
  if (peakGain > 0.0001) {
    musicGain.gain.exponentialRampToValueAtTime(peakGain, audioContext.currentTime + 1.2);
    musicGain.gain.setValueAtTime(peakGain, audioContext.currentTime + Math.max(1.2, duration - 1.5));
    musicGain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + duration);
  }
  musicGain.connect(destination);

  const oscillators = [
    [110, 'sine'],
    [164.81, 'sine'],
    [220, 'triangle']
  ].map(([frequency, type], index) => {
    const oscillator = audioContext.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
    oscillator.detune.setValueAtTime(index * 4, audioContext.currentTime);
    oscillator.connect(musicGain);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
    return oscillator;
  });
  return { stop: () => oscillators.forEach((oscillator) => { try { oscillator.stop(); } catch {} }) };
}

function buildCaptionSegments(text, durationSeconds) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const chunks = [];
  for (let index = 0; index < words.length; index += 6) chunks.push(words.slice(index, index + 6));
  const totalWords = words.length;
  let cursor = 0;
  return chunks.map((chunk, index) => {
    const start = cursor;
    const span = index === chunks.length - 1
      ? durationSeconds - cursor
      : durationSeconds * (chunk.length / totalWords);
    cursor += span;
    return { start, end: cursor, text: chunk.join(' ') };
  });
}

function waitForRecorderFinalization(finished, timeoutMs = 20000) {
  let timeoutId;
  const timeout = new Promise((_, reject) => {
    timeoutId = window.setTimeout(() => {
      reject(new Error('Your browser did not finish encoding the video in time. The render was stopped safely. Try Standard quality, a shorter video, or fewer large media files.'));
    }, timeoutMs);
  });
  return Promise.race([finished, timeout]).finally(() => {
    if (timeoutId !== undefined) window.clearTimeout(timeoutId);
  });
}

async function inspectRenderedVideoBlob(blob, timeoutMs = 12000) {
  if (!(blob instanceof Blob) || blob.size === 0) {
    throw new Error('The video export is empty. Please render again.');
  }
  if (!String(blob.type || '').startsWith('video/')) {
    throw new Error('The browser returned an unsupported video file. Please render again.');
  }
  const previewUrl = URL.createObjectURL(blob);
  const probe = document.createElement('video');
  probe.preload = 'auto';
  probe.muted = true;
  probe.playsInline = true;
  try {
    await new Promise((resolve, reject) => {
      let settled = false;
      const finish = (error) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        probe.removeEventListener('loadeddata', onReady);
        probe.removeEventListener('error', onError);
        if (error) reject(error);
        else resolve();
      };
      const onReady = () => finish();
      const onError = () => finish(new Error('The rendered file could not be decoded for preview. Try Standard quality or render again.'));
      const timeoutId = window.setTimeout(() => finish(new Error('The rendered file could not be checked in time. Try Standard quality or a shorter video.')), timeoutMs);
      probe.addEventListener('loadeddata', onReady, { once: true });
      probe.addEventListener('error', onError, { once: true });
      probe.src = previewUrl;
      probe.load();
    });
    if (!(probe.videoWidth > 0 && probe.videoHeight > 0)) {
      throw new Error('The rendered file has no readable video dimensions. Please render again.');
    }
    return {
      width: probe.videoWidth,
      height: probe.videoHeight,
      duration: Number.isFinite(probe.duration) && probe.duration > 0 ? probe.duration : null,
      sizeBytes: blob.size,
      mimeType: blob.type
    };
  } finally {
    probe.pause();
    probe.removeAttribute('src');
    probe.load();
    URL.revokeObjectURL(previewUrl);
  }
}

async function renderVisualDraft(plan, onProgress = () => {}, options = {}) {
  const isCancelled = () => typeof options.shouldCancel === 'function' ? Boolean(options.shouldCancel()) : renderCancelRequested;
  const renderFormat = ['landscape', 'square', 'portrait'].includes(options.format) ? options.format : format.value;
  if (!('MediaRecorder' in window)) throw new Error('This browser does not support video rendering.');
  const audioContext = new AudioContext();
  await audioContext.resume();
  const audioDestination = audioContext.createMediaStreamDestination();
  const sourceScenes = plan.scenes || [];
  const narrationDuration = Number(plan.audioDurationSeconds);
  const scenes = plan.voiceoverAudio?.url && Number.isFinite(narrationDuration) && narrationDuration > 0
    ? fitScenesToAudioDuration(sourceScenes, narrationDuration)
    : sourceScenes;
  // Keep short fitted scenes below two seconds when needed. A two-second floor can
  // stretch the video beyond the narration and leave the final section silent.
  const sceneDurations = scenes.map((scene) => Math.max(0.25, Math.min(120, Number(scene.durationSeconds) || 3)));
  const totalDuration = Math.max(1, sceneDurations.reduce((sum, seconds) => sum + seconds, 0));
  const audioCaptions = Array.isArray(plan.audioCaptions)
    ? plan.audioCaptions.filter(caption => caption && Number.isFinite(Number(caption.start)) && Number.isFinite(Number(caption.end)) && Number(caption.end) > Number(caption.start) && typeof caption.text === 'string' && caption.text.trim())
    : [];
  const audioCaptionEnd = audioCaptions.length ? Math.max(...audioCaptions.map(caption => Number(caption.end))) : 0;
  const audioCaptionScale = plan.voiceoverSync === 'fit' && audioCaptionEnd > 0 ? totalDuration / audioCaptionEnd : 1;
  onProgress(0, 0, scenes.length);
  const ambientMusic = createAmbientMusic(audioContext, audioDestination, totalDuration, plan);
  let voiceoverElement = null;
  if (plan.voiceoverAudio?.url) {
    voiceoverElement = document.createElement('audio');
    voiceoverElement.preload = 'auto';
    voiceoverElement.src = plan.voiceoverAudio.url;
    const voiceoverSource = audioContext.createMediaElementSource(voiceoverElement);
    const voiceoverGain = audioContext.createGain();
    const voiceoverVolume = Math.max(0, Math.min(100, Number.isFinite(Number(plan.voiceoverVolume)) ? Number(plan.voiceoverVolume) : 100));
    voiceoverGain.gain.value = voiceoverVolume / 100;
    voiceoverSource.connect(voiceoverGain);
    voiceoverGain.connect(audioDestination);
    if (plan.voiceoverSync === 'fit') {
      const setNarrationRate = () => {
        if (Number.isFinite(voiceoverElement.duration) && voiceoverElement.duration > 0) {
          voiceoverElement.playbackRate = Math.max(0.5, Math.min(2, voiceoverElement.duration / totalDuration));
        }
      };
      voiceoverElement.addEventListener('loadedmetadata', setNarrationRate, { once: true });
      setNarrationRate();
    }
  }
  let backgroundMusicElement = null;
  if (plan.backgroundMusicAudio?.url) {
    backgroundMusicElement = document.createElement('audio');
    backgroundMusicElement.preload = 'auto';
    backgroundMusicElement.loop = true;
    backgroundMusicElement.src = plan.backgroundMusicAudio.url;
    const musicSource = audioContext.createMediaElementSource(backgroundMusicElement);
    const trackGain = audioContext.createGain();
    const trackVolume = Math.max(0, Math.min(100, Number.isFinite(Number(plan.backgroundMusicVolume)) ? Number(plan.backgroundMusicVolume) : 100));
    const duckMusic = Boolean(plan.voiceoverAudio?.url && plan.voiceoverDucking !== false);
    trackGain.gain.value = plan.backgroundMusicMuted === true ? 0 : (trackVolume / 100) * (duckMusic ? 0.3 : 1);
    musicSource.connect(trackGain);
    trackGain.connect(audioDestination);
  }
  const canvas = document.createElement('canvas');
  const highQuality = plan.renderQuality === 'high';
  const mobileRender = window.matchMedia?.('(max-width: 768px), (pointer: coarse)').matches
    || (Number(navigator.deviceMemory) > 0 && Number(navigator.deviceMemory) <= 4);
  const dimensions = renderFormat === 'landscape'
    ? (mobileRender ? (highQuality ? [960, 540] : [854, 480]) : (highQuality ? [1920, 1080] : [1280, 720]))
    : renderFormat === 'square'
      ? (mobileRender ? (highQuality ? [720, 720] : [540, 540]) : (highQuality ? [1080, 1080] : [720, 720]))
      : (mobileRender ? (highQuality ? [720, 1280] : [540, 960]) : (highQuality ? [1080, 1920] : [720, 1280]));
  [canvas.width, canvas.height] = dimensions;
  // Desynchronized canvas contexts reduce compositor back-pressure during live capture.
  const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true }) || canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Your browser could not create the video render canvas. Close other tabs and try again.');
  const frameRate = mobileRender ? 24 : 30;
  const videoStream = canvas.captureStream(frameRate);
  const combinedStream = new MediaStream([...videoStream.getVideoTracks(), ...audioDestination.stream.getAudioTracks()]);
  // Prefer VP8 on mobile: it is broadly hardware-decoded and less prone to playback
  // stalls on mid-range Android devices. Keep VP9 as the desktop preference.
  const mimeCandidates = mobileRender
    ? ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm']
    : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const mimeType = mimeCandidates.find((type) => MediaRecorder.isTypeSupported(type)) || 'video/webm';
  const videoBitrate = mobileRender ? (highQuality ? 2800000 : 1600000) : (highQuality ? 6500000 : 3500000);
  const recorder = new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: videoBitrate, audioBitsPerSecond: 96000 });
  const chunks = [];
  recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
  let recorderFailure = null;
  const finished = new Promise((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
    recorder.onerror = () => {
      recorderFailure = new Error('The browser could not finish encoding this video. Try Standard quality or a shorter video.');
      reject(recorderFailure);
    };
  });
  recorder.start(1000);
  let resourcesCleaned = false;
  const cleanupRender = async () => {
    if (resourcesCleaned) return;
    resourcesCleaned = true;
    try { ambientMusic.stop(); } catch {}
    for (const audio of [voiceoverElement, backgroundMusicElement]) {
      if (!audio) continue;
      try { audio.pause(); audio.removeAttribute('src'); audio.load(); } catch {}
    }
    for (const stream of [videoStream, audioDestination.stream, combinedStream]) {
      try { stream.getTracks().forEach(track => track.stop()); } catch {}
    }
    try { if (audioContext.state !== 'closed') await audioContext.close(); } catch {}
  };
  const abortRender = async (message) => {
    try { if (recorder.state !== 'inactive') recorder.stop(); } catch {}
    await waitForRecorderFinalization(finished, 5000).catch(() => {});
    await cleanupRender();
    throw new Error(message);
  };
  try {
  const media = (plan.media || []).filter((item) => item.preview || item.url);
  const sceneMedia = await Promise.all(scenes.map((scene, index) => {
    const assignedIndex = Number.isInteger(scene.mediaIndex) ? scene.mediaIndex : -1;
    const item = assignedIndex >= 0 && assignedIndex < media.length
      ? media[assignedIndex]
      : media.length ? media[index % media.length] : null;
    return loadRenderMedia(item);
  }));
  if (isCancelled()) throw new Error('Render cancelled by creator.');
  // Start audio only after scene media has loaded. This keeps narration time zero
  // aligned with the first rendered scene instead of losing audio during media loading.
  if (voiceoverElement) {
    const narrationReady = await waitForRenderAudio(voiceoverElement);
    if (!narrationReady) await abortRender('Narration audio could not be loaded. Check the audio file or connection and try rendering again.');
    voiceoverElement.currentTime = 0;
    try {
      await voiceoverElement.play();
    } catch {
      await abortRender('Narration audio could not start. Check your browser audio permission and try rendering again.');
    }
  }
  if (backgroundMusicElement) {
    const musicReady = await waitForRenderAudio(backgroundMusicElement, 8000);
    if (musicReady) {
      backgroundMusicElement.currentTime = 0;
      await backgroundMusicElement.play().catch(() => {});
    }
  }
  let elapsedBeforeScene = 0;
  let thumbnailPromise = null;
  const previousFrame = document.createElement('canvas');
  previousFrame.width = canvas.width; previousFrame.height = canvas.height;
  const previousFrameContext = previousFrame.getContext('2d');
  for (let index = 0; index < scenes.length; index += 1) {
    if (isCancelled()) throw new Error('Render cancelled by creator.');
    const scene = scenes[index];
    const activeMedia = sceneMedia[index];
    let videoTrimStart = 0;
    let videoTrimEnd = 0;
    if (activeMedia?.kind === 'video') {
      const video = activeMedia.source;
      const sourceDuration = Number.isFinite(video.duration) ? video.duration : 0;
      videoTrimStart = Math.max(0, Math.min(Number(scene.mediaTrimStartSeconds) || 0, Math.max(0, sourceDuration - 0.1)));
      const requestedEnd = Number(scene.mediaTrimEndSeconds) || 0;
      videoTrimEnd = requestedEnd > videoTrimStart
        ? Math.min(requestedEnd, sourceDuration || requestedEnd)
        : sourceDuration;
      if (!videoTrimEnd || videoTrimEnd <= videoTrimStart) videoTrimEnd = sourceDuration || videoTrimStart + 1;
      video.pause();
      try {
        video.currentTime = videoTrimStart;
        await new Promise((resolve) => {
          const done = () => { video.removeEventListener('seeked', done); resolve(); };
          video.addEventListener('seeked', done, { once: true });
          window.setTimeout(done, 900);
        });
      } catch {}
      video.play().catch(() => {});
    }
    const sceneLength = sceneDurations[index] * 1000;
        const captionSegments = buildCaptionSegments(scene.narration, sceneDurations[index]);
    const started = performance.now();
    let lastProgressUpdate = 0;
    onProgress(elapsedBeforeScene / totalDuration, index + 1, scenes.length);
    while (performance.now() - started < sceneLength) {
      if (isCancelled()) throw new Error('Render cancelled by creator.');
      if (recorderFailure) throw recorderFailure;
      const frameNow = performance.now();
      const elapsedSceneSeconds = (frameNow - started) / 1000;
      const progress = Math.min(elapsedSceneSeconds / sceneDurations[index], 1);
      if (frameNow - lastProgressUpdate >= 200) {
        onProgress(Math.min(1, (elapsedBeforeScene + elapsedSceneSeconds) / totalDuration), index + 1, scenes.length);
        lastProgressUpdate = frameNow;
      }
      // Scene media is the complete visual frame. Do not paint a decorative
      // gradient or secondary background underneath AI-generated images.
      if (activeMedia?.kind === 'video' && videoTrimEnd > videoTrimStart && activeMedia.source.currentTime >= videoTrimEnd - 0.04) {
        try { activeMedia.source.currentTime = videoTrimStart; activeMedia.source.play().catch(() => {}); } catch {}
      }
      if (sceneMedia[index]) {
        ctx.save();
        ctx.globalAlpha = 1;
        const motionOptions = ['zoom-in', 'zoom-out', 'pan-left', 'pan-right', 'pan-up', 'pan-down', 'static'];
        const requestedMotion = [...motionOptions, 'random'].includes(scene.motionStyle)
          ? scene.motionStyle
          : ([...motionOptions, 'random'].includes(plan.motionStyle) ? plan.motionStyle : 'zoom-in');
        const motionStyle = requestedMotion === 'random'
          ? motionOptions[Math.floor(Math.random() * motionOptions.length)]
          : requestedMotion;
        const motionOffset = motionStyle === 'pan-left' ? -progress * 64 : motionStyle === 'pan-right' ? progress * 64 : 0;
        const motionOffsetY = motionStyle === 'pan-up' ? -progress * 64 : motionStyle === 'pan-down' ? progress * 64 : 0;
        const motionZoom = motionStyle === 'zoom-in' ? progress * 0.055 : motionStyle === 'zoom-out' ? (1 - progress) * 0.055 : 0;
        drawCoverMedia(ctx, sceneMedia[index], canvas.width, canvas.height, motionOffset, motionZoom, motionOffsetY);
        ctx.restore();

      }
      const margin = canvas.width * 0.072;
      const maxTextWidth = canvas.width - margin * 2;

      ctx.fillStyle = '#f5f3ef'; ctx.font = `800 ${Math.round(canvas.width * .065)}px Arial`;
      if (index === 0 && plan.title) {
        const titleLines = wrapCanvasText(ctx, plan.title, maxTextWidth);
        const titleY = canvas.height * .36;
        const titleLineHeight = canvas.width * .08;
        titleLines.slice(0, 4).forEach((line, lineIndex) => ctx.fillText(line, margin, titleY + lineIndex * titleLineHeight));
      }
      ctx.fillStyle = '#d6c1bc'; ctx.font = `400 ${Math.round(canvas.width * .033)}px Arial`;
      if (plan.captionEnabled !== false && (audioCaptions.length || captionSegments.length)) {
        const absoluteElapsed = elapsedBeforeScene + elapsedSceneSeconds;
        const activeCaption = audioCaptions.length
          ? audioCaptions.find((segment) => absoluteElapsed >= Number(segment.start) * audioCaptionScale && absoluteElapsed < Number(segment.end) * audioCaptionScale)
          : captionSegments.find((segment) => elapsedSceneSeconds >= segment.start && elapsedSceneSeconds < segment.end);
        // Preserve silence: never force the first or last phrase into an unrelated timing gap.
        if (activeCaption && typeof activeCaption.text === 'string' && activeCaption.text.trim()) {
        const captionStyle = ['clean', 'bold', 'minimal'].includes(plan.captionStyle) ? plan.captionStyle : 'clean';
        const captionSize = ['small', 'medium', 'large'].includes(plan.captionSize) ? plan.captionSize : 'medium';
        const captionScale = (captionStyle === 'bold' ? 0.035 : captionStyle === 'minimal' ? 0.024 : 0.029)
          * ({ small: 0.82, medium: 1, large: 1.22 }[captionSize]);
        const captionFontSize = Math.max(18, Math.round(canvas.width * captionScale));
        ctx.save();
        ctx.font = `${captionStyle === 'minimal' ? 600 : 800} ${captionFontSize}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const captionLines = wrapCanvasText(ctx, activeCaption.text, canvas.width * 0.82).slice(0, 2);
        const lineHeight = captionFontSize * 1.25;
        const boxWidth = Math.min(canvas.width * 0.9, Math.max(...captionLines.map((line) => ctx.measureText(line).width), 0) + canvas.width * 0.06);
        const boxHeight = captionLines.length * lineHeight + captionFontSize * 0.8;
        const boxX = (canvas.width - boxWidth) / 2;
        const captionPosition = ['top', 'center', 'bottom'].includes(plan.captionPosition) ? plan.captionPosition : 'bottom';
        const boxY = canvas.height * ({ top: 0.16, center: 0.48, bottom: 0.75 }[captionPosition]);
        if (captionStyle !== 'minimal') {
          ctx.fillStyle = captionStyle === 'bold' ? 'rgba(255, 112, 70, 0.94)' : 'rgba(0, 0, 0, 0.76)';
          ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
        } else {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
          ctx.shadowBlur = Math.max(5, captionFontSize * 0.28);
        }
        ctx.fillStyle = /^#[0-9a-f]{6}$/i.test(plan.captionColor || '') ? plan.captionColor : (captionStyle === 'bold' ? '#17100e' : '#ffffff');
        captionLines.forEach((line, lineIndex) => ctx.fillText(line, canvas.width / 2, boxY + captionFontSize * 0.4 + lineHeight * (lineIndex + 0.5)));
        ctx.restore();
        }
      }
      const requestedTransition = ['cut', 'dissolve', 'fade', 'slide', 'random'].includes(scene.transition) ? scene.transition : 'cut';
      const transition = requestedTransition === 'random'
        ? ['cut', 'dissolve', 'fade', 'slide'][Math.floor(Math.random() * 4)]
        : requestedTransition;
      if (index > 0 && ['dissolve', 'fade', 'slide'].includes(transition)) {
        const transitionMs = Math.max(200, Math.min(2000, (Number(scene.transitionDurationSeconds) || 0.7) * 1000));
        const transitionProgress = Math.min((performance.now() - started) / transitionMs, 1);
        if (transitionProgress < 1) {
          ctx.save();
          if (transition === 'dissolve') {
            ctx.globalAlpha = 1 - transitionProgress;
            ctx.drawImage(previousFrame, 0, 0, canvas.width, canvas.height);
          } else if (transition === 'fade') {
            ctx.fillStyle = `rgba(0, 0, 0, ${1 - transitionProgress})`;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          } else {
            ctx.drawImage(previousFrame, -transitionProgress * canvas.width, 0, canvas.width, canvas.height);
          }
          ctx.restore();
        }
      }
      if (!thumbnailPromise) {
        thumbnailPromise = new Promise((resolve) => {
          try { canvas.toBlob(resolve, 'image/png'); } catch { resolve(null); }
        });
      }
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    previousFrameContext.clearRect(0, 0, canvas.width, canvas.height);
    previousFrameContext.drawImage(canvas, 0, 0, canvas.width, canvas.height);
    elapsedBeforeScene += sceneDurations[index];
    onProgress(Math.min(1, elapsedBeforeScene / totalDuration), index + 1, scenes.length);
  }
  recorder.stop();
  const result = await waitForRecorderFinalization(finished, 20000);
  if (isCancelled()) throw new Error('Render cancelled by creator.');
  const thumbnail = thumbnailPromise ? await thumbnailPromise : null;
  await cleanupRender();
  return { video: result, thumbnail };
  } catch (error) {
    try { if (recorder.state !== 'inactive') recorder.stop(); } catch {}
    await waitForRecorderFinalization(finished, 5000).catch(() => {});
    await cleanupRender();
    throw error;
  }
}

window.neovidaiRenderVisualDraft = renderVisualDraft;

renderButton.addEventListener('click', async () => {
  if (!currentPlan) return;
  renderCancelRequested = false;
  cancelRenderButton.hidden = false;
  renderProgressPanel.hidden = false;
  renderProgressBar.value = 0;
  renderProgressLabel.textContent = 'Preparing your video…';
  renderProgressDetail.textContent = 'Loading scene visuals and audio. Keep this page open while rendering.';
  const renderStartedAt = Date.now();
  renderButton.disabled = true;
  renderButton.setAttribute('aria-busy', 'true');
  renderButton.textContent = '◌ Rendering draft…';
  try {
    if (projectSavePromise) await projectSavePromise;
    await recordRenderHistory('started');
    await setCurrentProjectStatus('rendering');
    const planToRender = currentPlan;
    clearRenderedDraft();
    const renderResult = await renderVisualDraft(planToRender, (progress, scene, totalScenes) => {
      const percent = Math.max(0, Math.min(100, Math.round(progress * 100)));
      renderProgressBar.value = percent;
      renderButton.textContent = progress >= 1
        ? '◌ Finalizing video file… please keep this page open'
        : '◌ Rendering scene ' + scene + ' of ' + totalScenes + ' · ' + percent + '%';
      if (progress >= 1) {
        renderProgressLabel.textContent = 'Finalizing video file… 100%';
        renderProgressDetail.textContent = 'The video is being encoded and assembled. This last step can take a little longer on phones. Keep this page open.';
      } else {
        const elapsed = (Date.now() - renderStartedAt) / 1000;
        const remaining = progress > 0 ? Math.max(0, Math.ceil(elapsed / progress * (1 - progress))) : 0;
        const eta = remaining >= 60 ? Math.floor(remaining / 60) + 'm ' + (remaining % 60) + 's' : remaining + 's';
        renderProgressLabel.textContent = 'Rendering video · ' + percent + '%';
        renderProgressDetail.textContent = 'Scene ' + scene + ' of ' + totalScenes + ' · approximately ' + (progress > 0 ? eta : 'calculating…') + ' remaining.';
      }
    });
    if (currentPlan !== planToRender) {
      renderButton.disabled = false;
      renderButton.removeAttribute('aria-busy');
      renderButton.textContent = '▶ Render free video draft';
      showToast('Your project changed during rendering. The outdated draft was discarded; render again.');
      return;
    }
    const blob = renderResult.video;
    renderProgressLabel.textContent = 'Checking exported video…';
    renderProgressDetail.textContent = 'Verifying that the file is readable before making it available to download.';
    const outputInfo = await inspectRenderedVideoBlob(blob);
    draftBlob = blob;
    if (draftUrl) URL.revokeObjectURL(draftUrl);
    draftUrl = URL.createObjectURL(blob);
    draftPreview.src = draftUrl;
    draftPreview.hidden = false;
    downloadLink.href = draftUrl;
    downloadLink.hidden = false;
    if (renderResult.thumbnail) {
      thumbnailSourceBlob = renderResult.thumbnail;
      if (thumbnailHeadline) thumbnailHeadline.value = String(currentPlan?.title || planTitle?.textContent || 'A story worth watching').slice(0, 110);
      if (thumbnailKicker) thumbnailKicker.value = '';
      if (thumbnailTheme) thumbnailTheme.value = currentPlan?.creativeDirection === 'documentary' ? 'documentary' : 'cinematic';
      if (thumbnailStudio) thumbnailStudio.hidden = false;
      await refreshProfessionalThumbnail();
    }
    // A YouTube upload requires the HTTPS MP4 asset created by Cloudinary.
    // Keep the upload action visible after rendering so the creator can create
    // that asset before publishing.
    uploadButton.hidden = false;
    uploadButton.disabled = false;
    uploadButton.textContent = '☁ Save to Cloudinary';
    renderButton.disabled = false;
    renderButton.removeAttribute('aria-busy');
    renderButton.textContent = '↻ Render again';
    renderProgressBar.value = 100;
    renderProgressLabel.textContent = 'Video ready · 100%';
    const durationLabel = outputInfo.duration ? Math.round(outputInfo.duration) + ' sec' : 'duration unavailable in browser metadata';
    const sizeLabel = (outputInfo.sizeBytes / (1024 * 1024)).toFixed(1) + ' MB';
    renderProgressDetail.textContent = outputInfo.width + ' × ' + outputInfo.height + ' · ' + durationLabel + ' · ' + sizeLabel + '. File opened successfully for preview.';
    let renderMessage = 'Video checked: ' + outputInfo.width + ' × ' + outputInfo.height + ', ' + sizeLabel + '. Ready to preview or download.';
    try { await setCurrentProjectStatus('rendered'); }
    catch (error) { renderMessage = 'Video rendered, but project status could not be updated: ' + error.message; }
    await recordRenderHistory('completed');
    showToast(renderMessage);
  } catch (error) {
    try { await setCurrentProjectStatus('render_failed'); } catch {}
    try { await recordRenderHistory('failed', error.message); } catch {}
    renderProgressLabel.textContent = 'Render stopped or failed';
    renderProgressDetail.textContent = error.message + ' You can try again after checking your scene media and available device memory.';
    renderButton.disabled = false;
    renderButton.removeAttribute('aria-busy');
    renderButton.textContent = '▶ Render free video draft';
    showToast(error.message);
  } finally {
    cancelRenderButton.hidden = true;
    cancelRenderButton.disabled = false;
    cancelRenderButton.textContent = 'Cancel render';
  }
});

cancelRenderButton.addEventListener('click', () => { renderCancelRequested = true; cancelRenderButton.disabled = true; cancelRenderButton.textContent = 'Cancelling…'; });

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
    if (currentProjectId) {
      const saved = await fetch(`/api/projects?id=${encodeURIComponent(currentProjectId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ render_asset: { secure_url: data.secure_url, public_id: data.public_id, format: data.format, duration: data.duration } })
      });
      const savedData = await saved.json();
      if (!saved.ok) throw new Error(savedData.error || 'Video uploaded, but its project record could not be updated.');
      await loadProjects();
    }
    mp4Link.href = data.secure_url.replace('/video/upload/', '/video/upload/fl_attachment,f_mp4/').replace(/\.[^/.]+$/, '.mp4');
    mp4Link.hidden = false;
    if (currentPlan) {
      currentPlan = { ...currentPlan, mp4Url: mp4Link.href };
      window.neovidaiPlan = currentPlan;
      if (window.neovidaiSaveCurrentPlan) await window.neovidaiSaveCurrentPlan(currentPlan);
    }
    uploadButton.textContent = '✓ Saved to Cloudinary';
    await refreshYouTubeStatus();
    showToast('Video saved to Cloudinary. Its MP4 version is ready for your explicit YouTube publishing approval.');
  } catch (error) {
    uploadButton.disabled = false;
    uploadButton.textContent = '☁ Save to Cloudinary';
    showToast(error.message);
  }
});

updatePreview();
checkAccount();

window.addEventListener('neovidai:plan-updated', (event) => {
  if (!event.detail?.plan) return;
  currentPlan = event.detail.plan;
  if (event.detail.source !== 'publishing' && draftBlob) {
    clearRenderedDraft();
    renderButton.disabled = false;
    renderButton.textContent = '▶ Render free video draft';
    setCurrentProjectStatus('script_ready').catch((error) => showToast('Edits are active, but project status could not be updated: ' + error.message));
    showToast('Your edits changed. Render again to update the video draft.');
  }
});
