(function () {
  'use strict';

  const form = document.getElementById('videoSeriesForm');
  if (!form) return;

  const narrationInput = document.getElementById('seriesNarration');
  const partCountInput = document.getElementById('seriesPartCount');
  const splitButton = document.getElementById('splitSeriesButton');
  const resultPanel = document.getElementById('seriesSplitResult');
  const resultSummary = document.getElementById('seriesSplitSummary');
  const resultWarning = document.getElementById('seriesSplitWarning');
  const partsList = document.getElementById('seriesPartsList');
  const clearButton = document.getElementById('clearSeriesButton');
  const generatePlansButton = document.getElementById('generateSeriesPlansButton');
  const plansStatus = document.getElementById('seriesPlansStatus');
  const audioInput = document.getElementById('seriesAudioFile');
  const transcribeButton = document.getElementById('transcribeSeriesAudio');
  const audioStatus = document.getElementById('seriesAudioStatus');
  const progressPanel = document.getElementById('seriesTranscriptionProgress');
  const progressBar = document.getElementById('seriesTranscriptionBar');
  const progressLabel = document.getElementById('seriesTranscriptionLabel');
  const progressDetail = document.getElementById('seriesTranscriptionDetail');
  const helper = window.NEOVIDAIVideoSeries;

  let currentParts = [];
  let partCardNodes = [];
  let sourceAudioFile = null;
  let transcriptionResult = null;
  let activeSeriesRender = null;
  let draftSaveQueue = Promise.resolve();
  let draftCleared = false;
  const draftDatabaseName = 'neovidai-video-series';
  const draftStoreName = 'drafts';

  function openDraftDatabase() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('Local draft storage is unavailable in this browser.'));
      const request = indexedDB.open(draftDatabaseName, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(draftStoreName)) request.result.createObjectStore(draftStoreName);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Could not open local draft storage.'));
    });
  }

  async function writeStoredDraft(record) {
    const db = await openDraftDatabase();
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(draftStoreName, 'readwrite');
        tx.objectStore(draftStoreName).put(record, 'active');
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error || new Error('Could not save the series draft.'));
        tx.onabort = () => reject(tx.error || new Error('Series draft save was interrupted.'));
      });
    } finally { db.close(); }
  }

  async function readStoredDraft() {
    const db = await openDraftDatabase();
    try {
      return await new Promise((resolve, reject) => {
        const request = db.transaction(draftStoreName, 'readonly').objectStore(draftStoreName).get('active');
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error || new Error('Could not restore the series draft.'));
      });
    } finally { db.close(); }
  }

  async function clearStoredDraft() {
    const db = await openDraftDatabase();
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(draftStoreName, 'readwrite');
        tx.objectStore(draftStoreName).delete('active');
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error || new Error('Could not clear the saved draft.'));
      });
    } finally { db.close(); }
  }

  function updateDraft() {
    if (draftCleared) return;
    const snapshot = {
      parts: currentParts.map((part) => {
        const scenePlan = part.scenePlan ? { ...part.scenePlan } : null;
        if (scenePlan) delete scenePlan.media;
        return { ...part, scenePlan, renderUrl: null, thumbnailUrl: null, customThumbnailUrl: null, rendering: false, renderCancelled: false };
      }),
      sourceNarration: narrationInput.value,
      requestedPartCount: Number(partCountInput.value) || 2,
      sourceAudioFile,
      transcription: transcriptionResult,
      savedAt: Date.now()
    };
    window.neovidaiVideoSeriesDraft = snapshot;
    draftSaveQueue = draftSaveQueue.then(() => writeStoredDraft(snapshot)).catch((error) => {
      if (audioStatus) audioStatus.textContent = 'Draft is available in this page, but local saving failed: ' + error.message;
    });
  }

  async function restoreDraft() {
    try {
      const saved = await readStoredDraft();
      if (!saved) return;
      narrationInput.value = saved.sourceNarration || '';
      partCountInput.value = String(saved.requestedPartCount || 3);
      sourceAudioFile = saved.sourceAudioFile || null;
      transcriptionResult = saved.transcription || null;
      currentParts = Array.isArray(saved.parts) ? saved.parts : [];
      if (!currentParts.length) {
        window.neovidaiVideoSeriesDraft = saved;
        return;
      }
      const totalWords = currentParts.reduce((sum, part) => sum + (Number(part.wordCount) || helper.countWords(part.narration)), 0);
      renderParts({ parts: currentParts, actualPartCount: currentParts.length, totalWords, warning: '' });
      currentParts.forEach((part, index) => {
        const card = partCardNodes[index];
        const controls = card?._seriesRender;
        if (!controls) return;
        if (part.scenePlan) {
          const status = card.querySelector('.series-scene-plan-status');
          const list = card.querySelector('.series-scene-plan-list');
          if (status) status.textContent = part.scenePlan.scenes.length + ' scenes restored.';
          if (list) part.scenePlan.scenes.forEach((scene, sceneIndex) => {
            const item = document.createElement('li');
            const title = document.createElement('strong');
            title.textContent = scene.title || 'Scene ' + (sceneIndex + 1);
            const detail = document.createElement('span');
            detail.textContent = scene.narration || scene.visualPrompt || scene.visual || 'Scene details are ready.';
            item.append(title, detail); list.append(item);
          });
          controls.renderButton.disabled = false;
        }
        if (part.customThumbnailFile) {
          part.customThumbnailUrl = URL.createObjectURL(part.customThumbnailFile);
          const preview = document.createElement('img');
          preview.src = part.customThumbnailUrl;
          preview.alt = 'Custom thumbnail for part ' + (index + 1);
          preview.className = 'series-custom-thumbnail-preview';
          card.querySelector('.series-custom-thumbnail')?.append(preview);
        }
        if (part.videoBlob) {
          part.renderUrl = URL.createObjectURL(part.videoBlob);
          const video = document.createElement('video');
          video.controls = true; video.playsInline = true; video.preload = 'metadata'; video.src = part.renderUrl;
          const download = document.createElement('a');
          download.className = 'download-link'; download.href = part.renderUrl;
          download.download = 'neovidai-part-' + (index + 1) + '.webm'; download.textContent = 'Download Part ' + (index + 1) + ' video';
          controls.output.append(video, download);
          controls.uploadButton.disabled = false;
        }
        if (part.thumbnailBlob) {
          part.thumbnailUrl = URL.createObjectURL(part.thumbnailBlob);
          const image = document.createElement('img');
          image.src = part.thumbnailUrl; image.alt = 'Generated thumbnail for part ' + (index + 1);
          controls.output.append(image);
        }
        if (part.mp4Url) {
          controls.uploadButton.textContent = '✓ Saved to Cloudinary';
          controls.publishButton.disabled = Boolean(part.youtubeUrl || part.youtubeVideoId || part.youtubeScheduledAt);
        }
        if (part.youtubeUrl) {
          controls.publishStatus.textContent = 'Published Part ' + (index + 1) + ': ' + part.youtubeUrl;
        } else if (part.youtubeScheduledAt) {
          controls.publishStatus.textContent = 'Scheduled for ' + part.youtubeScheduledAt + '. Publishing is locked to prevent an accidental duplicate.';
        }
      });
      if (audioStatus) audioStatus.textContent = 'Your previous Video Series Studio draft was restored from this device.';
      updateDraft();
    } catch (error) {
      if (audioStatus) audioStatus.textContent = 'Could not restore the saved series draft: ' + error.message;
    }
  }

  function renderParts(result) {
    partsList.replaceChildren();
    partCardNodes = [];
    currentParts = result.parts.map((part) => ({ ...part, customTitle: part.customTitle || part.title, scenePlan: part.scenePlan || null, renderUrl: null, thumbnailUrl: null, rendering: false, renderCancelled: false, customThumbnailFile: part.customThumbnailFile || null, customThumbnailUrl: null }));

    result.parts.forEach((part, index) => {
      const card = document.createElement('article');
      card.className = 'series-part-card';
      const heading = document.createElement('div');
      heading.className = 'series-part-heading';
      const label = document.createElement('span');
      label.className = 'series-part-number';
      label.textContent = 'PART ' + String(index + 1).padStart(2, '0');
      const duration = document.createElement('span');
      duration.className = 'muted small';
      duration.textContent = part.wordCount + ' words · approx. ' + Math.max(1, Math.ceil(part.estimatedDurationSeconds / 60)) + ' min';
      heading.append(label, duration);

      const titleLabel = document.createElement('label');
      titleLabel.textContent = 'Part title';
      const titleInput = document.createElement('input');
      titleInput.type = 'text';
      titleInput.maxLength = 100;
      titleInput.value = part.title;
      titleInput.setAttribute('aria-label', 'Title for part ' + (index + 1));
      titleInput.addEventListener('input', () => {
        currentParts[index].customTitle = titleInput.value;
        updateDraft();
      });
      titleLabel.append(titleInput);

      const narrationLabel = document.createElement('label');
      narrationLabel.textContent = 'Narration for this part';
      const narration = document.createElement('textarea');
      narration.rows = 5;
      narration.value = part.narration;
      narration.setAttribute('aria-label', 'Narration for part ' + (index + 1));
      narration.addEventListener('input', () => {
        currentParts[index].narration = narration.value;
        currentParts[index].wordCount = helper.countWords(narration.value);
        invalidatePartProduction(index, 'Narration changed. Generate a new scene plan and render this updated part.');
        const planStatus = card.querySelector('.series-scene-plan-status');
        if (planStatus) planStatus.textContent = 'Narration changed. Generate this part’s scene plan again.';
        duration.textContent = currentParts[index].wordCount + ' words · approx. ' + Math.max(1, Math.ceil(currentParts[index].wordCount / 2.3 / 60)) + ' min';
        updateDraft();
      });
      narrationLabel.append(narration);

      const note = document.createElement('p');
      note.className = 'series-part-note';
      note.textContent = 'Each part gets its own visuals, video render, preview and download. Render one part at a time to keep phone memory use manageable.';
      const renderActions = document.createElement('div');
      renderActions.className = 'series-render-actions';
      const renderButton = document.createElement('button');
      renderButton.type = 'button'; renderButton.className = 'primary-button';
      renderButton.textContent = 'Generate visuals & render this part';
      renderButton.disabled = true;
      renderButton.addEventListener('click', () => renderSeriesPart(index));
      const cancelButton = document.createElement('button');
      cancelButton.type = 'button'; cancelButton.className = 'secondary-button';
      cancelButton.textContent = 'Cancel this part'; cancelButton.hidden = true;
      cancelButton.addEventListener('click', () => { if (currentParts[index]) currentParts[index].renderCancelled = true; });
      const renderStatus = document.createElement('p');
      renderStatus.className = 'series-render-status'; renderStatus.setAttribute('role', 'status'); renderStatus.setAttribute('aria-live', 'polite');
      const renderProgress = document.createElement('progress');
      renderProgress.className = 'series-render-progress'; renderProgress.max = 100; renderProgress.value = 0; renderProgress.hidden = true;
      const output = document.createElement('div'); output.className = 'series-render-output';
      renderActions.append(renderButton, cancelButton);
      card._seriesRender = { renderButton, cancelButton, renderStatus, renderProgress, output };
      const thumbnailLabel = document.createElement('label');
      thumbnailLabel.className = 'series-custom-thumbnail';
      thumbnailLabel.textContent = 'Custom thumbnail for this part (PNG/JPEG, max 2 MB)';
      const thumbnailInput = document.createElement('input');
      thumbnailInput.type = 'file'; thumbnailInput.accept = 'image/png,image/jpeg,.png,.jpg,.jpeg';
      thumbnailInput.addEventListener('change', () => {
        const file = thumbnailInput.files && thumbnailInput.files[0];
        if (!file) return;
        if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 2 * 1024 * 1024) {
          thumbnailInput.value = '';
          renderStatus.textContent = 'Choose a PNG or JPEG image no larger than 2 MB.';
          return;
        }
        if (currentParts[index].customThumbnailUrl) URL.revokeObjectURL(currentParts[index].customThumbnailUrl);
        currentParts[index].customThumbnailFile = file;
        currentParts[index].customThumbnailUrl = URL.createObjectURL(file);
        const preview = document.createElement('img');
        preview.src = currentParts[index].customThumbnailUrl;
        preview.alt = 'Custom thumbnail for part ' + (index + 1);
        preview.className = 'series-custom-thumbnail-preview';
        const oldPreview = card.querySelector('.series-custom-thumbnail-preview');
        if (oldPreview) oldPreview.remove();
        thumbnailLabel.append(preview);
        renderStatus.textContent = 'Custom thumbnail selected for Part ' + (index + 1) + '. It will be available for this part’s YouTube publishing step.';
        updateDraft();
      });
      thumbnailLabel.append(thumbnailInput);
      const publishPanel = document.createElement('section');
      publishPanel.className = 'series-publish-panel';
      const uploadButton = document.createElement('button');
      uploadButton.type = 'button'; uploadButton.className = 'secondary-button';
      uploadButton.textContent = 'Save this part to Cloudinary'; uploadButton.disabled = true;
      uploadButton.addEventListener('click', () => uploadSeriesPart(index));
      const scheduleLabel = document.createElement('label');
      const scheduleToggle = document.createElement('input'); scheduleToggle.type = 'checkbox';
      scheduleToggle.addEventListener('change', () => { scheduleInput.hidden = !scheduleToggle.checked; });
      scheduleLabel.append(scheduleToggle, document.createTextNode(' Schedule this part on YouTube'));
      const scheduleInput = document.createElement('input');
      scheduleInput.type = 'datetime-local'; scheduleInput.hidden = true;
      const publishButton = document.createElement('button');
      publishButton.type = 'button'; publishButton.className = 'primary-button';
      publishButton.textContent = 'Publish this part to YouTube'; publishButton.disabled = true;
      publishButton.addEventListener('click', () => publishSeriesPart(index));
      const publishStatus = document.createElement('p');
      publishStatus.className = 'series-publish-status'; publishStatus.setAttribute('role', 'status'); publishStatus.setAttribute('aria-live', 'polite');
      publishPanel.append(uploadButton, scheduleLabel, scheduleInput, publishButton, publishStatus);
      card._seriesRender.uploadButton = uploadButton;
      card._seriesRender.publishButton = publishButton;
      card._seriesRender.scheduleToggle = scheduleToggle;
      card._seriesRender.scheduleInput = scheduleInput;
      card._seriesRender.publishStatus = publishStatus;
      const planPanel = document.createElement('section');
      planPanel.className = 'series-scene-plan';
      const planHeading = document.createElement('strong');
      planHeading.textContent = 'Scene plan';
      const planStatus = document.createElement('p');
      planStatus.className = 'series-scene-plan-status';
      planStatus.textContent = 'Not generated yet.';
      const sceneList = document.createElement('ol');
      sceneList.className = 'series-scene-plan-list';
      planPanel.append(planHeading, planStatus, sceneList);
      card.append(heading, titleLabel, narrationLabel, note, planPanel, renderActions, renderStatus, renderProgress, output, thumbnailLabel, publishPanel);
      partsList.append(card);
      partCardNodes.push(card);
    });

    resultSummary.textContent = result.actualPartCount + ' parts created · ' + result.totalWords + ' words total. Review and edit each part below.';
    resultWarning.textContent = result.warning || '';
    resultWarning.hidden = !result.warning;
    if (generatePlansButton) generatePlansButton.disabled = false;
    if (plansStatus) plansStatus.textContent = 'Generate a separate scene plan for each part. Plans are created one part at a time.';
    resultPanel.hidden = false;
    updateDraft();
  }

  function invalidatePartProduction(index, reason) {
    const part = currentParts[index];
    const controls = partCardNodes[index]?._seriesRender;
    if (!part || !controls) return;
    if (part.renderUrl) URL.revokeObjectURL(part.renderUrl);
    if (part.thumbnailUrl) URL.revokeObjectURL(part.thumbnailUrl);
    part.renderUrl = null;
    part.thumbnailUrl = null;
    part.videoBlob = null;
    part.thumbnailBlob = null;
    part.mp4Url = null;
    part.cloudinaryUrl = null;
    part.scenePlan = null;
    controls.output.replaceChildren();
    controls.renderProgress.hidden = true;
    controls.renderProgress.value = 0;
    controls.renderButton.disabled = true;
    controls.uploadButton.disabled = true;
    controls.uploadButton.textContent = 'Save this part to Cloudinary';
    controls.publishButton.disabled = true;
    controls.renderStatus.textContent = reason;
    if (part.youtubeUrl || part.youtubeVideoId || part.youtubeScheduledAt) {
      controls.publishStatus.textContent = 'The previously published or scheduled YouTube video is unchanged. This edited version must be rendered, uploaded and published separately.';
    } else {
      controls.publishStatus.textContent = 'Render and upload this updated part before publishing.';
    }
  }

  async function uploadSeriesPart(index) {
    const part = currentParts[index];
    const controls = partCardNodes[index]?._seriesRender;
    if (!part?.videoBlob || !controls || !window.neovidaiSeriesPublishing) return;
    controls.uploadButton.disabled = true;
    controls.uploadButton.textContent = 'Saving to Cloudinary…';
    controls.publishStatus.textContent = 'Uploading this part independently. Keep this page open.';
    try {
      const result = await window.neovidaiSeriesPublishing.upload(part.videoBlob, 'neovidai-part-' + (index + 1) + '.webm');
      part.mp4Url = result.mp4Url;
      part.cloudinaryUrl = result.secureUrl;
      controls.publishButton.disabled = false;
      controls.uploadButton.textContent = '✓ Saved to Cloudinary';
      controls.publishStatus.textContent = 'This part is saved and ready for its own YouTube publish or schedule action.';
      updateDraft();
    } catch (error) {
      controls.uploadButton.disabled = false;
      controls.uploadButton.textContent = 'Retry Cloudinary upload';
      controls.publishStatus.textContent = error.message;
    }
  }

  async function publishSeriesPart(index) {
    const part = currentParts[index];
    const controls = partCardNodes[index]?._seriesRender;
    if (!part?.mp4Url || !controls || !window.neovidaiSeriesPublishing) return;
    const scheduleValue = controls.scheduleToggle.checked ? controls.scheduleInput.value : '';
    let publishAt = null;
    if (controls.scheduleToggle.checked) {
      publishAt = scheduleValue ? new Date(scheduleValue) : null;
      if (!publishAt || !Number.isFinite(publishAt.getTime()) || publishAt.getTime() <= Date.now() + 60000) {
        controls.publishStatus.textContent = 'Choose a schedule time at least one minute in the future.';
        return;
      }
      if (!window.confirm('Schedule Part ' + (index + 1) + ' on YouTube for ' + publishAt.toLocaleString() + '?')) return;
    } else if (!window.confirm('Publish Part ' + (index + 1) + ' to YouTube now?')) return;
    controls.publishButton.disabled = true;
    controls.publishStatus.textContent = 'Publishing this part independently to YouTube…';
    try {
      const result = await window.neovidaiSeriesPublishing.publish({
        mp4Url: part.mp4Url,
        title: part.customTitle || 'Part ' + (index + 1),
        publishAt,
        thumbnailFile: part.customThumbnailFile || null,
        thumbnailUrl: part.customThumbnailFile ? null : part.thumbnailUrl
      });
      part.youtubeUrl = result.url || '';
      part.youtubeVideoId = result.id || '';
      part.youtubeScheduledAt = result.scheduledAt || (publishAt ? publishAt.toISOString() : null);
      controls.publishStatus.textContent = (result.scheduled ? 'Scheduled' : 'Published') + ' Part ' + (index + 1) + ': ' + (result.url || 'YouTube accepted the video.') + (result.thumbnailWarning || '');
      if (result.url) {
        const link = document.createElement('a');
        link.href = result.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
        link.textContent = 'Open Part ' + (index + 1) + ' on YouTube';
        controls.publishStatus.append(document.createTextNode(' '), link);
      }
      updateDraft();
    } catch (error) {
      controls.publishStatus.textContent = error.message;
      controls.publishButton.disabled = false;
    }
  }

  async function renderSeriesPart(index) {
    const part = currentParts[index];
    const controls = partCardNodes[index]?._seriesRender;
    if (!part || !part.scenePlan || !controls || activeSeriesRender) return;
    const plan = part.scenePlan;
    if (!Array.isArray(plan.scenes) || !plan.scenes.length) return;
    const selectedFormat = document.getElementById('format')?.value || 'short';
    const aspectRatio = selectedFormat === 'landscape' ? '16:9' : selectedFormat === 'square' ? '1:1' : '9:16';
    const renderFormat = selectedFormat === 'landscape' || selectedFormat === 'square' ? selectedFormat : 'portrait';
    part.renderCancelled = false;
    part.rendering = true;
    activeSeriesRender = part;
    controls.renderButton.disabled = true;
    controls.cancelButton.hidden = false;
    controls.renderProgress.hidden = false;
    controls.renderProgress.value = 0;
    controls.renderStatus.textContent = 'Preparing scene visuals for part ' + (index + 1) + '…';
    controls.output.replaceChildren();
    try {
      const visuals = [];
      for (let sceneIndex = 0; sceneIndex < plan.scenes.length; sceneIndex += 1) {
        if (part.renderCancelled) throw new Error('Rendering cancelled.');
        const scene = plan.scenes[sceneIndex];
        controls.renderStatus.textContent = 'Generating visual ' + (sceneIndex + 1) + ' of ' + plan.scenes.length + '…';
        const prompt = [
          'Photorealistic cinematic scene image. No text, captions, logos or watermark.',
          'Story: ' + String(part.customTitle || plan.title || '').slice(0, 100),
          'Visual style: ' + String(plan.creativeDirection || 'cinematic').slice(0, 100),
          'Scene: ' + String(scene.visualPrompt || scene.visual || scene.narration || scene.title || '').slice(0, 900),
          'Maintain consistent characters, clothing, locations and props across this video part.'
        ].join(' ');
        const response = await fetch('/api/generate-image', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ aspectRatio, prompt })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Visual generation failed for scene ' + (sceneIndex + 1) + '.');
        if (!data.dataUrl || !data.dataUrl.startsWith('data:image/')) throw new Error('The image provider returned an invalid visual for scene ' + (sceneIndex + 1) + '.');
        visuals.push({ type: 'image', preview: data.dataUrl, url: data.dataUrl, generated: true });
        controls.renderProgress.value = Math.round((sceneIndex + 1) / plan.scenes.length * 25);
      }
      if (part.renderCancelled) throw new Error('Rendering cancelled.');
      plan.title = part.customTitle || plan.title || 'Part ' + (index + 1);
      plan.media = visuals;
      plan.renderQuality = plan.renderQuality || 'standard';
      controls.renderStatus.textContent = 'All scene visuals ready. Rendering the video…';
      const result = await window.neovidaiRenderVisualDraft(plan, (progress, scene, total) => {
        if (part.renderCancelled) return;
        controls.renderProgress.value = 25 + Math.round(Math.max(0, Math.min(1, progress)) * 75);
        controls.renderStatus.textContent = progress >= 1
          ? 'Finalizing part ' + (index + 1) + '…'
          : 'Rendering scene ' + scene + ' of ' + total + ' · ' + controls.renderProgress.value + '%';
      }, { format: renderFormat, shouldCancel: () => part.renderCancelled });
      if (part.renderCancelled) throw new Error('Rendering cancelled.');
      if (part.renderUrl) URL.revokeObjectURL(part.renderUrl);
      if (part.thumbnailUrl) URL.revokeObjectURL(part.thumbnailUrl);
      part.videoBlob = result.video;
      part.thumbnailBlob = result.thumbnail || null;
      part.renderUrl = URL.createObjectURL(result.video);
      part.thumbnailUrl = result.thumbnail ? URL.createObjectURL(result.thumbnail) : null;
      const video = document.createElement('video');
      video.controls = true; video.playsInline = true; video.preload = 'metadata'; video.src = part.renderUrl;
      const download = document.createElement('a');
      download.className = 'download-link'; download.href = part.renderUrl;
      download.download = 'neovidai-part-' + (index + 1) + '.webm'; download.textContent = 'Download Part ' + (index + 1) + ' video';
      controls.output.append(video, download);
      if (part.thumbnailUrl) {
        const thumbnail = document.createElement('img');
        thumbnail.src = part.thumbnailUrl; thumbnail.alt = 'Part ' + (index + 1) + ' thumbnail preview';
        const thumbDownload = document.createElement('a');
        thumbDownload.className = 'download-link'; thumbDownload.href = part.thumbnailUrl;
        thumbDownload.download = 'neovidai-part-' + (index + 1) + '-thumbnail.png'; thumbDownload.textContent = 'Download custom thumbnail';
        controls.output.append(thumbnail, thumbDownload);
      }
      controls.renderProgress.value = 100;
      controls.uploadButton.disabled = false;
      controls.renderStatus.textContent = 'Part ' + (index + 1) + ' video is ready. It is independent of the other parts.';
      updateDraft();
    } catch (error) {
      controls.renderStatus.textContent = error.message || 'This part could not be rendered. Retry this part.';
    } finally {
      part.rendering = false;
      activeSeriesRender = null;
      controls.renderButton.disabled = !part.scenePlan;
      controls.cancelButton.hidden = true;
      updateDraft();
    }
  }

  generatePlansButton?.addEventListener('click', async () => {
    if (!currentParts.length) {
      if (plansStatus) plansStatus.textContent = 'Split and review your narration before generating scene plans.';
      return;
    }
    const settings = {
      detailLevel: document.getElementById('detailLevel')?.value || 'standard',
      format: document.getElementById('format')?.selectedOptions?.[0]?.textContent || '9:16',
      voice: document.getElementById('voice')?.value || 'default',
      mediaSource: document.getElementById('mediaSource')?.value || 'Stock media',
      creativeDirection: document.getElementById('creativeDirection')?.value || '',
      visualContinuity: document.getElementById('visualContinuity')?.value || ''
    };
    generatePlansButton.disabled = true;
    const originalLabel = generatePlansButton.textContent;
    try {
      for (let index = 0; index < currentParts.length; index += 1) {
        const part = currentParts[index];
        const card = partCardNodes[index];
        const status = card?.querySelector('.series-scene-plan-status');
        const list = card?.querySelector('.series-scene-plan-list');
        if (status) status.textContent = 'Generating scene plan…';
        if (list) list.replaceChildren();
        if (plansStatus) plansStatus.textContent = 'Generating scene plan ' + (index + 1) + ' of ' + currentParts.length + '…';
        generatePlansButton.textContent = 'Planning ' + (index + 1) + '/' + currentParts.length + '…';
        const response = await fetch('/api/generate', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ inputMode: 'script', topic: '', script: part.narration,
            detailLevel: settings.detailLevel, format: settings.format, voice: settings.voice,
            mediaSource: settings.mediaSource, creativeDirection: settings.creativeDirection,
            visualContinuity: settings.visualContinuity })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Scene planning failed for part ' + (index + 1) + '.');
        if (!Array.isArray(data.scenes) || !data.scenes.length) throw new Error('The planner returned no scenes for part ' + (index + 1) + '.');
        part.scenePlan = data;
        if (status) status.textContent = data.scenes.length + ' scenes planned for this part.';
        if (card?._seriesRender?.renderButton) card._seriesRender.renderButton.disabled = false;
        if (list) data.scenes.forEach((scene, sceneIndex) => {
          const item = document.createElement('li');
          const title = document.createElement('strong');
          title.textContent = scene.title || 'Scene ' + (sceneIndex + 1);
          const detail = document.createElement('span');
          detail.textContent = scene.narration || scene.visualPrompt || scene.visual || 'Scene details are ready.';
          item.append(title, detail); list.append(item);
        });
        updateDraft();
      }
      if (plansStatus) plansStatus.textContent = 'Scene plans are ready for all ' + currentParts.length + ' parts. No videos have been rendered.';
    } catch (error) {
      if (plansStatus) plansStatus.textContent = error.message + ' Completed part plans are retained; retry to continue.';
      const failedIndex = currentParts.findIndex((part) => !part.scenePlan);
      const failedStatus = partCardNodes[failedIndex]?.querySelector('.series-scene-plan-status');
      if (failedStatus) failedStatus.textContent = error.message;
    } finally {
      generatePlansButton.disabled = false;
      generatePlansButton.textContent = originalLabel;
      updateDraft();
    }
  });

  transcribeButton.addEventListener('click', async () => {
    const file = audioInput.files && audioInput.files[0];
    if (!file) {
      audioStatus.textContent = 'Choose an audio file first.';
      audioInput.focus();
      return;
    }
    if (typeof window.neovidaiTranscribeAudio !== 'function') {
      audioStatus.textContent = 'The existing audio transcription module is not available. Refresh the page and try again.';
      return;
    }
    if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i.test(file.name || '')) {
      audioStatus.textContent = 'Choose a supported audio file (MP3, WAV, OGG, M4A, AAC or FLAC).';
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      audioStatus.textContent = 'This file is over the 100 MB browser-processing limit. Use a smaller audio file.';
      return;
    }

    sourceAudioFile = file;
    transcribeButton.disabled = true;
    transcribeButton.textContent = 'Transcribing…';
    progressPanel.hidden = false;
    progressBar.value = 0;
    progressLabel.textContent = 'Preparing audio for transcription…';
    progressDetail.textContent = 'The existing NEOVIDAI transcription workflow will process the recording in segments.';
    audioStatus.textContent = 'Transcription in progress.';
    const startedAt = Date.now();

    try {
      const result = await window.neovidaiTranscribeAudio(file, (percent, segment, total, phase) => {
        const safePercent = Math.max(0, Math.min(100, Number(percent) || 0));
        progressBar.value = safePercent;
        if (phase === 'ready') {
          progressLabel.textContent = 'Audio prepared · 0%';
          progressDetail.textContent = total + ' audio segments queued. Transcription is starting.';
          return;
        }
        const elapsed = (Date.now() - startedAt) / 1000;
        const remaining = segment > 0 ? Math.max(0, Math.ceil((total - segment) * elapsed / segment)) : 0;
        progressLabel.textContent = 'Transcribing audio · ' + safePercent + '%';
        progressDetail.textContent = 'Completed ' + segment + ' of ' + total + ' segments · about ' + (remaining < 60 ? remaining + ' sec' : Math.ceil(remaining / 60) + ' min') + ' remaining.';
      });
      if (!result || !String(result.text || '').trim()) throw new Error('The transcription did not contain usable spoken words.');
      transcriptionResult = result;
      narrationInput.value = result.text.trim().slice(0, 60000);
      resultPanel.hidden = true;
      currentParts = [];
      progressBar.value = 100;
      progressLabel.textContent = 'Transcription complete · 100%';
      progressDetail.textContent = 'Review the transcript below, then split it into separate video parts.';
      audioStatus.textContent = 'Transcript ready. Review or correct it before splitting.';
      updateDraft();
      narrationInput.focus();
    } catch (error) {
      progressLabel.textContent = 'Transcription failed · ' + Math.round(progressBar.value) + '%';
      progressDetail.textContent = 'You can retry with the same file. ' + error.message;
      audioStatus.textContent = 'Transcription failed: ' + error.message;
    } finally {
      transcribeButton.disabled = false;
      transcribeButton.textContent = 'Transcribe narration audio';
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    draftCleared = false;
    if (!helper) {
      resultWarning.textContent = 'The series splitting tool did not load. Refresh the page and try again.';
      resultWarning.hidden = false;
      resultPanel.hidden = false;
      return;
    }
    const result = helper.splitNarrationIntoParts(narrationInput.value, partCountInput.value);
    if (!result.parts.length) {
      resultWarning.textContent = result.warning;
      resultWarning.hidden = false;
      resultSummary.textContent = 'No parts created yet.';
      resultPanel.hidden = false;
      partsList.replaceChildren();
      currentParts = [];
      updateDraft();
      return;
    }
    renderParts(result);
  });

  clearButton.addEventListener('click', async () => {
    if (transcribeButton.disabled || generatePlansButton?.disabled) {
      audioStatus.textContent = 'Wait for the current transcription or scene-planning task to finish before clearing.';
      return;
    }
    draftCleared = true;
    if (activeSeriesRender) {
      activeSeriesRender.renderCancelled = true;
    }
    currentParts.forEach((part) => {
      [part.renderUrl, part.thumbnailUrl, part.customThumbnailUrl].filter(Boolean).forEach((url) => URL.revokeObjectURL(url));
    });
    narrationInput.value = '';
    audioInput.value = '';
    sourceAudioFile = null;
    transcriptionResult = null;
    audioStatus.textContent = 'You can upload narration audio or paste a transcript.';
    progressPanel.hidden = true;
    resultPanel.hidden = true;
    resultWarning.hidden = true;
    partsList.replaceChildren();
    currentParts = [];
    partCardNodes = [];
    if (plansStatus) plansStatus.textContent = '';
    window.neovidaiVideoSeriesDraft = null;
    draftSaveQueue = draftSaveQueue.then(() => clearStoredDraft()).then(() => {
      if (audioStatus) audioStatus.textContent = 'Series draft cleared from this device.';
    }).catch((error) => {
      draftCleared = false;
      if (audioStatus) audioStatus.textContent = 'The page was cleared, but the saved draft could not be deleted: ' + error.message;
    });
    narrationInput.focus();
  });

  narrationInput.addEventListener('input', () => {
    draftCleared = false;
    resultPanel.hidden = true;
    currentParts = [];
    partCardNodes = [];
    updateDraft();
  });

  audioInput.addEventListener('change', () => {
    draftCleared = false;
    sourceAudioFile = audioInput.files && audioInput.files[0] || null;
    transcriptionResult = null;
    audioStatus.textContent = sourceAudioFile ? 'Audio selected. Click Transcribe narration audio to extract the spoken words.' : 'You can upload narration audio or paste a transcript.';
    updateDraft();
  });

  partCountInput.addEventListener('change', () => {
    draftCleared = false;
    resultPanel.hidden = true;
    currentParts = [];
    partCardNodes = [];
    updateDraft();
  });

  restoreDraft();
})();
