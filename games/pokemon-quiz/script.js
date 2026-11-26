"use strict";

const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx;
function getAC() { if (!audioCtx) audioCtx = new AudioCtx(); return audioCtx; }

/** ピンポーン（せいかい） */
function playPinPon() {
  const ac = getAC();
  const make = (freq, start, dur, vol = 0.45) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    o.connect(g); g.connect(ac.destination);
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    o.start(start); o.stop(start + dur + 0.05);
  };
  const t = ac.currentTime;
  make(880, t,        0.5);
  make(660, t + 0.22, 0.65);
}

/** ブブー（ふせいかい） */
function playBuBu() {
  const ac = getAC();
  [0, 0.20].forEach(d => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'square'; o.frequency.value = 170;
    o.connect(g); g.connect(ac.destination);
    const t = ac.currentTime + d;
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.start(t); o.stop(t + 0.25);
  });
}

/** ファンファーレ（けっか） */
function playFinale() {
  const ac = getAC();
  [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = f;
    o.connect(g); g.connect(ac.destination);
    const t = ac.currentTime + i * 0.13;
    g.gain.setValueAtTime(0.26, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    o.start(t); o.stop(t + 0.32);
  });
}

// ============================================================
// キラキラエフェクト
// ============================================================
const SPARKS = ['⭐','✨','🌟','💫','⚡','✨','🌟','💛','⭐','✨'];

function launchSparkles(cx, cy) {
  SPARKS.forEach((em, i) => {
    const el = document.createElement('span');
    el.className = 'sparkle-particle';
    el.textContent = em;
    const sz  = 1.1 + Math.random() * 1.3;
    el.style.fontSize = sz + 'rem';
    el.style.left     = cx + 'px';
    el.style.top      = cy + 'px';
    const angle = (360 / SPARKS.length) * i + Math.random() * 15;
    const dist  = 70 + Math.random() * 110;
    const tx = Math.cos(angle * Math.PI / 180) * dist;
    const ty = Math.sin(angle * Math.PI / 180) * dist - 50;
    el.style.setProperty('--tx',  tx + 'px');
    el.style.setProperty('--ty',  ty + 'px');
    el.style.setProperty('--tr',  ((Math.random() - 0.5) * 540) + 'deg');
    el.style.setProperty('--dur', (0.75 + Math.random() * 0.35) + 's');
    el.style.animationDelay = (i * 0.042) + 's';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1200);
  });
}

function sparkleFromFrame() {
  const r = document.getElementById('pokemon-frame').getBoundingClientRect();
  launchSparkles(r.left + r.width / 2, r.top + r.height / 2);
}

const byId = id => document.getElementById(id);
const form = byId("quiz-settings");
const startButton = byId("quiz-start-btn");
const status = byId("quiz-status");
const buttons = [...byId("choices").querySelectorAll("button")];
const storageKey = "pkquiz_national_settings_v1";
const generations = ["カントー", "ジョウト", "ホウエン", "シンオウ", "イッシュ", "カロス", "アローラ", "ガラル・ヒスイ", "パルデア"];
const groups = {
  hisui: ["LEGENDS アルセウス", ["legends-arceus"]],
  za: ["LEGENDS Z-A", ["legends-za", "legends-za-switch2"]],
  sv: ["スカーレット・バイオレット", ["scarlet", "violet"]],
  swsh: ["ソード・シールド", ["sword", "shield"]],
};
const imageCache = new Map();
const profiles = new Map(Object.entries(window.PokemonQuizVisualProfiles || {}).map(([key, values]) =>
  [key, [...values].map(value => parseInt(value, 16))]));

let catalog;
let selectedGenerations = [];
let pool = [];
let settingsVersion = 0;
let starting = false;
let questions = [];
let wrong = [];
let current = 0;
let score = 0;
let answered = false;

function preferences() {
  const fields = form.elements;
  return {
    generations: selectedGenerations, game: fields.game.value, otherGame: fields.otherGame.value,
    type: fields.type.value, difficulty: fields.difficulty.value, count: Number(fields.count.value),
    mega: fields.mega.checked, regional: fields.regional.checked,
  };
}

