const form = document.querySelector('#videoForm');
const topic = document.querySelector('#topic');
const format = document.querySelector('#format');
const previewFormat = document.querySelector('#previewFormat');
const previewTitle = document.querySelector('#previewTitle');
const toast = document.querySelector('#toast');
const projectList = document.querySelector('#projectList');
const youtubeButton = document.querySelector('#youtubeButton');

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

  const row = document.createElement('div');
  row.className = 'table-row';
  row.innerHTML = `<span class="project-name"><span class="project-thumb thumb-one">04</span><strong>${value.replace(/[<>]/g, '')}</strong></span><span>${format.options[format.selectedIndex].text}</span><span>Just now</span><span class="status-pill amber">Planning</span>`;
  projectList.appendChild(row);
  showToast('Your video plan is being prepared.');
  document.querySelector('#projects').scrollIntoView({ behavior: 'smooth', block: 'center' });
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
