(function (root) {
  const CATEGORIES = [
    { id: '27', name: 'Education', terms: ['tutorial','lesson','learn','learning','explainer','educational','mathematics','math','science lesson','how it works','documentary about history','study guide','classroom','course','training'] },
    { id: '10', name: 'Music', terms: ['song','music video','official audio','lyrics','singer','album','instrumental','worship song','blues','afrobeats','soundtrack'] },
    { id: '20', name: 'Gaming', terms: ['gameplay','gaming','walkthrough','minecraft','fortnite',' roblox ','video game','gamer','game review'] },
    { id: '28', name: 'Science & Technology', terms: ['technology','tech review','artificial intelligence','ai tools','software','programming','coding','gadgets',' smartphone ','computer','robotics'] },
    { id: '26', name: 'Howto & Style', terms: ['how to','step by step','diy','makeup','beauty tutorial','fashion','skincare','recipe','cooking tutorial','hair tutorial','craft'] },
    { id: '25', name: 'News & Politics', terms: ['breaking news','news update','politics','election','government policy','current affairs','political analysis'] },
    { id: '17', name: 'Sports', terms: ['football match','soccer','basketball','nba','premier league','match highlights','sports analysis','tennis','boxing','cricket'] },
    { id: '19', name: 'Travel & Events', terms: ['travel vlog','travel guide','tourism','destination','city tour','wedding ceremony','event highlights','vacation','hotel review'] },
    { id: '23', name: 'Comedy', terms: ['comedy sketch','stand up comedy','funny skit','parody','prank','humorous'] },
    { id: '22', name: 'People & Blogs', terms: ['personal vlog','day in my life','personal story','interview','life update','family vlog','opinion'] },
    { id: '24', name: 'Entertainment', terms: ['short film','movie','cinematic story','drama','thriller','fictional story','motivational story','documentary','animation','entertainment'] }
  ];
  function collectText(plan) {
    if (!plan || typeof plan !== 'object') return '';
    const parts = [plan.title, plan.topic, plan.description, plan.synopsis, plan.script, plan.narration, plan.genre, plan.contentType];
    for (const scene of Array.isArray(plan.scenes) ? plan.scenes : []) {
      if (scene && typeof scene === 'object') parts.push(scene.narration, scene.visual, scene.visualPrompt);
    }
    return parts.filter(value => typeof value === 'string').join(' ').toLowerCase().replace(/\s+/g, ' ');
  }
  function chooseYouTubeCategory(plan) {
    const text = collectText(plan);
    if (!text.trim()) return { id: '24', name: 'Entertainment', reason: 'General entertainment is the safe default when there is not enough video information.' };
    const ranked = CATEGORIES.map((category, order) => {
      const score = category.terms.reduce((total, term) => {
        const normalized = term.trim();
        const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const matches = text.match(new RegExp('(?:^|\\b)' + escaped + '(?:$|\\b)', 'g'));
        return total + (matches ? matches.length * (normalized.includes(' ') ? 3 : 2) : 0);
      }, 0);
      return { ...category, score, order };
    }).sort((a, b) => b.score - a.score || a.order - b.order);
    const best = ranked[0];
    if (!best || best.score === 0) return { id: '24', name: 'Entertainment', reason: 'No strong topic signal; using Entertainment.' };
    return { id: best.id, name: best.name, reason: 'Selected from the video title, description, script and scene content.' };
  }
  const api = { chooseYouTubeCategory };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.NEOVIDAIYouTubeCategory = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
