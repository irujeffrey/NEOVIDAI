(() => {
  const panel = document.querySelector('#planPanel');
  if (!panel) return;
  let transcriberPromise = null;
  let activeRun = 0;
  const style = document.createElement('style');
  style.textContent = `
    .audio-caption-tools{display:grid;gap:9px;margin:12px 0;padding:13px;border:1px solid var(--line);border-radius:9px;background:#19191f}
    .audio-caption-tools button{justify-self:start;border:0;border-radius:7px;padding:9px 13px;background:var(--orange);color:#17100e;font-weight:700;cursor:pointer}
    .audio-caption-tools button:disabled{opacity:.5;cursor:wait}
    .audio-caption-tools textarea{width:100%;min-height:86px;padding:9px;border:1px solid #383740;border-radius:7px;background:#101014;color:var(--text);font:inherit;font-size:11px;line-height:1.5}
    .audio-caption-status{color:var(--muted);font-size:10px;line-height:1.5}
  `;
  document.head.append(style);
  const tools = document.createElement('section');
  tools.className = 'audio-caption-tools';
  tools.innerHTML = '<strong>Match captions to uploaded narration</strong><p class="audio-caption-status">Transcribe the actual uploaded voiceover locally in this browser. The first run downloads a free speech model; no audio is sent to NEOVIDAI or a transcription API.</p><button type="button" id="audioCaptionTranscribe">Transcribe & synchronise captions</button><textarea id="audioCaptionText" aria-label="Transcribed caption preview" readonly placeholder="Your audio transcript will appear here, in spoken order."></textarea>';
  const narrationRow = panel.querySelector('#freeNarrationAudio')?.closest('.free-narration-row');
  if (!narrationRow) return;
  narrationRow.insertAdjacentElement('afterend', tools);
  const button = tools.querySelector('#audioCaptionTranscribe');
  const status = tools.querySelector('.audio-caption-status');
  const preview = tools.querySelector('#audioCaptionText');

  function setPlan(next) {
    window.neovidaiPlan = next;
    window.dispatchEvent(new CustomEvent('neovidai:plan-updated', { detail: { plan: next } }));
    if (window.neovidaiSaveCurrentPlan) {
      Promise.resolve(window.neovidaiSaveCurrentPlan(next)).then((saved) => {
        status.textContent = saved
          ? 'Audio-matched captions saved to your project.'
          : 'Captions are ready in this editor. Cloud saving is unavailable; export your project backup to preserve them.';
      }).catch((error) => { status.textContent = 'Captions are ready, but project saving failed: ' + error.message; });
    }
  }

  async function getTranscriber(onProgress) {
    if (!transcriberPromise) {
      transcriberPromise = import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2')
        .then(({ pipeline, env }) => {
          env.allowLocalModels = false;
          env.useBrowserCache = true;
          return pipeline('automatic-speech-recognition', 'onnx-community/whisper-tiny', {
            device: 'wasm',
            dtype: 'q8',
            progress_callback: (progress) => {
              if (progress?.status === 'progress' && Number.isFinite(progress.progress)) {
                onProgress('Downloading speech model: ' + Math.round(progress.progress) + '%');
              } else if (progress?.status) {
                onProgress('Preparing speech model: ' + progress.status);
              }
            }
          });
        })
        .catch((error) => { transcriberPromise = null; throw error; });
    }
    return transcriberPromise;
  }

  async function decodeToMono16k(file) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error('Audio decoding is not supported in this browser.');
    const context = new AudioContextClass();
    try {
      const buffer = await context.decodeAudioData(await file.arrayBuffer());
      if (buffer.duration > 1200) throw new Error('For device performance, transcribe audio up to 20 minutes at a time.');
      const length = Math.ceil(buffer.duration * 16000);
      const mono = new Float32Array(length);
      const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
      for (let i = 0; i < length; i++) {
        const sourceIndex = Math.min(buffer.length - 1, Math.floor(i * buffer.sampleRate / 16000));
        let sample = 0;
        for (const channel of channels) sample += channel[sourceIndex] || 0;
        mono[i] = sample / channels.length;
      }
      return { audio: mono, duration: buffer.duration };
    } finally {
      await context.close();
    }
  }

  function groupWords(chunks, duration) {
    const words = (chunks || []).flatMap((chunk) => {
      const text = String(chunk.text || '').trim();
      const times = chunk.timestamp || chunk.timestamps;
      if (!text || !Array.isArray(times) || !Number.isFinite(times[0])) return [];
      return [{ text, start: Math.max(0, times[0]), end: Math.min(duration, Number.isFinite(times[1]) ? times[1] : times[0] + 0.35) }];
    }).filter((word) => word.end > word.start);
    if (!words.length) throw new Error('The speech model did not return usable word timestamps. Try a shorter or clearer recording.');
    const groups = [];
    let current = [];
    for (const word of words) {
      const previous = current[current.length - 1];
      const pause = previous ? word.start - previous.end : 0;
      if (current.length && (current.length >= 5 || pause > 0.55)) {
        groups.push(current); current = [];
      }
      current.push(word);
      if (/[.!?…]$/.test(word.text)) { groups.push(current); current = []; }
    }
    if (current.length) groups.push(current);
    return groups.map((group) => ({
      start: group[0].start,
      end: Math.max(group[0].start + 0.12, group[group.length - 1].end),
      text: group.map((word) => word.text).join(' ').replace(/\\s+([,.;!?])/g, '$1')
    }));
  }

  button.addEventListener('click', async () => {
    const plan = window.neovidaiPlan;
    const file = panel.querySelector('#freeNarrationAudio')?.files?.[0];
    if (!plan?.voiceoverAudio?.url) {
      status.textContent = 'Upload a narration audio file first.';
      return;
    }
    if (!file) {
      status.textContent = 'Please reselect the narration file in this session before transcribing. Audio files are intentionally not uploaded to cloud storage.';
      return;
    }
    const run = ++activeRun;
    button.disabled = true;
    preview.value = '';
    try {
      status.textContent = 'Reading your audio locally…';
      const decoded = await decodeToMono16k(file);
      if (run !== activeRun) return;
      const transcriber = await getTranscriber((message) => { status.textContent = message; });
      if (run !== activeRun) return;
      status.textContent = 'Transcribing the uploaded voiceover and aligning word timestamps…';
      const result = await transcriber(decoded.audio, {
        return_timestamps: 'word',
        chunk_length_s: 30,
        stride_length_s: 5
      });
      if (run !== activeRun) return;
      const segments = groupWords(result.chunks, decoded.duration);
      const next = { ...window.neovidaiPlan, audioCaptionSegments: segments, audioCaptionDuration: decoded.duration, audioCaptionSourceName: file.name };
      setPlan(next);
      preview.value = segments.map((segment) => segment.text).join(' ');
      status.textContent = 'Done: ' + segments.length + ' timed caption groups generated from the uploaded audio. Review the wording and play the voiceover to check alignment.';
    } catch (error) {
      status.textContent = 'Transcription could not be completed: ' + error.message + ' Your uploaded audio has not been sent to a server.';
    } finally {
      if (run === activeRun) button.disabled = false;
    }
  });

  panel.addEventListener('change', (event) => {
    if (event.target?.id === 'freeNarrationAudio') {
      activeRun += 1;
      preview.value = '';
      const plan = window.neovidaiPlan;
      if (plan?.audioCaptionSegments) {
        const next = { ...plan };
        delete next.audioCaptionSegments;
        delete next.audioCaptionDuration;
        delete next.audioCaptionSourceName;
        setPlan(next);
      }
      status.textContent = 'Narration changed. Generate fresh captions from this audio so the transcript and timings cannot become stale.';
    }
  });
  panel.querySelector('#freeClearNarration')?.addEventListener('click', () => {
    activeRun += 1;
    preview.value = '';
    const plan = window.neovidaiPlan;
    if (plan?.audioCaptionSegments) {
      const next = { ...plan };
      delete next.audioCaptionSegments;
      delete next.audioCaptionDuration;
      delete next.audioCaptionSourceName;
      setPlan(next);
    }
    status.textContent = 'Narration removed. Audio-synchronised captions have also been cleared.';
  });

  window.addEventListener('neovidai:plan-ready', () => {
    const plan = window.neovidaiPlan;
    if (plan?.audioCaptionSegments?.length) {
      preview.value = plan.audioCaptionSegments.map((segment) => segment.text).join(' ');
      status.textContent = 'Saved audio-matched captions are loaded. Re-transcribe after replacing the narration.';
    } else {
      preview.value = '';
      status.textContent = 'Transcribe the actual uploaded voiceover locally in this browser. The first run downloads a free speech model; no audio is sent to NEOVIDAI or a transcription API.';
    }
  });
})();