(function (root) {
  'use strict';

  const THEMES = {
    cinematic: { accent: '#ff754f', kicker: 'ORIGINAL STORY', brand: 'NEOVIDAI FILMS', panel: 'rgba(5, 8, 14, 0.92)' },
    documentary: { accent: '#e8c36b', kicker: 'THE DOCUMENTARY', brand: 'NEOVIDAI DOCUMENTARIES', panel: 'rgba(7, 13, 18, 0.93)' },
    bold: { accent: '#f6df37', kicker: 'MUST WATCH', brand: 'NEOVIDAI', panel: 'rgba(8, 8, 10, 0.92)' },
    minimal: { accent: '#ffffff', kicker: 'NEOVIDAI ORIGINAL', brand: 'NEOVIDAI', panel: 'rgba(8, 8, 10, 0.82)' }
  };

  function wrapText(ctx, text, maxWidth, maxLines) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    for (const word of words) {
      const candidate = line ? line + ' ' + word : word;
      if (line && ctx.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = word;
        if (lines.length === maxLines - 1) break;
      } else line = candidate;
    }
    if (line && lines.length < maxLines) lines.push(line);
    const consumed = lines.join(' ').split(/\s+/).length;
    if (consumed < words.length && lines.length) {
      let last = lines[lines.length - 1];
      while (last && ctx.measureText(last + '…').width > maxWidth) last = last.slice(0, -1).replace(/\s+\S*$/, '');
      lines[lines.length - 1] = (last || lines[lines.length - 1]).replace(/[.,:;!?-]*$/, '') + '…';
    }
    return lines;
  }

  function loadImage(blob) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const image = new Image();
      image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
      image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('The video frame could not be opened for thumbnail design.')); };
      image.src = url;
    });
  }

  async function createThumbnail({ imageBlob, artworkBlob, title, kicker, theme = 'cinematic' }) {
    const backgroundBlob = artworkBlob instanceof Blob && artworkBlob.type.startsWith('image/') ? artworkBlob : imageBlob;
    if (!(backgroundBlob instanceof Blob) || !backgroundBlob.type.startsWith('image/')) throw new Error('Generate original artwork or render a video frame before designing the thumbnail.');
    const image = await loadImage(backgroundBlob);
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Your browser could not create the thumbnail canvas.');
    const width = canvas.width, height = canvas.height;
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const cropWidth = width / scale, cropHeight = height / scale;
    const cropX = Math.max(0, (image.naturalWidth - cropWidth) / 2);
    const cropY = Math.max(0, (image.naturalHeight - cropHeight) / 2);
    ctx.drawImage(image, cropX, cropY, cropWidth, cropHeight, 0, 0, width, height);

    const preset = THEMES[theme] || THEMES.cinematic;
    const imageShade = ctx.createLinearGradient(0, 0, width, 0);
    imageShade.addColorStop(0, preset.panel);
    imageShade.addColorStop(0.48, 'rgba(5, 8, 14, 0.66)');
    imageShade.addColorStop(1, 'rgba(5, 8, 14, 0.04)');
    ctx.fillStyle = imageShade;
    ctx.fillRect(0, 0, width, height);
    const bottomShade = ctx.createLinearGradient(0, height * 0.55, 0, height);
    bottomShade.addColorStop(0, 'rgba(0,0,0,0)');
    bottomShade.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = bottomShade;
    ctx.fillRect(0, 0, width, height);

    const left = 92;
    ctx.fillStyle = preset.accent;
    ctx.fillRect(left, 112, 8, 40);
    ctx.fillStyle = preset.accent;
    ctx.font = '800 22px Arial, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(kicker || preset.kicker).trim().toUpperCase().slice(0, 38), left + 28, 132);

    const headline = String(title || 'A STORY WORTH WATCHING').replace(/\s+/g, ' ').trim().slice(0, 110).toUpperCase();
    ctx.font = '900 76px Arial Black, Arial, sans-serif';
    const lines = wrapText(ctx, headline, 720, 3);
    const fontSize = lines.length === 3 ? 62 : lines.length === 2 ? 72 : 82;
    ctx.font = `900 ${fontSize}px Arial Black, Arial, sans-serif`;
    const lineHeight = fontSize * 1.06;
    const titleY = 250;
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffffff';
    lines.forEach((line, index) => ctx.fillText(line, left, titleY + index * lineHeight));
    ctx.shadowBlur = 0;

    const ruleY = Math.min(620, titleY + lines.length * lineHeight + 22);
    ctx.fillStyle = preset.accent;
    ctx.fillRect(left, ruleY, 112, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '700 18px Arial, sans-serif';
    ctx.fillText(preset.brand, left, 665);

    return new Promise((resolve, reject) => canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('The professional thumbnail could not be exported.'));
    }, 'image/png'));
  }

  root.NEOVIDAIThumbnailStudio = { createThumbnail };
  if (typeof module !== 'undefined' && module.exports) module.exports = { createThumbnail };
})(typeof window !== 'undefined' ? window : globalThis);
