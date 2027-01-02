const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('Video Series Studio page exposes transcript splitting and editable part review', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes('data-page-view="video-series-studio"'));
  assert.ok(html.includes('id="seriesNarration"'));
  assert.ok(html.includes('id="seriesPartCount"'));
  assert.ok(html.includes('id="seriesSplitResult"'));
  assert.ok(html.includes('id="seriesPartsList"'));
  assert.ok(html.includes('href="/video-series-studio"'));
});

test('series splitting helper loads before the page controller', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.indexOf('src="video-series.js"') < html.indexOf('src="video-series-studio.js"'));
});

test('page controller edits parts locally and does not claim they have been rendered or uploaded', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'video-series-studio.js'), 'utf8');
  assert.ok(script.includes('window.neovidaiVideoSeriesDraft'));
  assert.ok(script.includes('currentParts[index].customTitle'));
  assert.ok(script.includes('currentParts[index].narration'));
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes('No videos have been rendered or uploaded yet.'));
});


test('series page offers audio transcription using the existing NEOVIDAI transcription module', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const script = fs.readFileSync(path.join(__dirname, '..', 'video-series-studio.js'), 'utf8');
  assert.ok(html.includes('id="seriesAudioFile"'));
  assert.ok(html.includes('id="transcribeSeriesAudio"'));
  assert.ok(html.includes('id="seriesTranscriptionProgress"'));
  assert.ok(html.includes('src="free-editor.js'));
  assert.ok(html.indexOf('src="free-editor.js') < html.indexOf('src="video-series-studio.js"'));
  assert.ok(script.includes('window.neovidaiTranscribeAudio(file'));
  assert.ok(script.includes('sourceAudioFile'));
  assert.ok(script.includes('transcriptionResult'));
});


test('series page generates independent scene plans sequentially and keeps them with each part draft', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const script = fs.readFileSync(path.join(__dirname, '..', 'video-series-studio.js'), 'utf8');
  assert.ok(html.includes('id="generateSeriesPlansButton"'));
  assert.ok(html.includes('id="seriesPlansStatus"'));
  assert.ok(script.includes("fetch('/api/generate'"));
  assert.ok(script.includes("inputMode: 'script'"));
  assert.ok(script.includes('part.scenePlan = data'));
  assert.ok(script.includes('for (let index = 0; index < currentParts.length; index += 1)'));
  assert.ok(script.includes('Narration changed. Generate this part’s scene plan again.'));
  assert.ok(script.includes('No videos have been rendered.'));
});


test('shared renderer supports per-series format and isolated cancellation without changing Creator Studio defaults', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const start = app.indexOf('async function renderVisualDraft(');
  const end = app.indexOf('renderButton.addEventListener', start);
  assert.ok(start >= 0 && end > start);
  const renderer = app.slice(start, end);
  assert.ok(renderer.includes('options = {}'));
  assert.ok(renderer.includes('options.shouldCancel'));
  assert.ok(renderer.includes('options.format'));
  assert.ok(renderer.includes(': renderCancelRequested'));
  assert.ok(renderer.includes(': format.value'));
  assert.ok(renderer.includes('if (isCancelled())'));
});


test('series parts render independently with generated visuals, per-part cancellation, previews and downloads', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'video-series-studio.js'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.ok(script.includes('async function renderSeriesPart(index)'));
  assert.ok(script.includes("fetch('/api/generate-image'"));
  assert.ok(script.includes('part.renderCancelled'));
  assert.ok(script.includes('shouldCancel: () => part.renderCancelled'));
  assert.ok(script.includes('window.neovidaiRenderVisualDraft(plan'));
  assert.ok(app.includes('window.neovidaiRenderVisualDraft = renderVisualDraft;'));
  assert.ok(!script.includes('window.neovidaiRenderSeriesPart'));
  assert.ok(script.includes("download.download = 'neovidai-part-' + (index + 1) + '.webm'"));
  assert.ok(script.includes('part.thumbnailUrl'));
  assert.ok(app.includes('window.neovidaiRenderVisualDraft = renderVisualDraft;'));
  assert.ok(script.includes('if (!part || !part.scenePlan || !controls || activeSeriesRender) return;'));
});


