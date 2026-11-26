const byId = id => document.getElementById(id);
const statusLabels = {
  catch: "つかまえられる",
  obtain: "しんかなどで なかまに",
  trade: "つうしんこうかん",
  transfer: "ほかのソフトから",
  dlc: "ついかコンテンツ（DLC）",
  event: "きかんげんていイベント",
  present: "でてくる（なかまにできるか かくにん中）",
  unavailable: "であえるけど なかまにできない",
  absent: "でてこない",
  unknown: "かくにん中",
};
const methodLabels = {catch: "つかまえる", npc: "ゲーム内のひとと こうかん", gift: "もらう"};
const tints = ["", "#eee6dc", "#ffddd3", "#dcebf8", "#ebdbfa", "#f8e5c8", "#f0e5cd",
  "#e9f0ce", "#e6def5", "#e3e8ed", "#ffe0cc", "#d8e9ff", "#d9efda", "#fff1b9",
  "#fbdce8", "#d5f1f6", "#dddcfd", "#e5dce8", "#ffe2ee"];
const numberLabel = id => String(id).padStart(3, "0");
const numberFormat = new Intl.NumberFormat("ja-JP");
const dialog = byId("detail");
const filters = ["query", "type", "generation", "category", "platform", "sort", "game", "status"];
const pageSize = 30;
const availabilityCache = new Map();
let data, catalog, species, games, images, manual;
let visible = [];
let renderToken = 0;
let shown = 0;
let opener;
let detailGame;

function element(tag, className, text) {
  const result = document.createElement(tag);
  if (className) result.className = className;
  if (text !== undefined) result.textContent = text;
  return result;
}

function readData(path) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const finish = callback => {
      clearTimeout(timeout);
      script.remove();
      callback();
    };
    const timeout = setTimeout(() => finish(() => reject(new Error(`${path} の読み込みがタイムアウトしました。`))), 15000);
    script.onload = () => finish(() => {
      if (script.pokedexData === undefined) reject(new Error(`${path} のデータが壊れているか、実行できません。`));
      else resolve(script.pokedexData);
    });
    script.onerror = () => finish(() => reject(new Error(`${path} が見つからないか、読み込みがブロックされました。`)));
    script.src = path;
    document.head.append(script);
  });
}

function options(select, values) {
  for (const [value, label] of values) select.add(new Option(label, value));
}

function normalized(text) {
  return text.normalize("NFKC").trim().toLowerCase().replace(/[ァ-ヶ]/g,
    char => String.fromCharCode(char.charCodeAt(0) - 96));
}

function art(entry, form, size = "thumbnails") {
  const result = element("span", "art");
  result.style.setProperty("--tint", tints[(form?.types || entry.types)[0]]);
  const placeholder = element("span", "placeholder");
  placeholder.setAttribute("aria-hidden", "true");
  placeholder.append(element("b", "", "?"), element("span", "", "がぞうじゅんび中"));
  const key = form ? `form-${form.id}` : numberLabel(entry.id);
  const fallback = !form && entry.id <= 251 ? `../assets/images/pokemon/${key}.png` : null;
  const path = images[key] ? `images/${size}/${key}.webp` : fallback;
  if (!path) {
    result.append(placeholder);
    return result;
  }
  const image = element("img");
  image.alt = "";
  image.loading = size === "detail" ? "eager" : "lazy";
  image.decoding = "async";
  image.addEventListener("error", () => {
    if (fallback && image.getAttribute("src") !== fallback) image.src = fallback;
    else image.replaceWith(placeholder);
  });
  image.src = path;
  result.append(image);
  return result;
}

function tagList(types) {
  const tags = element("span", "tags");
  for (const [id, suffix] of types) {
    const tag = element("span", "tag", data.typeNames[id] + suffix);
    tag.style.setProperty("--tint", tints[id]);
    tags.append(tag);
  }
  return tags;
}

function card(entry, compact = false, form = undefined) {
  const button = element("button", "card");
  button.type = "button";
  const name = !form ? entry.name : form.name.includes(entry.name) ? form.name : `${entry.name}（${form.name}）`;
  button.append(art(entry, form), element("span", "number", `No.${numberLabel(entry.id)}`),
    element("span", "name", name));
  if (!compact) button.append(tagList((form?.types || entry.types).map(id => [id, ""])));
  button.onclick = () => showDetail(entry, dialog.open ? opener : button, form);
  return button;
}

