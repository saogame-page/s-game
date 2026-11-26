const PREFECTURE_TRIVIA = (() => {
  const settingKey = 'sgame.pref-quiz.trivia.enabled';
  const recentKey = 'sgame.pref-quiz.trivia.recent';
  const byId = id => document.getElementById(id);
  const setting = byId('trivia-enabled');
  const panel = byId('capture-trivia');
  const text = byId('trivia-text');
  const photo = byId('trivia-photo');
  const speak = byId('trivia-speak');
  const status = byId('trivia-speech-status');
  const synth = window.speechSynthesis;
  const Speech = window.SpeechSynthesisUtterance;
  const parents = new Map(byId('pref-pokedex-data').pokedexData.pokemon.map(entry => [entry.id, entry.parent]));
  let recent = {};
  let utterance;
  try {
    setting.checked = localStorage.getItem(settingKey) !== 'off';
    const saved = JSON.parse(localStorage.getItem(recentKey));
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) recent = saved;
  } catch { /* Settings still work for the current page. */ }

  setting.addEventListener('change', () => {
    try { localStorage.setItem(settingKey, setting.checked ? 'on' : 'off'); } catch {}
  });

  function stop() {
    if (utterance) {
      utterance = null;
      synth.cancel();
    }
  }

  function hide() {
    stop();
    panel.hidden = true;
    status.hidden = true;
    photo.hidden = true;
    photo.removeAttribute('src');
  }

  function select(code, id) {
    const facts = PREF_TRIVIA_TEXT[code]?.split('|');
    if (!facts?.length) return null;
    while (parents.get(id)) id = parents.get(id);
    const eligible = facts.map((_, index) => index).filter(index => index !== recent[code]);
    const related = eligible.filter(index => PREF_TRIVIA_MATCHES[code]?.[index]?.includes(id));
    const choices = related.length ? related : eligible;
    const index = choices[Math.floor(Math.random() * choices.length)];
    recent[code] = index;
    try { localStorage.setItem(recentKey, JSON.stringify(recent)); } catch {}
    return { index, parts: facts[index].match(/^([^\u3040-\u30ff]+)(.+)$/u) };
  }

  function show(code, id) {
    hide();
    if (!setting.checked) return;
    const choice = select(code, id);
    if (!choice?.parts) return;
    byId('trivia-icon').textContent = choice.parts[1];
    text.textContent = choice.parts[2];
    if (code === '29' && choice.index === 0) {
      photo.src = 'images/trivia/nara-deer.webp';
      photo.hidden = false;
    }
    speak.hidden = !(synth && Speech);
    panel.hidden = false;
  }

  photo.addEventListener('error', () => { photo.hidden = true; });
  speak.addEventListener('click', () => {
    stop();
    status.hidden = true;
    const request = new Speech(text.textContent);
    request.lang = 'ja-JP';
    request.rate = 0.88;
    const voice = synth.getVoices().find(option => option.localService && /^ja\b/i.test(option.lang));
    if (voice) request.voice = voice;
    request.onend = () => { if (utterance === request) utterance = null; };
    request.onerror = () => {
      if (utterance !== request) return;
      utterance = null;
      status.textContent = 'よみあげが できませんでした。';
      status.hidden = false;
    };
    utterance = request;
    synth.speak(request);
  });
  window.addEventListener('pagehide', stop);
  return {show, hide};
})();