test('each video series part has its own validated custom thumbnail upload', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'video-series-studio.js'), 'utf8');
  assert.ok(script.includes("thumbnailInput.accept = 'image/png,image/jpeg,.png,.jpg,.jpeg'"));
  assert.ok(script.includes("!['image/png', 'image/jpeg'].includes(file.type) || file.size > 2 * 1024 * 1024"));
  assert.ok(script.includes('customThumbnailFile = file'));
  assert.ok(script.includes('customThumbnailUrl = URL.createObjectURL(file)'));
  assert.ok(script.includes('Custom thumbnail selected for Part '));
});


test('series parts can upload independently and publish or schedule with their own thumbnail', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'video-series-studio.js'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.ok(script.includes('async function uploadSeriesPart(index)'));
  assert.ok(script.includes('async function publishSeriesPart(index)'));
  assert.ok(script.includes('part.mp4Url = result.mp4Url'));
  assert.ok(script.includes('publishAt,'));
  assert.ok(script.includes('thumbnailFile: part.customThumbnailFile || null'));
  assert.ok(script.includes('thumbnailUrl: part.customThumbnailFile ? null : part.thumbnailUrl'));
  assert.ok(script.includes('Schedule this part on YouTube'));
  assert.ok(app.includes('window.neovidaiSeriesPublishing ='));
  assert.ok(app.includes("fetch('/api/youtube/status'"));
  assert.ok(app.includes("fetch('/api/youtube/thumbnail'"));
  assert.ok(app.includes("replace(/\\.[^/.]+$/, '.mp4')"));
});


test('video series draft persists and restores part plans, blobs, thumbnails and publishing state in IndexedDB', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'video-series-studio.js'), 'utf8');
  assert.ok(script.includes("indexedDB.open(draftDatabaseName, 1)"));
  assert.ok(script.includes("objectStore(draftStoreName).put(record, 'active')"));
  assert.ok(script.includes("objectStore(draftStoreName).get('active')"));
  assert.ok(script.includes('async function restoreDraft()'));
  assert.ok(script.includes('part.videoBlob'));
  assert.ok(script.includes('part.customThumbnailFile'));
  assert.ok(script.includes('part.mp4Url'));
  assert.ok(script.includes('part.youtubeUrl'));
  assert.ok(script.includes('if (scenePlan) delete scenePlan.media'));
  assert.ok(script.includes('restoreDraft();'));
});

test('video series production controls have mobile-sized touch targets and responsive media', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  assert.ok(css.includes('.series-part-card button{min-height:44px'));
  assert.ok(css.includes('.series-render-actions,.series-render-actions button,.series-publish-panel>button{width:100%}'));
  assert.ok(css.includes('.series-render-output video{max-height:260px}'));
});


test('editing a part narration invalidates stale rendered and uploadable output without altering the prior YouTube publication', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'video-series-studio.js'), 'utf8');
  assert.ok(script.includes('function invalidatePartProduction(index, reason)'));
  assert.ok(script.includes('invalidatePartProduction(index, \'Narration changed.'));
  assert.ok(script.includes('part.videoBlob = null'));
  assert.ok(script.includes('part.mp4Url = null'));
  assert.ok(script.includes('controls.publishButton.disabled = true'));
  assert.ok(script.includes('The previously published or scheduled YouTube video is unchanged.'));
});


test('restored published or scheduled series parts cannot be accidentally published a second time', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'video-series-studio.js'), 'utf8');
  assert.ok(script.includes('controls.publishButton.disabled = Boolean(part.youtubeUrl || part.youtubeVideoId || part.youtubeScheduledAt)'));
  assert.ok(script.includes('Publishing is locked to prevent an accidental duplicate.'));
});


test('clearing a series draft deletes the IndexedDB record, prevents stale queued saves, and revokes local preview URLs', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'video-series-studio.js'), 'utf8');
  const clearHandler = script.slice(script.indexOf("clearButton.addEventListener('click'"), script.indexOf("narrationInput.addEventListener('input'"));
  assert.ok(script.includes('let draftCleared = false'));
  assert.ok(script.includes('if (draftCleared) return;'));
  assert.ok(clearHandler.includes('draftCleared = true'));
  assert.ok(clearHandler.includes('activeSeriesRender.renderCancelled = true'));
  assert.ok(clearHandler.includes('URL.revokeObjectURL(url)'));
  assert.ok(clearHandler.includes('draftSaveQueue = draftSaveQueue.then(() => clearStoredDraft())'));
  assert.ok(clearHandler.includes('window.neovidaiVideoSeriesDraft = null'));
  assert.ok(clearHandler.includes('Wait for the current transcription or scene-planning task to finish before clearing.'));
  assert.ok(!clearHandler.includes('updateDraft()'));
});
