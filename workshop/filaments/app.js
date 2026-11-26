(() => {
  const key = 'sgame.workshop.filament-purchases.v1';
  const byId = id => document.getElementById(id);
  const filters = ['material', 'color', 'maker'].map(byId);
  const dialog = byId('purchase-dialog');
  const form = byId('purchase-form');
  const fields = byId('purchase-fields');
  const notes = form.elements.namedItem('note');
  const normalize = value => (value ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
  const identity = record => JSON.stringify(['date', 'maker', 'name', 'material', 'color'].map(field => normalize(record[field])));
  const number = new Intl.NumberFormat('ja-JP');
  let saved = { added: [], notes: {} };
  let editing = null;

  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(data?.added) && data.notes && typeof data.notes === 'object') saved = data;
  } catch {
    byId('storage-message').textContent = 'ブラウザの保存データを読み込めませんでした。';
  }

  function purchaseGroup(record) {
    const material = normalize(record.material);
    const name = normalize(record.name);
    if ([material, name].some(value => value.startsWith('pla pure') || value.startsWith('pla ピュア'))) return 1;
    if (material.startsWith('pla') || name.startsWith('pla')) return 0;
    if (material.startsWith('petg') || name.startsWith('petg')) return 2;
    return 3;
  }

  function recordList() {
    return [...new Map([...saved.added, ...FILAMENT_PURCHASES].map(record => [identity(record), record])).values()]
      .sort((a, b) => purchaseGroup(a) - purchaseGroup(b) || (b.date ?? '').localeCompare(a.date ?? ''));
  }

  function open(record) {
    editing = record;
    form.reset();
    fields.hidden = Boolean(record);
    for (const input of fields.querySelectorAll('input')) input.disabled = Boolean(record);
    byId('dialog-title').textContent = record ? record.name + 'のメモ' : '購入記録を追加';
    byId('form-message').textContent = '';
    if (record) notes.value = saved.notes[identity(record)] ?? '';
    dialog.showModal();
    (record ? notes : form.elements.namedItem('name')).focus();
  }

  function card(record) {
    const item = document.createElement('li');
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const visual = document.createElement('span');
    visual.className = 'product-visual';
    const swatch = document.createElement('span');
    swatch.className = 'color-swatch';
    const color = FILAMENT_SWATCHES[record.code] ?? FILAMENT_SWATCHES[record.color];
    swatch.textContent = color ? '色見本' : '色見本なし';
    if (color) visual.style.setProperty('--swatch', color);
    visual.append(swatch);
    const filename = FILAMENT_PHOTOS[record.code + ':' + record.spool];
    if (filename) {
      const photo = document.createElement('img');
      photo.alt = '';
      photo.loading = 'lazy';
      photo.decoding = 'async';
      photo.addEventListener('load', () => { swatch.hidden = true; });
      photo.addEventListener('error', () => { photo.remove(); });
      photo.src = 'photos/' + filename;
      visual.append(photo);
    }
    const labels = document.createElement('span');
    labels.className = 'product-labels';
    const name = document.createElement('strong');
    name.textContent = record.name;
    const shade = document.createElement('span');
    shade.textContent = record.color || '色不明';
    const spool = document.createElement('small');
    spool.textContent = record.spool == null ? '不明' : record.spool ? 'スプール付き' : 'スプールなし';
    labels.append(name, shade, spool);
    summary.append(visual, labels);
    const data = document.createElement('dl');
    for (const [label, value] of [
      ['メーカー', record.maker], ['素材', record.material], ['色', record.color], ['色番号', record.code],
      ['購入日', record.date], ['1本あたりの重量', record.weight && number.format(record.weight) + ' kg'],
      ['本数', record.count && number.format(record.count) + '本'],
      ['購入金額', record.price != null ? number.format(record.price) + '円' : undefined],
      ['メモ', saved.notes[identity(record)]],
    ]) {
      if (value == null || value === '') continue;
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = label;
      description.textContent = value;
      data.append(term, description);
    }
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.textContent = 'メモを編集';
    edit.addEventListener('click', () => open(record));
    details.append(summary, data, edit);
    details.addEventListener('toggle', () => {
      if (details.open) openRecords.add(identity(record));
      else openRecords.delete(identity(record));
    });
    details.open = openRecords.has(identity(record));
    item.append(details);
    return item;
  }

  function render() {
    const records = recordList();
    for (const filter of filters) {
      const selected = filter.value;
      const choices = [...new Set(records.map(record => record[filter.id]).filter(Boolean))];
      choices.sort((a, b) => a.localeCompare(b, 'ja'));
      filter.replaceChildren(new Option('すべて', ''), ...choices.map(value => new Option(value, value)));
      filter.value = choices.includes(selected) ? selected : '';
    }
    const visible = records.filter(record => filters.every(filter => !filter.value || record[filter.id] === filter.value));
    byId('count').textContent = `${visible.length}件（全${records.length}件）`;
    byId('records').replaceChildren(...visible.map(card));
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(form);
    const value = field => data.get(field)?.trim();
    const record = editing ?? {
      ...Object.fromEntries(['name', 'maker', 'material', 'color', 'date'].map(field => [field, value(field)])),
      ...Object.fromEntries(['weight', 'count', 'price'].filter(field => value(field)).map(field => [field, Number(value(field))])),
    };
    if (!record.name) {
      byId('form-message').textContent = '商品名を入力してください。';
      return;
    }
    const id = identity(record);
    if (!editing && recordList().some(other => identity(other) === id)) {
      byId('form-message').textContent = 'この購入記録は登録済みです。';
      return;
    }
    const next = {
      added: editing ? saved.added : [...saved.added, record],
      notes: {...saved.notes, [id]: value('note')},
    };
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      byId('form-message').textContent = 'ブラウザに保存できませんでした。';
      return;
    }
    saved = next;
    dialog.close();
    render();
    if (editing) byId('count').setAttribute('tabindex', '-1');
    (editing ? byId('count') : byId('add')).focus();
  });

  const openRecords = new Set();
  filters.forEach(filter => filter.addEventListener('change', render));
  byId('add').addEventListener('click', () => open(null));
  byId('cancel').addEventListener('click', () => dialog.close());
  render();
})();