function restore() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
  if (!saved || typeof saved !== "object") return;
  selectedGenerations = Array.isArray(saved.generations)
    ? [...new Set(saved.generations.filter(n => Number.isInteger(n) && n >= 1 && n <= 9))] : [];
  if (selectedGenerations.length === 9) selectedGenerations = [];
  for (const key of ["game", "otherGame", "type", "difficulty", "count"]) {
    const field = form.elements[key];
    if ([...field.options].some(option => option.value === String(saved[key]))) field.value = saved[key];
  }
  for (const key of ["mega", "regional"]) form.elements[key].checked = saved[key] === true;
}

function persist(settings) {
  try { localStorage.setItem(storageKey, JSON.stringify(settings)); } catch {}
}

function renderGenerations() {
  const picker = byId("quiz-region-picker");
  picker.replaceChildren();
  for (const [number, label] of ["ぜんぶ（1,025ひき）", ...generations.map((name, index) =>
    `第${index + 1}せだい・${name}`)].entries()) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "quiz-region-chip";
    button.textContent = label;
    const selected = number ? selectedGenerations.includes(number) : selectedGenerations.length === 0;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
    button.onclick = () => {
      selectedGenerations = !number ? [] : selectedGenerations.includes(number)
        ? selectedGenerations.filter(value => value !== number) : [...selectedGenerations, number];
      if (selectedGenerations.length === 9) selectedGenerations = [];
      renderGenerations();
      picker.children[number].focus({preventScroll: true});
      updatePool();
    };
    picker.append(button);
  }
}

function updateStart(enabled, text) {
  startButton.disabled = !enabled || starting;
  status.textContent = text;
}

async function updatePool() {
  const version = ++settingsVersion;
  const settings = preferences();
  persist(settings);
  pool = [];
  byId("other-game-label").hidden = settings.game !== "other";
  if (settings.game === "other" && !settings.otherGame) {
    updateStart(false, "れきだいソフトを えらんでね。");
    return;
  }
  const gameIds = settings.game === "other" ? [settings.otherGame] : groups[settings.game]?.[1];
  updateStart(false, "もんだいを さがしています…");
  try {
    const available = gameIds
      ? new Set((await Promise.all(gameIds.map(catalog.confirmedForms))).flatMap(set => [...set])) : null;
    if (version !== settingsVersion) return;
    const entries = catalog.entries.filter(entry => entry.imageURLs("detail").length);
    if (available && new Set(entries.filter(entry => available.has(entry.pokemonId)).map(entry => entry.number)).size < 10) {
      updateStart(false, "このソフトは準備中（じゅんびちゅう）です。ほかのソフトを えらんでね。");
      return;
    }
    pool = entries.filter(entry =>
      (entry.kind === "standard" || settings[entry.kind]) &&
      (!settings.generations.length || settings.generations.includes(entry.generation)) &&
      (!settings.type || entry.types.includes(Number(settings.type))) &&
      (!available || available.has(entry.pokemonId)));
    const number = new Set(pool.map(entry => entry.number)).size;
    if (number < settings.count) {
      updateStart(false, `いまの せっていでは ${number}ひき。もんだいの かずを へらすか、ほかの せっていを えらんでね。`);
      return;
    }
    const coverage = available ? " ソフトで であうことを かくにんできた ポケモンだけ。" : "";
    updateStart(true, `${number.toLocaleString("ja-JP")}ひきから ${settings.count}もん。${coverage}`);
  } catch (error) {
    if (version === settingsVersion) updateStart(false, `ソフトの データを よみこめませんでした。 ${error.message}`);
  }
}

function shuffle(source) {
  const items = [...source];
  for (let index = items.length - 1; index > 0; index--) {
    const target = Math.floor(Math.random() * (index + 1));
    [items[index], items[target]] = [items[target], items[index]];
  }
  return items;
}

function lookDistance(left, right) {
  const a = profiles.get(left.key);
  const b = profiles.get(right.key);
  if (!a || !b) return 0;
  return a.reduce((sum, value, index) => sum + Math.abs(value - b[index]) * (index < 16 ? 1 : 2), 0);
}