function updateGames() {
  const platform = byId("platform").value;
  const sort = byId("sort").value;
  const select = byId("game");
  const previous = select.value;
  const order = Object.keys(catalog.platforms);
  const dateOrder = (a, b) => (a.date || "9999").localeCompare(b.date || "9999");
  const choices = catalog.games.filter(game => !platform || game.platform === platform);
  choices.sort((a, b) => {
    if (sort === "platform") {
      return order.indexOf(a.platform) - order.indexOf(b.platform) || dateOrder(a, b);
    }
    if (sort === "new" && a.date && b.date) return dateOrder(b, a);
    return dateOrder(a, b);
  });
  select.replaceChildren(new Option("すべて", ""));
  options(select, choices.map(game => [game.id,
    `${game.date?.slice(0, 4) || "—"} ${game.name}（${catalog.platforms[game.platform]}）`]));
  if (choices.some(game => game.id === previous)) select.value = previous;
}

function getGameRecords(id) {
  if (!availabilityCache.has(id)) {
    const task = loadGameRecords(id).catch(error => {
      availabilityCache.delete(id);
      throw error;
    });
    availabilityCache.set(id, task);
  }
  return availabilityCache.get(id);
}

async function loadGameRecords(id) {
  const game = games.get(id);
  if (!game) return {};
  const edition = game.sameContentAs || id;
  const imported = catalog.encounterFiles.includes(edition) ? await readData(`data/availability/${edition}.js`) : {};
  const table = {};
  for (const lookup of new Set([edition, id])) {
    const extra = catalog.additionalEncounterFiles?.includes(lookup)
      ? await readData(`data/availability/extra/${lookup}.js`) : {};
    const sources = lookup === edition ? [imported, extra] : [extra];
    if (lookup === id) sources.push(manual[id] || {});
    for (const additions of sources) {
      for (const [number, records] of Object.entries(additions)) {
        const importedRecords = game.dlc ? records.map(record => ({...record, requiresDlc: true})) : records;
        table[number] = [...(table[number] || []), ...importedRecords];
      }
    }
  }
  for (const addOn of catalog.games.filter(option => option.dlc === id)) {
    for (const [number, records] of Object.entries(await getGameRecords(addOn.id))) {
      table[number] = [...(table[number] || []), ...records.map(record => ({...record, expansion: addOn.name}))];
    }
  }
  return table;
}

function matchesStatus(records, status) {
  if (status === "unknown") return records.length === 0;
  if (!status) return records.some(record => record.status !== "absent");
  if (status === "dlc") return records.some(record => record.status === "dlc" || record.requiresDlc);
  return records.some(record => record.status === status);
}

function recordsForForm(entry, form, records) {
  const pokemonId = form?.pokemonId ?? entry.pokemonId;
  return records.filter(record => record.pokemonId === pokemonId);
}

