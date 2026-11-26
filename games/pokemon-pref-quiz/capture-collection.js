/* The collection reads quiz progress and fixed encounters without modifying either. */
const PREF_COLLECTION = (() => {
  const byId = id => document.getElementById(id);
  const pageSize = 30;
  const prefectures = PREF_QUIZ_STAGES.flatMap(stage => stage.map.prefectures.map(pref =>
    ({code: pref.code, name: pref.name_hiragana, region: stage.key})))
    .sort((a, b) => a.code.localeCompare(b.code));
  const normalIds = new Set(Object.values(PREF_QUIZ_ENCOUNTERS).flat());

  function summarize(progress) {
    const prefs = new Map();
    const regions = new Map(PREF_QUIZ_STAGES.map(stage => [stage.key, {ids: [], caught: new Set()}]));
    const nationwide = new Set();
    for (const {code, region} of prefectures) {
      const ids = PREF_QUIZ_ENCOUNTERS[code];
      const history = new Set(progress[region]?.captures?.[code] ?? []);
      const caught = new Set(ids.filter(id => history.has(id)));
      prefs.set(code, {ids, caught});
      const aggregate = regions.get(region);
      aggregate.ids.push(...ids);
      for (const id of history) if (normalIds.has(id)) nationwide.add(id);
      for (const id of caught) aggregate.caught.add(id);
    }
    return {prefs, regions, nationwide};
  }

  function element(tag, className, content) {
    const result = document.createElement(tag);
    if (className) result.className = className;
    if (content !== undefined) result.textContent = content;
    return result;
  }

  function progressRow(label, count, total) {
    const wrapper = element('div', 'collection-progress-row');
    const meter = element('progress', 'collection-meter');
    meter.max = total;
    meter.value = count;
    meter.setAttribute('aria-label', label);
    wrapper.append(element('span', '', `${label}　${count.toLocaleString('ja-JP')} / ${total.toLocaleString('ja-JP')}しゅ`), meter);
    return wrapper;
  }

  function completion() {
    return element('span', 'collection-complete', '🏅 コンプリート！');
  }

  function showStartProgress(counts) {
    const total = POKEMON_BY_ID.size;
    byId('start-collection-progress').replaceChildren(
      progressRow('ぜんこく', counts.nationwide.size, total),
      element('p', 'collection-note', `ふつうの ほかく ${counts.nationwide.size} / ${normalIds.size}しゅ ・ とくべつイベント ${total - normalIds.size}しゅは まだ あそべないよ`));
  }

  function fillRegionChip(chip, stage, counts) {
    const {ids, caught} = counts.regions.get(stage.key);
    const meter = element('progress', 'collection-meter');
    meter.max = ids.length;
    meter.value = caught.size;
    meter.setAttribute('aria-hidden', 'true');
    chip.append(element('span', '', stage.label),
      element('span', 'region-count', `${caught.size} / ${ids.length}しゅ`), meter);
    if (caught.size === ids.length) chip.append(completion());
  }

  function bind({getProgress, getRegion, goBack, play, pokemon, imageBase, stopEffects}) {
    const screen = byId('collection-screen');
    const scope = byId('collection-scope');
    const region = byId('collection-region');
    const pref = byId('collection-pref');
    const status = byId('collection-status');
    const cards = byId('collection-cards');
    const more = byId('collection-more');
    const playButton = byId('collection-play');
    const allIds = [...pokemon.keys()].sort((a, b) => a - b);
    let visible = [];
    let shown = 0;
    let recorded;
    let playRegion;

    for (const stage of PREF_QUIZ_STAGES) region.add(new Option(stage.label, stage.key));
    for (const p of prefectures) pref.add(new Option(p.name, p.code));

    function appendPage(focus = false) {
      const first = shown;
      for (const id of visible.slice(shown, shown + pageSize)) {
        const caught = recorded.has(id);
        const event = !normalIds.has(id);
        const entry = pokemon.get(id);
        const card = element('li', 'collection-card');
        if (caught) {
          const image = element('img');
          image.alt = '';
          image.loading = 'lazy';
          image.decoding = 'async';
          image.src = imageBase + entry.image;
          image.onerror = () => image.replaceWith(element('span', 'collection-placeholder', '?'));
          card.append(image);
        } else {
          const placeholder = element('span', 'collection-placeholder', event ? '🔒' : '?');
          placeholder.setAttribute('aria-hidden', 'true');
          card.append(placeholder);
        }
        card.append(element('small', '', `No.${String(id).padStart(3, '0')}`),
          element('strong', '', caught ? entry.name : '？？？'));
        if (event) card.append(element('small', '', 'イベント みかいほう'));
        cards.append(card);
        shown++;
      }
      more.hidden = shown >= visible.length;
      if (focus && cards.children[first]) {
        cards.children[first].tabIndex = -1;
        cards.children[first].focus();
      }
    }

    function render() {
      const counts = summarize(getProgress());
      const progress = byId('collection-progress');
      const isRegion = scope.value === 'region';
      const isPref = scope.value === 'prefecture';
      byId('collection-region-label').hidden = !isRegion;
      byId('collection-pref-label').hidden = !isPref;
      const selectedPref = prefectures.find(p => p.code === pref.value);
      playRegion = isPref ? selectedPref.region : isRegion ? region.value : null;
      playButton.hidden = !playRegion;

      let ids;
      if (playRegion) {
        const selected = isPref ? counts.prefs.get(pref.value) : counts.regions.get(playRegion);
        ids = [...selected.ids].sort((a, b) => a - b);
        recorded = selected.caught;
        const label = isPref ? selectedPref.name : region.selectedOptions[0].text;
        progress.replaceChildren(progressRow(label, recorded.size, ids.length));
        if (recorded.size === ids.length) progress.append(completion());
      } else {
        ids = allIds;
        recorded = counts.nationwide;
        progress.replaceChildren(progressRow('ぜんこく', recorded.size, ids.length),
          progressRow('ふつうの ほかく', recorded.size, normalIds.size),
          progressRow('とくべつイベント（みかいほう）', 0, ids.length - normalIds.size));
      }
      visible = ids.filter(id => status.value === 'all' || recorded.has(id) === (status.value === 'caught'));
      byId('collection-empty').hidden = visible.length > 0;
      cards.replaceChildren();
      shown = 0;
      appendPage();
    }

    function open(fromResult) {
      stopEffects();
      for (const id of ['start-screen', 'quiz-screen', 'clear-screen']) byId(id).style.display = 'none';
      byId('play-region-return').hidden = true;
      scope.value = fromResult ? 'region' : 'all';
      region.value = getRegion();
      pref.value = prefectures.find(p => p.region === region.value).code;
      status.value = 'all';
      screen.hidden = false;
      render();
      byId('collection-title').focus();
    }

    byId('open-collection').onclick = () => open(false);
    byId('result-collection').onclick = () => open(true);
    byId('collection-back').onclick = () => {
      goBack();
      byId('open-collection').focus();
    };
    for (const field of [scope, region, pref, status]) field.onchange = render;
    more.onclick = () => appendPage(true);
    playButton.onclick = () => { if (playRegion) play(playRegion); };
  }

  return {summarize, showStartProgress, fillRegionChip, bind};
})();