function createQuestion(entry, source, distractors, difficulty) {
  const count = difficulty === "easy" ? 3 : 4;
  const seen = new Set([entry.name.normalize("NFKC")]);
  const options = shuffle(distractors).filter(option => {
    const name = option.name.normalize("NFKC");
    if (option.number === entry.number || seen.has(name)) return false;
    seen.add(name);
    return true;
  });
  if (difficulty !== "normal") {
    const ranked = options.map(option => {
      const sameType = option.types.some(type => entry.types.includes(type));
      const distance = lookDistance(entry, option);
      const rank = difficulty === "hard" ? distance - (sameType ? 120 : 0) : -distance + (sameType ? 50 : 0);
      return {option, rank};
    });
    ranked.sort((a, b) => a.rank - b.rank);
    options.splice(0, options.length, ...ranked.slice(0, 10).map(item => item.option));
  }
  const choices = shuffle([entry, ...(difficulty === "normal" ? options : shuffle(options)).slice(0, count - 1)]);
  return {entry, source, choices};
}

function canLoad(src) {
  const image = new Image();
  return new Promise(resolve => {
    const timer = setTimeout(() => finish(false), 7000);
    function finish(ok) {
      clearTimeout(timer);
      image.onload = image.onerror = null;
      resolve(ok);
    }
    image.onload = () => finish(image.naturalWidth > 0);
    image.onerror = () => finish(false);
    image.src = src;
  });
}

function imageFor(entry) {
  if (!imageCache.has(entry.key)) {
    imageCache.set(entry.key, (async () => {
      for (const url of entry.imageURLs("detail")) if (await canLoad(url)) return url;
      return null;
    })().then(source => {
      if (!source) imageCache.delete(entry.key);
      return source;
    }));
  }
  return imageCache.get(entry.key);
}

async function pickPictures(candidates, count, version) {
  const randomized = shuffle(candidates);
  const picked = new Map();
  for (let index = 0; index < randomized.length && picked.size < count && version === settingsVersion; index += 8) {
    const batch = randomized.slice(index, index + 8).filter(entry => !picked.has(entry.number));
    const sources = await Promise.all(batch.map(imageFor));
    for (const [position, entry] of batch.entries()) {
      if (sources[position] && !picked.has(entry.number)) picked.set(entry.number, {entry, source: sources[position]});
      if (picked.size === count) break;
    }
  }
  return [...picked.values()];
}

function show(screen) {
  for (const id of ["start-screen", "quiz-screen", "result-screen"]) {
    byId(id).style.display = id === screen ? "flex" : "none";
  }
  window.scrollTo(0, 0);
}

function openSettings() {
  show("start-screen");
  if (catalog) updatePool();
}

async function startQuiz(retryPictures) {
  if (starting || !catalog) return;
  const settings = preferences();
  const version = settingsVersion;
  const retry = Array.isArray(retryPictures);
  if (!retry && new Set(pool.map(entry => entry.number)).size < settings.count) return;
  starting = true;
  updateStart(false, "がぞうを じゅんびしています…");
  if (AudioCtx) {
    try { getAC().resume().catch(() => {}); } catch {}
  }
  try {
    const pictures = retry ? retryPictures : await pickPictures(pool, settings.count, version);
    if (version !== settingsVersion) return;
    if (!retry && pictures.length < settings.count) {
      status.textContent = `ひらける がぞうは ${pictures.length}ひきです。もんだいを へらすか、せっていを かえてね。`;
      show("start-screen");
      return;
    }
    if (!pictures.length) return;
    const distractors = catalog.entries.filter(entry => entry.kind === "standard" || settings[entry.kind]);
    questions = pictures.map(({entry, source}) => createQuestion(entry, source, distractors, settings.difficulty));
    current = score = 0;
    wrong = [];
    show("quiz-screen");
    renderQuestion();
  } finally {
    starting = false;
    if (version !== settingsVersion) updatePool();
    else startButton.disabled = false;
  }
}

function renderQuestion() {
  const q = questions[current];
  answered = false;
  const frame = byId("pokemon-frame");
  frame.style.animation = "none";
  void frame.offsetWidth;
  frame.style.animation = "";
  const image = byId("pokemon-img");
  image.hidden = false;
  image.onerror = () => {
    if (questions[current] !== q) return;
    image.hidden = true;
    byId("pokemon-fallback").style.display = "block";
    byId("feedback").textContent = "がぞうを ひらけませんでした。せっていに もどってね。";
    buttons.forEach(button => { button.disabled = true; });
  };
  image.src = q.source;
  byId("pokemon-fallback").style.display = "none";
  byId("question-text").textContent = "このポケモンは だれ？";
  byId("feedback").textContent = "";
  byId("feedback").className = "";
  byId("next-btn").hidden = true;
  buttons.forEach((button, index) => {
    button.hidden = !q.choices[index];
    button.textContent = q.choices[index]?.name ?? "";
    button.disabled = false;
    button.className = "choice-btn";
  });
  updateScore();
  byId("question-text").focus({preventScroll: true});
}

