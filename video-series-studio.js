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
  const helper = window.NEOVIDAIVideoSeries;

  let currentParts = [];

  function updateDraft() {
    window.neovidaiVideoSeriesDraft = {
      parts: currentParts.map((part) => ({ ...part })),
      sourceNarration: narrationInput.value,
      requestedPartCount: Number(partCountInput.value) || 2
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
      note.textContent = 'This part is prepared independently. Rendering, thumbnails and YouTube scheduling will be added in the next production steps.';

      card.append(heading, titleLabel, narrationLabel, note);
      partsList.append(card);
    });

    resultSummary.textContent = result.actualPartCount + ' parts created · ' + result.totalWords + ' words total. Review and edit each part below.';
    resultWarning.textContent = result.warning || '';
    resultWarning.hidden = !result.warning;
    resultPanel.hidden = false;
    updateDraft();
  }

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

  partCountInput.addEventListener('change', () => {
    resultPanel.hidden = true;
    currentParts = [];
    updateDraft();
  });
})();
