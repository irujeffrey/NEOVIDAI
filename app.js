const form = document.querySelector('#videoForm');
const topic = document.querySelector('#topic');
const format = document.querySelector('#format');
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
const sceneList = document.querySelector('#sceneList');

const formatLabels = { short: '9:16', landscape: '16:9', square: '1:1' };
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3500);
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
format.addEventListener('change', updatePreview);

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const value = topic.value.trim();
  if (!value) {
    topic.focus();
    showToast('Give your video a topic to get started.');
    return;
  }

  const submitButton = form.querySelector('.primary-button');
  submitButton.disabled = true;
  submitButton.innerHTML = '<span>◌</span> Generating plan…';
  fetch('/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: value, format: format.options[format.selectedIndex].text, voice: document.querySelector('#voice').value, mediaSource: document.querySelector('#mediaSource').value }) })
    .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Generation failed.'); return data; })
    .then((plan) => {
      planTitle.textContent = plan.title;
      planHook.textContent = plan.hook;
      planDuration.textContent = plan.duration;
      planVoice.textContent = plan.voice;
      planMedia.textContent = plan.mediaSource;
      sceneList.innerHTML = plan.scenes.map((scene, index) => `<article class="scene-item"><span class="scene-number">0${index + 1}</span><div><span class="scene-time">${scene.time}</span><strong>${scene.visual}</strong><p>${scene.narration}</p></div></article>`).join('');
      planPanel.hidden = false;
      const row = document.createElement('div');
      row.className = 'table-row';
      row.innerHTML = `<span class="project-name"><span class="project-thumb thumb-one">04</span><strong>${value.replace(/[<>]/g, '')}</strong></span><span>${format.options[format.selectedIndex].text}</span><span>Just now</span><span class="status-pill green">Plan ready</span>`;
      projectList.appendChild(row);
      showToast(plan.status === 'demo' ? 'Demo plan created. Add GEMINI_API_KEY for live generation.' : 'Your video plan is ready to review.');
      planPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    })
    .catch((error) => showToast(error.message))
    .finally(() => { submitButton.disabled = false; submitButton.innerHTML = '<span>✦</span> Generate video plan <span class="arrow">→</span>'; });
});

document.querySelector('#newProjectButton').addEventListener('click', () => {
  topic.value = '';
  updatePreview();
  topic.focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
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

if (new URLSearchParams(window.location.search).get('youtube') === 'connected') showToast('YouTube connected successfully.');

updatePreview();
