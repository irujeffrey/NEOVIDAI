(() => {
  const panel = document.querySelector('#planPanel');
  if (!panel) return;
  const style = document.createElement('style');
  style.textContent = `
    .free-edit-studio{margin-top:22px;padding:20px;border:1px solid var(--line);border-radius:12px;background:#111116}
    .free-edit-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .free-edit-head h3{margin:0;font-size:16px}.free-edit-actions{display:flex;gap:8px;flex-wrap:wrap}
    .free-edit-actions button,.scene-edit-actions button{border:1px solid var(--line);border-radius:7px;padding:8px 10px;background:#24242b;color:var(--text);cursor:pointer;font-size:11px}
    .free-edit-actions button:hover,.scene-edit-actions button:hover{border-color:var(--orange)}
    .free-edit-note{color:var(--muted);font-size:10px;line-height:1.5}
    .free-scene-editor{display:grid;gap:10px;margin-top:15px}
    .free-scene{padding:13px;border:1px solid var(--line);border-radius:9px;background:#19191f}
    .free-scene-top{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:9px}
    .free-scene-top strong{font-size:11px;color:var(--orange-soft)}
    .free-scene label{display:grid;gap:5px;margin-top:8px;color:var(--muted);font-size:10px}
    .free-scene input,.free-scene textarea,.free-edit-studio select{width:100%;padding:9px;border:1px solid #383740;border-radius:7px;background:#101014;color:var(--text);font:inherit;font-size:11px}
    .free-scene textarea{min-height:58px;resize:vertical}
    .scene-edit-actions{display:flex;gap:5px}.scene-edit-actions button{padding:6px 8px}
    .free-voice-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:15px}
    .free-voice-row select{max-width:280px}.free-voice-row button{border:0;border-radius:7px;padding:9px 12px;background:var(--orange);color:#17100e;font-weight:700;cursor:pointer}
    .free-edit-studio button:disabled{opacity:.45;cursor:not-allowed}
  `;
  document.head.append(style);
  const editor = document.createElement('section');
  editor.className = 'free-edit-studio';
  editor.innerHTML = '<div class="free-edit-head"><h3>Free scene editor</h3><div class="free-edit-actions"><button type="button" id="freeAddScene">+ Add scene</button><button type="button" id="freeExportScript">Download script</button><button type="button" id="freeExportSrt">Download subtitles (.srt)</button></div></div><p class="free-edit-note">Edit scene text, change order, or remove scenes. Changes are used by the next render. Download your edited script or estimated-timing subtitles at any time.</p><div class="free-scene-editor" id="freeSceneEditor"></div><div class="free-voice-row"><label for="freeLocalMedia">Add your own visuals (this device only)</label><input id="freeLocalMedia" type="file" accept="image/*,video/*" multiple><button type="button" id="freeClearMedia">Clear uploaded visuals</button></div><p class="free-edit-note">Local uploads are used only in this browser session and are not uploaded to a paid cloud service. Add them again after reopening a project.</p><div class="free-voice-row"><label for="freeVoiceSelect">Device voice</label><select id="freeVoiceSelect"><option value="">Default device voice</option></select><button type="button" id="freeSpeak">▶ Preview narration</button><button type="button" id="freeStopSpeak">■ Stop</button></div><p class="free-edit-note" id="freeVoiceNote">Narration preview uses your browser/device speech engine. Available voices vary by device; this preview is not embedded in the exported video.</p>';
  panel.append(editor);
  const list = editor.querySelector('#freeSceneEditor');
  const voiceSelect = editor.querySelector('#freeVoiceSelect');
  let plan = null;
  let voices = [];
  const getPlan = () => window.neovidaiPlan || plan;
  function updatePlan(next) {
    plan = next;
    window.neovidaiPlan = next;
    window.dispatchEvent(new CustomEvent('neovidai:plan-updated', { detail: { plan: next } }));
    renderEditor();
    const note = editor.querySelector('#freeVoiceNote');
    if (window.neovidaiSaveCurrentPlan) {
      window.neovidaiSaveCurrentPlan(next).then(saved => {
        if (saved) note.textContent = 'Scene changes saved to your private project.';
        else note.textContent = 'Changes are active in this editor. Sign in to save them to your private workspace.';
      }).catch(error => { note.textContent = 'Changes are active, but saving failed: ' + error.message; });
    }
  }
  function renderEditor() {
    const active = getPlan();
    list.replaceChildren();
    if (!active || !Array.isArray(active.scenes)) return;
    active.scenes.forEach((scene, index) => {
      const card = document.createElement('article'); card.className = 'free-scene';
      const top = document.createElement('div'); top.className = 'free-scene-top';
      const heading = document.createElement('strong'); heading.textContent = 'SCENE ' + String(index + 1).padStart(2,'0');
      const actions = document.createElement('div'); actions.className = 'scene-edit-actions';
      [['↑','Move up',index===0],['↓','Move down',index===active.scenes.length-1],['Remove','Remove scene',active.scenes.length===1]].forEach(([label,title,disabled], actionIndex) => {
        const button=document.createElement('button'); button.type='button'; button.textContent=label; button.title=title; button.disabled=disabled;
        button.addEventListener('click',()=>{const copy={...active,scenes:[...active.scenes]};if(actionIndex===2){copy.scenes.splice(index,1)}else{const target=index+(actionIndex===0?-1:1);[copy.scenes[index],copy.scenes[target]]=[copy.scenes[target],copy.scenes[index]]}updatePlan(copy)});
        actions.append(button);
      });
      top.append(heading,actions); card.append(top);
      [['time','Timing','text'],['visual','Visual direction','text'],['narration','Narration','textarea']].forEach(([key,label,type])=>{
        const wrap=document.createElement('label');wrap.textContent=label;
        const field=document.createElement(type==='textarea'?'textarea':'input');if(type!=='textarea')field.type='text';field.value=scene[key]||'';
        field.addEventListener('input',()=>{const copy={...getPlan(),scenes:getPlan().scenes.map((item,i)=>i===index?{...item,[key]:field.value}:item)};plan=copy;window.neovidaiPlan=copy;});
        field.addEventListener('change',()=>{const copy={...getPlan(),scenes:getPlan().scenes.map((item,i)=>i===index?{...item,[key]:field.value}:item)};updatePlan(copy)});
        wrap.append(field);card.append(wrap);
      });
      list.append(card);
    });
  }
  function download(name, content, mime) {
    const blob=new Blob([content],{type:mime});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function plainScript() {
    const p=getPlan();if(!p)return '';
    return [p.title||'Untitled video','', 'HOOK',p.hook||'','',...(p.scenes||[]).flatMap((s,i)=>['SCENE '+(i+1)+' · '+(s.time||''),'VISUAL: '+(s.visual||''),'NARRATION: '+(s.narration||''),'']), 'CAPTIONS',...(p.captions||[])].join('\n');
  }
  function srtTime(seconds){const ms=Math.max(0,Math.round(seconds*1000));const h=String(Math.floor(ms/3600000)).padStart(2,'0');const m=String(Math.floor(ms%3600000/60000)).padStart(2,'0');const s=String(Math.floor(ms%60000/1000)).padStart(2,'0');const milli=String(ms%1000).padStart(3,'0');return h+':'+m+':'+s+','+milli}
  editor.querySelector('#freeAddScene').addEventListener('click',()=>{const p=getPlan();if(!p)return;if(p.scenes.length>=8){editor.querySelector('#freeVoiceNote').textContent='A project can contain up to 8 scenes. Remove a scene before adding another.';return}updatePlan({...p,scenes:[...p.scenes,{time:'New scene',visual:'Describe the visual for this scene.',narration:'Write the narration for this scene.'}]})});
  editor.querySelector('#freeExportScript').addEventListener('click',()=>{const p=getPlan();if(!p)return;download('neovidai-edited-script.txt',plainScript(),'text/plain;charset=utf-8')});
  editor.querySelector('#freeExportSrt').addEventListener('click',()=>{const p=getPlan();if(!p)return;const scenes=(p.scenes||[]).filter(s=>(s.narration||'').trim());const total=60/Math.max(1,scenes.length);const srt=scenes.map((s,i)=>(i+1)+'\n'+srtTime(i*total)+' --> '+srtTime((i+1)*total)+'\n'+s.narration.trim()).join('\n\n');download('neovidai-subtitles-estimated.srt',srt+'\n','text/plain;charset=utf-8');editor.querySelector('#freeVoiceNote').textContent='Subtitle timings are estimated evenly across 60 seconds. Adjust them in a subtitle editor to match your final video.'});
  const localMediaInput = editor.querySelector('#freeLocalMedia');
  const localMediaUrls = [];
  localMediaInput.addEventListener('change', () => {
    const files = Array.from(localMediaInput.files || []);
    if (files.length > 12) { editor.querySelector('#freeVoiceNote').textContent = 'Choose up to 12 images or videos at a time.'; localMediaInput.value = ''; return; }
    if (files.some(file => !file.type.startsWith('image/') && !file.type.startsWith('video/'))) { editor.querySelector('#freeVoiceNote').textContent = 'Only image and video files are supported.'; localMediaInput.value = ''; return; }
    if (files.some(file => file.size > 100 * 1024 * 1024)) { editor.querySelector('#freeVoiceNote').textContent = 'Each local visual must be 100 MB or smaller.'; localMediaInput.value = ''; return; }
    localMediaUrls.splice(0).forEach(url => URL.revokeObjectURL(url));
    const uploads = files.map(file => {
      const url = URL.createObjectURL(file); localMediaUrls.push(url);
      return { type: file.type.startsWith('video/') ? 'video' : 'image', url, preview: url, author: 'Your device' };
    });
    const active = getPlan(); if (!active) return;
    updatePlan({ ...active, media: uploads });
    editor.querySelector('#freeVoiceNote').textContent = uploads.length + ' local visual(s) ready for this session. They are not uploaded to a cloud provider.';
  });
  editor.querySelector('#freeClearMedia').addEventListener('click', () => {
    localMediaUrls.splice(0).forEach(url => URL.revokeObjectURL(url));
    localMediaInput.value = '';
    const active = getPlan(); if (active) { const copy={...active}; delete copy.media; updatePlan(copy); }
    editor.querySelector('#freeVoiceNote').textContent = 'Local visuals cleared. Stock visuals can be loaded again from the media search.';
  });
  function loadVoices(){if(!('speechSynthesis'in window)){editor.querySelector('#freeVoiceNote').textContent='This browser does not support device speech synthesis.';editor.querySelector('#freeSpeak').disabled=true;return}voices=window.speechSynthesis.getVoices();const previous=voiceSelect.value;voiceSelect.replaceChildren(new Option('Default device voice',''));voices.forEach((v,i)=>voiceSelect.add(new Option(v.name+' ('+v.lang+')',String(i))));voiceSelect.value=previous}
  if('speechSynthesis'in window){loadVoices();window.speechSynthesis.onvoiceschanged=loadVoices}
  editor.querySelector('#freeSpeak').addEventListener('click',()=>{const p=getPlan();if(!p||!('speechSynthesis'in window))return;window.speechSynthesis.cancel();const text=(p.scenes||[]).map(s=>s.narration).filter(Boolean).join(' ');if(!text){editor.querySelector('#freeVoiceNote').textContent='Add narration to at least one scene first.';return}const utterance=new SpeechSynthesisUtterance(text);const selected=voiceSelect.value;if(selected!==''&&voices[Number(selected)])utterance.voice=voices[Number(selected)];utterance.rate=1;window.speechSynthesis.speak(utterance);editor.querySelector('#freeVoiceNote').textContent='Playing a device-generated preview. Voice availability and sound quality depend on your browser and operating system.'});
  editor.querySelector('#freeStopSpeak').addEventListener('click',()=>{if('speechSynthesis'in window)window.speechSynthesis.cancel()});
  window.addEventListener('neovidai:plan-ready',()=>{plan=getPlan();renderEditor()});
  window.addEventListener('neovidai:plan-updated',()=>{plan=getPlan()});
  const observer=new MutationObserver(()=>{if(!panel.hidden&&window.neovidaiPlan){plan=window.neovidaiPlan;renderEditor()}});
  observer.observe(panel,{attributes:true,attributeFilter:['hidden']});
})();