function updateScore() {
  byId("progress-bar").style.width = `${(current + Number(answered)) / questions.length * 100}%`;
  byId("question-num").textContent = `もんだい ${current + 1} / ${questions.length}　せいかい ${score}もん`;
}

function answer(index) {
  const q = questions[current];
  if (answered || !q?.choices[index]) return;
  answered = true;
  const correct = q.choices[index] === q.entry;
  buttons.forEach((button, position) => {
    button.disabled = true;
    if (q.choices[position] === q.entry) button.classList.add("correct");
    if (!correct && index === position) button.classList.add("wrong");
  });
  if (correct) {
    score++;
    sparkleFromFrame();
  } else {
    wrong.push({entry: q.entry, source: q.source});
  }
  if (AudioCtx) {
    try { (correct ? playPinPon : playBuBu)(); } catch {}
  }
  updateScore();
  const feedback = byId("feedback");
  feedback.textContent = correct ? "⭕ すごい！ せいかい！" : `❌ せいかいは ${q.entry.name}！`;
  feedback.className = correct ? "correct" : "wrong";
  const next = byId("next-btn");
  next.textContent = current + 1 === questions.length ? "けっかを みる" : "つぎの もんだい";
  next.hidden = false;
  next.focus({preventScroll: true});
}

function results() {
  show("result-screen");
  const rate = score / questions.length;
  byId("result-emoji").textContent = rate === 1 ? "🏆" : rate >= 0.7 ? "🌟" : "😊";
  byId("result-subtitle").textContent = rate === 1 ? "ぜんぶ せいかい！" : "がんばったね！";
  byId("result-stars").innerHTML = '<div class="score-star-icon">⭐</div>';
  const fraction = document.createElement("div");
  fraction.className = "score-fraction";
  fraction.textContent = `${score} / ${questions.length}`;
  byId("result-stars").append(fraction);
  byId("result-score").textContent = `${questions.length}もんちゅう ${score}もん せいかい（${Math.round(rate * 100)}%）`;
  byId("missed-section").hidden = byId("retry-missed-btn").hidden = wrong.length === 0;
  byId("missed-list").replaceChildren(...wrong.map(({entry, source}) => {
    const item = document.createElement("li");
    const image = document.createElement("img");
    image.alt = "";
    image.loading = "lazy";
    image.src = source;
    item.append(image, entry.name);
    return item;
  }));
  if (AudioCtx) {
    try { playFinale(); } catch {}
  }
  byId("result-title").focus({preventScroll: true});
}

async function initialize() {
  catalog = await window.NationalPokemonCatalog.load();
  for (const [id, [label]] of Object.entries(groups)) form.elements.game.add(new Option(label, id));
  form.elements.game.add(new Option("その他の れきだいソフト", "other"));
  for (const game of catalog.games) {
    form.elements.otherGame.add(new Option(`${game.name}（${catalog.platforms[game.platform]}）`, game.id));
  }
  for (const [id, name] of Object.entries(catalog.typeNames)) form.elements.type.add(new Option(name, id));
  restore();
  renderGenerations();
  openSettings();
}

form.addEventListener("change", updatePool);
form.addEventListener("submit", event => {
  event.preventDefault();
  startQuiz();
});
buttons.forEach((button, index) => button.addEventListener("click", () => answer(index)));
byId("next-btn").onclick = () => {
  if (!answered) return;
  if (current + 1 === questions.length) results();
  else {
    current++;
    renderQuestion();
  }
};
byId("quit-btn").onclick = byId("change-region-btn").onclick = openSettings;
byId("retry-btn").onclick = () => startQuiz();
byId("retry-missed-btn").onclick = () => startQuiz(wrong);
byId("question-text").tabIndex = byId("result-title").tabIndex = -1;
initialize().catch(error => updateStart(false, `ずかんを よみこめませんでした。 ${error.message}`));