async function search() {
  const token = ++renderToken;
  const query = normalized(byId("query").value);
  const number = query.match(/^(?:no\.?\s*|#\s*)?(\d+)$/)?.[1];
  const selected = Object.fromEntries(filters.map(id => [id, byId(id).value]));
  const {type, generation, category, platform, game, status} = selected;
  byId("status").disabled = !game;
  if (!game) byId("status").value = "";
  byId("game-note").hidden = !game;
  const active = [type, generation, category, platform, game, game && status].filter(Boolean).length;
  byId("active-filters").textContent = active ? `${active}こ` : "";
  const results = document.querySelector(".results");
  results.setAttribute("aria-busy", "true");
  let table;
  try {
    table = game ? await getGameRecords(game) : null;
  } catch (error) {
    if (token === renderToken) {
      showError(`ソフトのデータをよみこめませんでした。 ${error.message}`);
    }
    return;
  }
  if (token !== renderToken) return;
  visible = data.pokemon.flatMap(entry => {
    if (number && entry.id !== Number(number)) return [];
    if (category && !entry.category.split("・").includes(category)) return [];
    const matchingName = !query || number || normalized(entry.name).includes(query);
    const candidates = type || generation || table || !matchingName ? [null, ...entry.forms] : [undefined];
    return candidates.filter(form =>
      (matchingName || (form && normalized(form.name).includes(query))) &&
      (!type || (form?.types || entry.types).includes(Number(type))) &&
      (!generation || (form?.generation ?? entry.generation) === Number(generation)) &&
      (!table || matchesStatus(recordsForForm(entry, form, table[entry.id] || []), status)))
      .map(form => ({entry, form}));
  });
  shown = 0;
  byId("cards").replaceChildren();
  byId("count").textContent = `${numberFormat.format(visible.length)}ひき`;
  byId("empty").hidden = visible.length > 0;
  byId("empty").textContent = game ? "かくにんできたデータに、あてはまるポケモンがいません。「かくにん中」も見てみよう！" :
    "みつからなかったよ。なまえや ばんごうを かえてみよう！";
  appendPage();
  results.setAttribute("aria-busy", "false");
}

function showError(message) {
  byId("count").textContent = "よみこみエラー";
  byId("cards").replaceChildren();
  byId("more").hidden = true;
  byId("empty").hidden = false;
  byId("empty").textContent = message;
  document.querySelector(".results").setAttribute("aria-busy", "false");
}

function appendPage(moveFocus = false) {
  const next = visible.slice(shown, shown + pageSize).map(({entry, form}) => card(entry, false, form));
  byId("cards").append(...next);
  shown += next.length;
  byId("more").hidden = shown >= visible.length;
  if (moveFocus) next[0]?.focus();
}

function section(title) {
  const result = element("section", "detail-section");
  result.append(element("h3", "", title));
  return result;
}

function matchups(types) {
  const result = section("タイプの あいしょう");
  const grid = element("div", "matchups");
  const groups = [[], [], []];
  for (const [attack, row] of Object.entries(data.chart)) {
    const damage = types.reduce((value, type) => value * row[type] / 100, 1);
    if (damage === 1) continue;
    const group = damage === 0 ? groups[2] : damage > 1 ? groups[0] : groups[1];
    group.push([attack, damage === 0 ? "" : ` ×${{0.25: "¼", 0.5: "½"}[damage] || damage}`]);
  }
  for (const [index, title] of ["よわい", "つよい", "きかない"].entries()) {
    const box = element("div", "matchup");
    box.append(element("strong", "", title), groups[index].length ? tagList(groups[index]) : element("p", "", "なし"));
    grid.append(box);
  }
  result.append(grid, element("p", "hint", "わざをうけるときの、タイプだけの あいしょうです。"));
  return result;
}

function evolutionRow(label, entry, rules) {
  const row = element("div", "evo-row");
  const info = element("div");
  info.append(element("h4", "", label));
  if (!rules.length) {
    info.append(element("p", "hint", "しんかの条件は かくにん中"));
  } else {
    const list = element("ul", "rules");
    for (const rule of rules.slice(0, 3)) list.append(ruleItem(rule));
    info.append(list);
    if (rules.length > 3) {
      const additional = element("details");
      const rest = element("ul", "rules");
      for (const rule of rules.slice(3)) rest.append(ruleItem(rule));
      additional.append(element("summary", "", "ほかのソフト・すがたの条件"), rest);
      info.append(additional);
    }
  }
  row.append(card(entry, true), info);
  return row;
}

function ruleItem(rule) {
  const labels = catalog.games.filter(game => game.group === rule.group && !game.sameContentAs).map(game => game.name);
  const item = element("li", "", rule.conditions.join("、"));
  if (labels.length) item.append(element("div", "hint", labels.join("・")));
  return item;
}

function evolutions(entry, form) {
  const result = section("しんか");
  const children = data.pokemon.filter(candidate => candidate.parent === entry.id);
  if (form?.kind === "mega") {
    result.append(element("p", "", "メガシンカのすがたです。ふつうのしんかは「いつものすがた」で見てね。"));
    return result;
  }
  if (entry.parent) {
    const rules = (data.evolutions[entry.id] || []).filter(rule => !form || rule.toForm === form.id);
    if (!form || rules.length) result.append(evolutionRow("しんかまえ", species.get(entry.parent), rules));
  }
  for (const child of children) {
    const rules = (data.evolutions[child.id] || []).filter(rule => !form || rule.fromForm === form.id);
    if (!form || rules.length) result.append(evolutionRow("しんかさき", child, rules));
  }
  if (result.children.length === 1) {
    result.append(element("p", "", form ? "このすがたのしんかは かくにん中" : "しんかまえ・しんかさきは ありません。"));
  }
  return result;
}

function forms(entry, current) {
  const result = section("すがた");
  const mega = entry.forms.filter(form => form.kind === "mega");
  const regional = entry.forms.filter(form => form.kind === "regional");
  result.append(element("p", "", `メガシンカ ${mega.length ? `${mega.length}しゅるい` : "なし"} ／ ちいきのすがた ${regional.length ? `${regional.length}しゅるい` : "なし"}`));
  if (!entry.forms.length) return result;
  const actions = element("div", "form-actions");
  for (const form of [null, ...mega, ...regional]) {
    const button = element("button", "secondary", form?.name || "いつものすがた");
    button.type = "button";
    button.dataset.form = form?.id || "";
    button.setAttribute("aria-pressed", String(form === (current ?? null)));
    button.onclick = () => {
      const scroll = dialog.scrollTop;
      renderDetail(entry, form, byId("detail-game")?.value);
      byId("detail-body").querySelector(`[data-form="${button.dataset.form}"]`).focus({preventScroll: true});
      dialog.scrollTop = scroll;
    };
    actions.append(button);
  }
  result.append(actions);
  return result;
}

function appearances(entry, form, picked) {
  const result = section("ゲームでの であいかた");
  const select = element("select");
  select.id = "detail-game";
  const label = element("label", "", "ソフトをえらぶ");
  label.htmlFor = select.id;
  select.add(new Option("えらんでね", ""));
  options(select, [...catalog.games].sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"))
    .map(game => [game.id, `${game.name}（${catalog.platforms[game.platform]}）`]));
  select.value = picked || "";
  const output = element("div");
  output.setAttribute("aria-live", "polite");
  const update = async () => {
    const id = select.value;
    detailGame = id;
    output.textContent = id ? "よみこみ中…" : "ソフトごとに かくにんできた情報を見られます。";
    if (!id) return;
    try {
      const records = (await getGameRecords(id))[entry.id] || [];
      if (select.value !== id || !output.isConnected) return;
      const filtered = form === undefined ? records : recordsForForm(entry, form, records);
      output.replaceChildren();
      if (!filtered.length) output.append(element("p", "hint", "かくにん中"));
      for (const record of filtered) {
        const item = element("div", "availability-entry");
        item.append(element("strong", "", statusLabels[record.status]));
        const formLabel = record.formLabel || entry.forms.find(option => option.pokemonId === record.pokemonId)?.name;
        for (const note of [record.expansion || (record.requiresDlc ? "ついかコンテンツ（DLC）" : ""),
          formLabel, methodLabels[record.method], record.note].filter(Boolean)) {
          item.append(element("div", "", note));
        }
        if (record.source) {
          const link = element("a", "", "しゅってん");
          link.href = record.source;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          item.append(link);
        }
        output.append(item);
      }
    } catch (error) {
      if (select.value === id) output.textContent = `ソフトのデータをよみこめませんでした。 ${error.message}`;
    }
  };
  select.onchange = update;
  result.append(label, select, output);
  queueMicrotask(update);
  return result;
}

function renderDetail(entry, form, game) {
  const types = form?.types || entry.types;
  const profile = element("div", "profile");
  const copy = element("div");
  const title = element("h2", "", entry.name);
  title.id = "detail-title";
  copy.append(element("div", "number", `No.${numberLabel(entry.id)}`), title);
  if (form) copy.append(element("p", "", form.name));
  copy.append(tagList(types.map(id => [id, ""])),
    element("p", "", `第${form?.generation ?? entry.generation}せだい${!form && entry.region ? `・${entry.region}` : ""}`),
    element("p", "", entry.category));
  if (entry.id === 808 || entry.id === 809) copy.append(element("p", "hint", "Pokémon GOで登場"));
  profile.append(art(entry, form, "detail"), copy);
  byId("detail-body").replaceChildren(profile, matchups(types), evolutions(entry, form), forms(entry, form),
    appearances(entry, form, game));
}

function showDetail(entry, button, form) {
  opener = button;
  renderDetail(entry, form, dialog.open ? detailGame : byId("game").value);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  byId("close").focus({preventScroll: true});
}

async function start() {
  [data, catalog, manual, images] = await Promise.all([
    readData("data/pokemon.js"), readData("data/games.js"), readData("data/availability/verified.js"),
    readData("images/manifest.js").catch(() => ({})),
  ]);
  species = new Map(data.pokemon.map(entry => [entry.id, entry]));
  games = new Map(catalog.games.map(game => [game.id, game]));
  for (const id of [1, 4, 25]) {
    const image = art(species.get(id), null, "detail").querySelector("img");
    if (image) byId("hero-art").append(image);
  }
  options(byId("type"), Object.entries(data.typeNames));
  options(byId("generation"), Array.from({length: 9}, (_, index) => [index + 1, `第${index + 1}せだい`]));
  const categories = new Set(data.pokemon.flatMap(entry => entry.category.split("・")));
  options(byId("category"), [...categories].map(category => [category, category]));
  options(byId("platform"), Object.entries(catalog.platforms));
  options(byId("status"), Object.entries(statusLabels));
  updateGames();
  for (const id of filters) {
    const input = byId(id);
    input.addEventListener(id === "query" ? "input" : "change", event => {
      if (event.isComposing) return;
      if (id === "platform" || id === "sort") updateGames();
      if (id === "game" && !input.value) byId("status").value = "";
      search();
    });
  }
  byId("query").addEventListener("compositionend", search);
  byId("reset").onclick = () => {
    for (const id of filters) byId(id).value = id === "sort" ? "old" : "";
    updateGames();
    search();
    byId("query").focus();
  };
  byId("more").onclick = () => appendPage(true);
  byId("close").onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    opener?.focus({preventScroll: true});
  });
  await search();
}

if (new URLSearchParams(location.search).get("from") === "quiz") {
  document.querySelectorAll(".quiz-return").forEach(link => { link.hidden = false; });
}
start().catch(error => showError(`ずかんをよみこめませんでした。 ${error.message}`));
