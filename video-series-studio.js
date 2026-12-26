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
  const audioInput = document.getElementById('seriesAudioFile');
  const transcribeButton = document.getElementById('transcribeSeriesAudio');
  const audioStatus = document.getElementById('seriesAudioStatus');
  const progressPanel = document.getElementById('seriesTranscriptionProgress');
  const progressBar = document.getElementById('seriesTranscriptionBar');
  const progressLabel = document.getElementById('seriesTranscriptionLabel');
  const progressDetail = document.getElementById('seriesTranscriptionDetail');
  const helper = window.NEOVIDAIVideoSeries;

  let currentParts = [];
  let sourceAudioFile = null;
  let transcriptionResult = null;

  function updateDraft() {
    window.neovidaiVideoSeriesDraft = {
      parts: currentParts.map((part) => ({ ...part })),
      sourceNarration: narrationInput.value,
      requestedPartCount: Number(partCountInput.value) || 2,
      sourceAudioFile,
      transcription: transcriptionResult
    };
  }

  function renderParts(result) {
    partsList.replaceChildren();
    currentParts = result.parts.map((part) => ({ ...part, customTitle: part.title }));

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
        duration.textContent = currentParts[index].wordCount + ' words · approx. ' + Math.max(1, Math.ceil(currentParts[index].wordCount / 2.3 / 60)) + ' min';
        updateDraft();
      });
      narrationLabel.append(narration);

      const note = document.createElement('p');
      note.className = 'series-part-note';
      note.textContent = 'This part is prepared independently. Rendering, thumbnails and YouTube scheduling will be added in later production steps.';
      card.append(heading, titleLabel, narrationLabel, note);
      partsList.append(card);
    });

    resultSummary.textContent = result.actualPartCount + ' parts created · ' + result.totalWords + ' words total. Review and edit each part below.';
    resultWarning.textContent = result.warning || '';
    resultWarning.hidden = !result.warning;
    resultPanel.hidden = false;
    updateDraft();
  }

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

  clearButton.addEventListener('click', () => {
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
    updateDraft();
    narrationInput.focus();
  });

  narrationInput.addEventListener('input', () => {
    resultPanel.hidden = true;
    currentParts = [];
    updateDraft();
  });

  audioInput.addEventListener('change', () => {
    sourceAudioFile = audioInput.files && audioInput.files[0] || null;
    transcriptionResult = null;
    audioStatus.textContent = sourceAudioFile ? 'Audio selected. Click Transcribe narration audio to extract the spoken words.' : 'You can upload narration audio or paste a transcript.';
    updateDraft();
  });

  partCountInput.addEventListener('change', () => {
    resultPanel.hidden = true;
    currentParts = [];
    updateDraft();
  });
})();
