(() => {
  const $ = (s) => document.querySelector(s);
  const form = $('#jingleForm');
  if (!form) return;
  const scriptInput = $('#jingleScript');
  const voiceInput = $('#jingleVoice');
  const musicInput = $('#jingleMusic');
  const visualsInput = $('#jingleVisuals');
  const effectsInput = document.createElement('input'); effectsInput.type = 'file'; effectsInput.accept = 'audio/*'; effectsInput.multiple = true;
  const status = $('#jingleStatus');
  const sceneList = $('#jingleScenes');
  const preview = $('#jinglePreview');
  const canvas = $('#jingleCanvas');
  const ctx = canvas.getContext('2d');
  const renderBtn = $('#jingleRender');
  const download = $('#jingleDownload');
  const styleInput = $('#jingleStyle');
  const formatInput = $('#jingleFormat');
  const loadDraftSelect = $('#jingleLoadDraft');
  const titleInput = $('#jingleTitle');
  const ttsVoiceSelect = $('#jingleTtsVoice');
  const ttsRateInput = $('#jingleTtsRate');
  const ttsRateValue = $('#jingleTtsRateValue');
  const ttsVolumeInput = $('#jingleTtsVolume');
  const ttsVolumeValue = $('#jingleTtsVolumeValue');
  const ttsPreviewButton = $('#jingleTtsPreview');
  const ttsStopButton = $('#jingleTtsStop');
  const waveform = $('#jingleWaveform');
  const audioTracks = $('#jingleAudioTracks');
  const audioPlayButton = $('#jingleAudioPlay');
  const audioStopButton = $('#jingleAudioStop');
  const buildStoryboardButton = form.querySelector('button[type="submit"]');
  let scenes = [];
  let assets = [];
  let voiceUrl = '';
  let musicUrl = '';
  let effects = [];
  let renderUrl = '';
  const tracks = { narration: { label: 'Narration', url: '', volume: 1, muted: false, solo: false, offset: 0, trimStart: 0, trimEnd: 0, fadeIn: 0, fadeOut: 0, loop: false }, music: { label: 'Background music', url: '', volume: .22, muted: false, solo: false, offset: 0, trimStart: 0, trimEnd: 0, fadeIn: 0, fadeOut: 0, loop: true }, effects: { label: 'Sound effects', url: '', volume: .35, muted: false, solo: false, offset: 0, trimStart: 0, trimEnd: 0, fadeIn: 0, fadeOut: 0, loop: false } };
  let previewAudio = [];
  let renderMediaElements = [];
  let deviceVoices = [];

  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function drawWaveform(buffer) {
    if (!waveform) return;
    const context = waveform.getContext('2d'); const width = waveform.width = Math.max(300, waveform.clientWidth || 600); const height = waveform.height = 72;
    context.clearRect(0, 0, width, height); context.fillStyle = '#101014'; context.fillRect(0, 0, width, height); context.strokeStyle = '#ff7046'; context.beginPath();
    if (!buffer) { context.moveTo(0, height / 2); context.lineTo(width, height / 2); context.stroke(); return; }
    const data = buffer.getChannelData(0); const step = Math.max(1, Math.floor(data.length / width));
    for (let x = 0; x < width; x++) { let peak = 0; for (let i = 0; i < step && x * step + i < data.length; i++) peak = Math.max(peak, Math.abs(data[x * step + i])); context.moveTo(x, height / 2 - peak * height * .42); context.lineTo(x, height / 2 + peak * height * .42); } context.stroke();
  }
  function renderAudioTracks() {
    if (!audioTracks) return; audioTracks.replaceChildren();
    Object.entries(tracks).forEach(([key, track]) => { const row = document.createElement('div'); row.className = 'jingle-audio-track'; const title = document.createElement('strong'); title.textContent = track.label; const file = document.createElement('input'); file.type = 'file'; file.accept = 'audio/*,video/*'; if (key === 'effects') file.multiple = true; file.addEventListener('change', () => { const selected = file.files?.[0]; if (!selected) return; if (selected.size > 100 * 1024 * 1024) { status.textContent = 'Audio or video clips must be 100 MB or smaller.'; return; } const url = URL.createObjectURL(selected); if (track.url) URL.revokeObjectURL(track.url); track.url = url; track.mediaType = selected.type.startsWith('video/') ? 'video' : 'audio'; if (key === 'narration') voiceUrl = url; if (key === 'music') musicUrl = url; track.label = selected.name; loadWaveform(url); renderAudioTracks(); }); const volume = document.createElement('input'); volume.type = 'range'; volume.min = 0; volume.max = 1; volume.step = .05; volume.value = track.volume; volume.title = 'Volume'; volume.addEventListener('input', () => { track.volume = Number(volume.value); }); const offset = document.createElement('input'); offset.type = 'number'; offset.min = 0; offset.step = .1; offset.value = track.offset; offset.title = 'Start offset in seconds'; offset.addEventListener('change', () => { track.offset = Math.max(0, Number(offset.value) || 0); }); const trim = document.createElement('input'); trim.type = 'number'; trim.min = 0; trim.step = .1; trim.placeholder = 'Trim start'; trim.value = track.trimStart || ''; trim.title = 'Trim start in seconds'; trim.addEventListener('change', () => { track.trimStart = Math.max(0, Number(trim.value) || 0); }); const trimEnd = document.createElement('input'); trimEnd.type = 'number'; trimEnd.min = 0; trimEnd.step = .1; trimEnd.placeholder = 'Trim end'; trimEnd.value = track.trimEnd || ''; trimEnd.title = 'Trim end in seconds'; trimEnd.addEventListener('change', () => { track.trimEnd = Math.max(0, Number(trimEnd.value) || 0); }); const mute = document.createElement('button'); mute.type = 'button'; mute.textContent = track.muted ? 'Unmute' : 'Mute'; mute.addEventListener('click', () => { track.muted = !track.muted; renderAudioTracks(); }); const solo = document.createElement('button'); solo.type = 'button'; solo.textContent = track.solo ? 'Solo on' : 'Solo'; solo.addEventListener('click', () => { track.solo = !track.solo; renderAudioTracks(); }); row.append(title, file, volume, offset, trim, trimEnd, mute, solo); audioTracks.append(row); });
  }
  async function loadWaveform(url) { try { const response = await fetch(url); const context = new (window.AudioContext || window.webkitAudioContext)(); const buffer = await context.decodeAudioData(await response.arrayBuffer()); drawWaveform(buffer); await context.close(); } catch { drawWaveform(null); } }
  function stopAudioMix() { previewAudio.forEach((audio) => { audio.pause(); audio.currentTime = 0; }); previewAudio = []; }
  function playAudioMix() { stopAudioMix(); const soloActive = Object.values(tracks).some((track) => track.solo); Object.values(tracks).forEach((track) => { if (!track.url || track.muted || (soloActive && !track.solo)) return; const audio = new Audio(track.url); audio.volume = track.volume; audio.loop = track.loop; audio.currentTime = Math.max(0, Number(track.trimStart) || 0); const trimEnd = Math.max(0, Number(track.trimEnd) || 0); audio.addEventListener('timeupdate', () => { if (trimEnd > 0 && audio.currentTime >= trimEnd) { if (track.loop) audio.currentTime = Math.max(0, Number(track.trimStart) || 0); else { audio.pause(); audio.currentTime = 0; } } }); const delay = Math.max(0, Number(track.offset) || 0); if (delay) setTimeout(() => audio.play().catch(() => false), Math.round(delay * 1000)); else audio.play().catch(() => false); previewAudio.push(audio); }); status.textContent = previewAudio.length ? 'Previewing the audio mix with timeline settings. Use Stop to end playback.' : 'Add an audio track before previewing the mix.'; }
  renderAudioTracks(); drawWaveform(null); audioPlayButton?.addEventListener('click', playAudioMix); audioStopButton?.addEventListener('click', () => { stopAudioMix(); status.textContent = 'Audio mix preview stopped.'; });
  function loadDeviceVoices() {
    if (!('speechSynthesis' in window) || !ttsVoiceSelect) return;
    deviceVoices = window.speechSynthesis.getVoices();
    const previous = ttsVoiceSelect.value;
    ttsVoiceSelect.replaceChildren(new Option('Default device voice', ''));
    deviceVoices.forEach((voice, index) => ttsVoiceSelect.add(new Option(voice.name + ' (' + voice.lang + ')', String(index))));
    ttsVoiceSelect.value = previous;
  }
  function previewScriptNarration() {
    if (!('speechSynthesis' in window)) { status.textContent = 'This browser does not provide device speech synthesis.'; return; }
    const text = (scenes.length ? scenes.map(scene => scene.text).join(' ') : scriptInput.value).trim();
    if (!text) { status.textContent = 'Add a jingle script or build the storyboard first.'; return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const selected = Number(ttsVoiceSelect?.value);
    if (Number.isInteger(selected) && deviceVoices[selected]) utterance.voice = deviceVoices[selected];
    utterance.rate = Number(ttsRateInput?.value) || 1;
    utterance.volume = Number(ttsVolumeInput?.value) || 0;
    utterance.onstart = () => { status.textContent = 'Previewing the jingle script with your device voice. This audio is not embedded in the export.'; };
    utterance.onend = () => { status.textContent = 'Voice preview finished. Upload or record narration to embed audio in the rendered video.'; };
    utterance.onerror = () => { status.textContent = 'Device voice preview could not start. Try another installed voice.'; };
    window.speechSynthesis.speak(utterance);
  }
  loadDeviceVoices();
  if ('speechSynthesis' in window) window.speechSynthesis.onvoiceschanged = loadDeviceVoices;
  ttsPreviewButton?.addEventListener('click', previewScriptNarration);
  ttsStopButton?.addEventListener('click', () => { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); status.textContent = 'Voice preview stopped.'; });
  ttsRateInput?.addEventListener('input', () => { ttsRateValue.textContent = Number(ttsRateInput.value).toFixed(1) + '×'; });
  ttsVolumeInput?.addEventListener('input', () => { ttsVolumeValue.textContent = Math.round(Number(ttsVolumeInput.value) * 100) + '%'; });
  const loadFiles = async (files) => {
    const selectedFiles = Array.from(files || []);
    if (selectedFiles.length > 12) throw new Error('Choose up to 12 images or videos.');
    if (selectedFiles.some(file => file.size > 100 * 1024 * 1024)) throw new Error('Each image or video must be 100 MB or smaller.');
    return Promise.all(selectedFiles.map(file => new Promise((resolve, reject) => {
    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => resolve({ type:'image', file, url, element:img });
      img.onerror = reject; img.src = url;
    } else if (file.type.startsWith('video/')) {
      const url = URL.createObjectURL(file), video = document.createElement('video');
      video.muted = true; video.playsInline = true; video.preload = 'auto';
      const timeout = setTimeout(() => reject(new Error(file.name + ' could not be loaded as video media.')), 15000);
      video.onloadedmetadata = () => { clearTimeout(timeout); resolve({ type:'video', file, url, element:video }); };
      video.onerror = () => { clearTimeout(timeout); reject(new Error(file.name + ' could not be loaded as video media.')); }; video.src = url;
    } else reject(new Error(file.name + ' is not an image or video.'));
  })));
  };
  function buildScenes() {
    const lines = scriptInput.value.split(/(?<=[.!?])\s+|\n+/).map(x=>x.trim()).filter(Boolean);
    if (!lines.length) throw new Error('Add your jingle script first.');
    const count = Math.min(8, Math.max(1, lines.length));
    const chunks = count === lines.length ? lines : Array.from({length:count}, (_,i)=>lines.slice(Math.floor(i*lines.length/count),Math.floor((i+1)*lines.length/count)).join(' '));
    return chunks.map((text,i)=>({text, title: text.replace(/[.!?].*$/,'').split(/\s+/).slice(0,6).join(' '), visual: assets[i % Math.max(assets.length,1)] || null, durationSeconds: 4}));
  }
  function renderSceneList() {
    sceneList.replaceChildren();
    scenes.forEach((s, i) => {
      const article = document.createElement('article');
      article.className = 'jingle-scene';
      article.innerHTML = '<span class="jingle-scene-number">' + String(i + 1).padStart(2, '0') + '</span><div><strong>' + escapeHtml(s.title) + '</strong><p>' + escapeHtml(s.text) + '</p><small>' + (s.visual ? escapeHtml(s.visual.file.name) : 'Abstract branded motion graphic') + '</small></div>';
      const content = article.querySelector('div');
      const titleEditor = document.createElement('input');
      titleEditor.type = 'text'; titleEditor.maxLength = 120; titleEditor.value = s.title || '';
      titleEditor.setAttribute('aria-label', 'Scene ' + (i + 1) + ' title');
      titleEditor.addEventListener('input', () => { s.title = titleEditor.value; });
      const textEditor = document.createElement('textarea');
      textEditor.maxLength = 2000; textEditor.rows = 3; textEditor.value = s.text || '';
      textEditor.setAttribute('aria-label', 'Scene ' + (i + 1) + ' narration');
      textEditor.addEventListener('input', () => { s.text = textEditor.value; });
      content.append(titleEditor, textEditor);
      if (assets.length) {
        const assetLabel = document.createElement('label'); assetLabel.textContent = 'Scene visual'; assetLabel.className = 'jingle-scene-asset-label';
        const assetSelect = document.createElement('select'); assetSelect.setAttribute('aria-label', 'Scene ' + (i + 1) + ' visual');
        assetSelect.append(new Option('No visual', ''));
        assets.forEach((asset, assetIndex) => assetSelect.append(new Option(asset.file.name, String(assetIndex))));
        const currentAssetIndex = s.visual ? assets.indexOf(s.visual) : -1;
        assetSelect.value = currentAssetIndex >= 0 ? String(currentAssetIndex) : '';
        assetSelect.addEventListener('change', () => { s.visual = assetSelect.value === '' ? null : assets[Number(assetSelect.value)] || null; drawFrame(s, 0, Math.max(1, Number(s.durationSeconds) || 4), i); });
        assetLabel.append(assetSelect); content.append(assetLabel);
      }
      const orderActions = document.createElement('div'); orderActions.className = 'jingle-scene-order-actions';
      const moveUp = document.createElement('button'); moveUp.type = 'button'; moveUp.textContent = '↑ Move up'; moveUp.disabled = i === 0;
      const moveDown = document.createElement('button'); moveDown.type = 'button'; moveDown.textContent = '↓ Move down'; moveDown.disabled = i === scenes.length - 1;
      moveUp.addEventListener('click', () => { [scenes[i - 1], scenes[i]] = [scenes[i], scenes[i - 1]]; renderSceneList(); });
      moveDown.addEventListener('click', () => { [scenes[i], scenes[i + 1]] = [scenes[i + 1], scenes[i]]; renderSceneList(); });
      orderActions.append(moveUp, moveDown); content.append(orderActions);
      const timing = document.createElement('label');
      timing.className = 'jingle-scene-timing';
      timing.textContent = 'Duration (sec)';
      const input = document.createElement('input');
      input.type = 'number'; input.min = '1'; input.max = '30'; input.step = '1'; input.value = String(s.durationSeconds || 4);
      input.addEventListener('change', () => { s.durationSeconds = Math.max(1, Math.min(30, Number(input.value) || 4)); input.value = String(s.durationSeconds); });
      timing.append(input); article.append(timing); sceneList.append(article);
    });
    $('#jingleStoryboard').hidden = false;
    status.textContent = scenes.length+' scenes planned. Review the storyboard, then render your draft.';
  }
  function drawFrame(scene, elapsed, duration, index) {
    const portrait = formatInput.value === 'vertical';
    const targetWidth = portrait ? 720 : (formatInput.value === 'square' ? 900 : 1280);
    const targetHeight = portrait ? 1280 : (formatInput.value === 'square' ? 900 : 720);
    if (canvas.width !== targetWidth) canvas.width = targetWidth;
    if (canvas.height !== targetHeight) canvas.height = targetHeight;
    canvas.style.aspectRatio = targetWidth + ' / ' + targetHeight;
    const w=canvas.width,h=canvas.height;
    const gradients = {corporate:['#101b2c','#24516a'], church:['#160f2c','#7044a1'], energetic:['#25110c','#a83d20'], cinematic:['#090d18','#293b56'], clean:['#18212a','#3b5260'] };
    const colors=gradients[styleInput.value]||gradients.cinematic;
    const g=ctx.createLinearGradient(0,0,w,h); g.addColorStop(0,colors[0]);g.addColorStop(1,colors[1]);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    const asset=scene.visual;
    if(asset) {
      const el=asset.element;
      if(asset.type==='video' && el.readyState>=2) { try { el.currentTime = Math.min(el.duration||0, elapsed % Math.max(el.duration||1,.1)); } catch(e) {} }
      const iw=el.videoWidth||el.naturalWidth, ih=el.videoHeight||el.naturalHeight;
      if(iw&&ih) { const scale=Math.max(w/iw,h/ih),dw=iw*scale,dh=ih*scale;ctx.globalAlpha=.76;ctx.drawImage(el,(w-dw)/2,(h-dh)/2,dw,dh);ctx.globalAlpha=1; }
    }
    ctx.fillStyle='rgba(5,8,15,.42)';ctx.fillRect(0,0,w,h);
    const pad=w*.085;
    ctx.fillStyle='#f4b18c';ctx.font='700 '+Math.round(w*.022)+'px Arial';ctx.letterSpacing='3px';ctx.fillText((titleInput.value||'YOUR BRAND').toUpperCase().slice(0,32),pad,h*.16);
    const headline=scene.title; const maxWidth=w-pad*2; const fontSize=Math.round(w*(portrait?.075:.065));
    ctx.font='800 '+fontSize+'px Arial';ctx.fillStyle='#fff';ctx.shadowColor='rgba(0,0,0,.4)';ctx.shadowBlur=18;
    const words=headline.split(/\s+/);let lines=[],line='';for(const word of words){const test=line?line+' '+word:word;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=word;}else line=test;}if(line)lines.push(line);
    const lineH=fontSize*1.16, startY=h*.56-(lines.length*lineH)/2;
    lines.slice(0,4).forEach((t,i)=>ctx.fillText(t,pad,startY+i*lineH));
    ctx.shadowBlur=0;
    ctx.fillStyle='rgba(255,255,255,.9)';ctx.font='500 '+Math.round(w*.026)+'px Arial';
    const copy=scene.text;const words2=copy.split(/\s+/);let small='',y=startY+lines.length*lineH+fontSize*.7;
    for(const word of words2){const test=small?small+' '+word:word;if(ctx.measureText(test).width>maxWidth&&small){ctx.fillText(small,pad,y);y+=Math.round(w*.04);small=word;}else small=test;}if(small&&y<h*.84)ctx.fillText(small,pad,y);
    ctx.fillStyle='#f4b18c';ctx.fillRect(pad,h*.9,w*.12,5);
    ctx.fillStyle='rgba(255,255,255,.75)';ctx.font='600 '+Math.round(w*.018)+'px Arial';ctx.fillText(String(index+1).padStart(2,'0')+' / '+String(scenes.length).padStart(2,'0'),pad,h*.94);
  }
  async function renderVideo() {
    if(!scenes.length) throw new Error('Generate the storyboard first.');
    if(!window.MediaRecorder || !canvas.captureStream) throw new Error('This browser does not support in-browser video rendering. Try an updated Chrome browser.');
    renderBtn.disabled=true;download.hidden=true;status.textContent='Rendering your jingle draft…';
    const audioCtx=new (window.AudioContext||window.webkitAudioContext)();
    const destination=audioCtx.createMediaStreamDestination();
    const sources=[];
    async function decodeTrack(track) {
      if (!track?.url) return null;
      if (track.mediaType === 'video') {
        const video = document.createElement('video'); video.src = track.url; video.preload = 'metadata'; video.playsInline = true;
        await new Promise((resolve, reject) => { video.onloadedmetadata = resolve; video.onerror = () => reject(new Error('Could not load the video soundtrack in ' + track.label + '.')); });
        return { video, duration: Number(video.duration) || 0 };
      }
      const response = await fetch(track.url);
      if (!response.ok) throw new Error('Could not load ' + track.label.toLowerCase() + '.');
      return audioCtx.decodeAudioData(await response.arrayBuffer());
    }
    const soloActive = Object.values(tracks).some((track) => track.solo);
    const decodedTracks = await Promise.all(Object.values(tracks).map(async (track) => ({ track, buffer: await decodeTrack(track) })));
    const timingTotal = scenes.reduce((sum, scene) => sum + Math.max(1, Number(scene.durationSeconds) || 4), 0);
    const effectiveDuration = (track, buffer) => {
      if (!buffer) return 0;
      if (buffer.video) return Math.max(0, buffer.duration - Math.max(0, Number(track.trimStart) || 0)) + Math.max(0, Number(track.offset) || 0);
      const start = Math.max(0, Number(track.trimStart) || 0);
      const end = Math.min(buffer.duration, Math.max(start, Number(track.trimEnd) || buffer.duration));
      return Math.max(0, end - start) + Math.max(0, Number(track.offset) || 0);
    };
    const narrationTrack = decodedTracks.find(({ track }) => track === tracks.narration);
    const narrationLength = narrationTrack ? effectiveDuration(narrationTrack.track, narrationTrack.buffer) : 0;
    const total = narrationLength > 0 ? narrationLength : Math.max(8, Math.min(90, Math.max(timingTotal, ...decodedTracks.map(({ track, buffer }) => effectiveDuration(track, buffer)))));
    const scheduleAt = audioCtx.currentTime;
    decodedTracks.forEach(({ track, buffer }) => {
      if (!buffer || track.muted || (soloActive && !track.solo)) return;
      if (buffer.video) {
        const video = buffer.video; const source = audioCtx.createMediaElementSource(video); const gain = audioCtx.createGain();
        const start = Math.max(0, Number(track.trimStart) || 0); const offset = Math.max(0, Number(track.offset) || 0);
        video.currentTime = Math.min(start, Math.max(0, buffer.duration - 0.01)); video.loop = Boolean(track.loop); video.muted = false;
        gain.gain.value = Math.max(0, Math.min(1, Number(track.volume) || 0)); source.connect(gain).connect(destination); renderMediaElements.push(video);
        setTimeout(() => video.play().catch(() => false), Math.round(offset * 1000));
        setTimeout(() => { video.pause(); video.currentTime = 0; }, Math.round((total + 0.2) * 1000));
        return;
      }
      const source = audioCtx.createBufferSource(); const gain = audioCtx.createGain();
      const start = Math.max(0, Number(track.trimStart) || 0);
      const end = Math.min(buffer.duration, Math.max(start, Number(track.trimEnd) || buffer.duration));
      const duration = Math.max(0, end - start);
      source.buffer = buffer; source.loop = Boolean(track.loop && duration > 0); gain.gain.value = Math.max(0, Math.min(1, Number(track.volume) || 0));
      source.connect(gain).connect(destination); sources.push(source);
      const offset = Math.max(0, Number(track.offset) || 0);
      if (duration > 0) { source.start(scheduleAt + offset, start, source.loop ? undefined : duration); source.stop(scheduleAt + total + 0.1); }
    });
    const stream=canvas.captureStream(30);
    destination.stream.getAudioTracks().forEach(track=>stream.addTrack(track));
    const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported(x))||'';
    const recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined), chunks=[];
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    const stopped=new Promise(resolve=>recorder.onstop=resolve);
    recorder.start(250);
    await audioCtx.resume();
    const started=performance.now();
    await new Promise(resolve=>{
      function frame(now){const elapsed=(now-started)/1000;let cursor=0,index=0;const sceneDurations=scenes.map(scene=>total*(Math.max(1,Number(scene.durationSeconds)||4)/timingTotal));while(index<sceneDurations.length-1&&elapsed>=cursor+sceneDurations[index]){cursor+=sceneDurations[index];index+=1;}const sceneDuration=sceneDurations[index];drawFrame(scenes[index],Math.max(0,elapsed-cursor),sceneDuration,index);status.textContent='Rendering… '+Math.min(100,Math.round(elapsed/total*100))+'%';if(elapsed>=total)resolve();else requestAnimationFrame(frame);}
      requestAnimationFrame(frame);
    });
    recorder.stop();await stopped;
    const blob=new Blob(chunks,{type:recorder.mimeType||'video/webm'});
    if(renderUrl)URL.revokeObjectURL(renderUrl);renderUrl=URL.createObjectURL(blob);
    download.href=renderUrl;download.hidden=false;download.download=(titleInput.value||'neovidai-jingle').toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.webm';
    preview.src=renderUrl;preview.hidden=false;status.textContent='Draft rendered successfully. Preview it and download the WebM file.';
    stream.getTracks().forEach(t=>t.stop());renderMediaElements.forEach(video => { video.pause(); video.removeAttribute('src'); });renderMediaElements=[];await audioCtx.close();renderBtn.disabled=false;
  }
  buildStoryboardButton?.addEventListener('click', () => { if (!scriptInput.value.trim()) status.textContent = 'Add a jingle script before building the storyboard.'; else status.textContent = 'Analysing script and preparing storyboard…'; });
  form.addEventListener('submit',async e=>{e.preventDefault();if(!scriptInput.value.trim()){status.textContent='Add a jingle script before building the storyboard.';return}if(buildStoryboardButton)buildStoryboardButton.disabled=true;status.textContent='Analysing script and preparing storyboard…';try{assets=await loadFiles(visualsInput.files);scenes=buildScenes();renderSceneList();renderBtn.disabled=false;drawFrame(scenes[0],0,4,0);}catch(err){status.textContent='Storyboard could not be built: '+err.message;}finally{if(buildStoryboardButton)buildStoryboardButton.disabled=false;}});
  function setAudioFile(input, previousUrl, label) {
    const file = input.files?.[0];
    if (file && !file.type.startsWith('audio/') && !file.type.startsWith('video/')) { status.textContent = 'Choose a valid audio or video file for ' + label + '.'; input.value = ''; return previousUrl; }
    if (file && file.size > 100 * 1024 * 1024) { status.textContent = label + ' must be 100 MB or smaller.'; input.value = ''; return previousUrl; }
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    return file ? URL.createObjectURL(file) : '';
  }
  voiceInput.addEventListener('change',()=>{voiceUrl=setAudioFile(voiceInput,voiceUrl,'voiceover');tracks.narration.url=voiceUrl;tracks.narration.mediaType=voiceInput.files?.[0]?.type.startsWith('video/')?'video':'audio';loadWaveform(voiceUrl);renderAudioTracks();});
  musicInput.addEventListener('change',()=>{musicUrl=setAudioFile(musicInput,musicUrl,'background music');tracks.music.url=musicUrl;tracks.music.mediaType=musicInput.files?.[0]?.type.startsWith('video/')?'video':'audio';loadWaveform(musicUrl);renderAudioTracks();});
  renderBtn.addEventListener('click',()=>renderVideo().catch(err=>{status.textContent='Render could not finish: '+err.message;renderBtn.disabled=false;}));
  function loadDraftOptions() {
    const all = JSON.parse(localStorage.getItem('neovidai-jingle-drafts') || '[]');
    loadDraftSelect.replaceChildren(new Option('Open saved storyboard…', ''));
    all.forEach((draft, index) => loadDraftSelect.add(new Option((draft.name || 'Untitled jingle') + ' · ' + new Date(draft.savedAt).toLocaleDateString(), String(index))));
    return all;
  }
  loadDraftSelect.addEventListener('change', () => {
    const all = loadDraftOptions();
    const draft = all[Number(loadDraftSelect.value)];
    if (!draft) return;
    titleInput.value = draft.name || '';
    scriptInput.value = draft.script || '';
    styleInput.value = draft.style || 'cinematic';
    formatInput.value = draft.format || 'landscape';
    assets = [];
    scenes = (draft.scenes || []).map(scene => ({ ...scene, visual: null, durationSeconds: Math.max(1, Math.min(30, Number(scene.durationSeconds) || 4)) }));
    renderSceneList(); renderBtn.disabled = !scenes.length;
    if (scenes.length) drawFrame(scenes[0], 0, scenes[0].durationSeconds, 0);
    status.textContent = 'Storyboard reopened. Re-upload its local media and audio files before rendering.';
    loadDraftSelect.value = '';
  });
  $('#jingleSaveDraft').addEventListener('click',()=>{const project={name:titleInput.value||'Untitled jingle',script:scriptInput.value,style:styleInput.value,format:formatInput.value,scenes:scenes.map(s=>({text:s.text,title:s.title,visual:s.visual?.file.name||'',durationSeconds:s.durationSeconds||4})),savedAt:new Date().toISOString()};const key='neovidai-jingle-drafts';const all=JSON.parse(localStorage.getItem(key)||'[]');all.unshift(project);localStorage.setItem(key,JSON.stringify(all.slice(0,30)));loadDraftOptions();status.textContent='Storyboard saved on this device. Re-upload media and audio when reopening.';});
  loadDraftOptions();
})();
