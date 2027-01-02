const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const editor = fs.readFileSync(path.join(__dirname, '..', 'free-editor.js'), 'utf8');

test('scene editor can regenerate one AI visual without rebuilding the project', () => {
  assert.match(editor, /regenerateSceneVisual/);
  assert.match(editor, /fetch\('\/api\/generate-image'/);
  assert.match(editor, /mediaIndex/);
  assert.match(editor, /AI visual/);
});

test('declined AI video clip generation is not exposed or callable from the scene editor', () => {
  assert.doesNotMatch(editor, /generateSceneVideoClip/);
  assert.doesNotMatch(editor, /\/api\/generate-video/);
  assert.doesNotMatch(editor, /AI video clip/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'api', 'generate-video.js'), 'utf8'), /No free text-to-video provider is configured/);
});

test('scene editor exposes a random motion preset used by the renderer', () => {
  assert.match(editor, /new Option\('Random mix', 'random'\)/);
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /requestedMotion === 'random'/);
  assert.match(app, /Math\.floor\(Math\.random\(\) \* 4\)/);
});

test('scene editor exposes random transitions used by the renderer', () => {
  assert.match(editor, /new Option\('Random mix', 'random'\)/);
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /requestedTransition === 'random'/);
  assert.match(app, /const transition =/);
});

test('caption controls are applied by the video renderer', () => {
  const editorSource = fs.readFileSync(path.join(__dirname, '..', 'free-editor.js'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(editorSource, /freeCaptionSize/);
  assert.match(editorSource, /freeCaptionPosition/);
  assert.match(editorSource, /freeCaptionColor/);
  assert.match(app, /captionSize/);
  assert.match(app, /captionPosition/);
  assert.match(app, /captionColor/);
});

test('narration sync control changes the rendered playback rate', () => {
  const editorSource = fs.readFileSync(path.join(__dirname, '..', 'free-editor.js'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(editorSource, /freeVoiceoverSync/);
  assert.match(editorSource, /Fit to video duration/);
  assert.match(app, /voiceoverSync === 'fit'/);
  assert.match(app, /playbackRate/);
});

test('uploaded narration duration drives the full render timeline', () => {
  const editorSource = fs.readFileSync(path.join(__dirname, '..', 'free-editor.js'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(editorSource, /loadedmetadata/);
  assert.match(editorSource, /audioDurationSeconds: seconds/);
  assert.match(app, /fitScenesToAudioDuration\(sourceScenes, narrationDuration\)/);
  assert.match(app, /Math\.min\(120, Number\(scene\.durationSeconds\)/);
});

test('scene motion overrides are stored and used before the project motion preset', () => {
  const editorSource = fs.readFileSync(path.join(__dirname, '..', 'free-editor.js'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(editorSource, /Motion for this scene/);
  assert.match(editorSource, /motionStyle = motionSelect.value/);
  assert.match(app, /scene\.motionStyle/);
});

test('rendering does not burn scene visual directions into the video', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /if \(index === 0 && plan\.title\)/);
  assert.doesNotMatch(app, /index === 0 \? plan\.title : scene\.visual/);
});

test('rendering does not burn NEOVIDAI, scene counter, or timeline overlays into the video', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.doesNotMatch(app, /fillText\(`NEOVIDAI \/ 00/);
  assert.doesNotMatch(app, /fillText\(`SCENE \$\{index \+ 1\}/);
  assert.doesNotMatch(app, /const progressY = canvas\.height \* \.87/);
});

test('media workspace supports a manual stock-media search', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(html, /id="mediaSearch"/);
  assert.match(html, /id="mediaSearchButton"/);
  assert.match(app, /searchStockMedia/);
  assert.match(app, /Switch Media source to Stock media/);
});

test('project list exposes a duplicate workflow for local and cloud projects', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /Duplicate/);
  assert.match(app, /Could not duplicate project/);
  assert.match(app, /status: 'script_ready'/);
});

test('background music can duck under narration during rendering', () => {
  const editorSource = fs.readFileSync(path.join(__dirname, '..', 'free-editor.js'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(editorSource, /Lower music under narration/);
  assert.match(editorSource, /voiceoverDucking/);
  assert.match(app, /duckMusic/);
  assert.match(app, /\? 0\.3 : 1/);
});

test('Cloudinary MP4 export provides a download action', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /Download MP4 version/);
  assert.match(app, /fl_attachment,f_mp4/);
  assert.match(app, /mp4Link\.download/);
});

test('scene editor previews the currently assigned image or video asset', () => {
  const editor = fs.readFileSync(path.join(__dirname, '..', 'free-editor.js'), 'utf8');
  assert.match(editor, /free-scene-media-preview/);
  assert.match(editor, /Preview of the visual assigned to scene/);
  assert.match(editor, /selectedMedia\.type === 'video' \? 'video' : 'img'/);
});

test('successful YouTube publishing marks the project as published', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /setCurrentProjectStatus\('published'\)/);
  assert.match(app, /youtubeVideoId: data\.id/);
});

test('render workflow records rendering and failed-render project states', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /setCurrentProjectStatus\('rendering'\)/);
  assert.match(app, /setCurrentProjectStatus\('render_failed'\)/);
  assert.match(app, /render_failed: 'Render failed'/);
});

test('render history is stored and displayed for recent attempts', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(app, /recordRenderHistory/);
  assert.match(app, /renderHistory: \[/);
  assert.match(index, /id="renderHistory"/);
  assert.match(index, /Render history/);
});

test('Batch 10 accessibility and reduced-motion safeguards are present', () => {
  const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const styles = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  assert.match(index, /skip-link/);
  assert.match(index, /main-content" id="top" tabindex="-1"/);
  assert.match(app, /form\.setAttribute\('aria-busy', 'true'\)/);
  assert.match(app, /renderButton\.setAttribute\('aria-busy', 'true'\)/);
  assert.match(styles, /prefers-reduced-motion/);
  assert.match(styles, /focus-visible/);
});
