(() => {
  const byId = id => document.getElementById(id);
  const query = byId('project-query');
  const list = byId('project-list');
  const detail = byId('project-detail');
  const body = byId('project-body');
  const localFiles = location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname);
  let opener;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function localAsset(filename) {
    return 'local-assets/' + encodeURIComponent(filename);
  }

  function photo(project) {
    if (!project.photo || !localFiles) return element('p', '完成写真なし', 'photo-note');
    const image = element('img', '', 'project-photo');
    image.alt = project.name + 'の完成写真';
    image.loading = 'lazy';
    image.addEventListener('error', () => image.replaceWith(element('p', '完成写真を開けません', 'photo-note')));
    image.src = localAsset(project.photo);
    return image;
  }

  function field(label, value) {
    const group = element('section');
    group.append(element('h3', label), element('p', value));
    return group;
  }

  function stl(filename) {
    if (!localFiles) return element('span', filename);
    const link = element('a', filename);
    link.href = localAsset(filename);
    link.download = filename;
    return link;
  }

  function reprintFile(project) {
    return project.status === '印刷成功' && project.confirmedAdoptedStl ? project.confirmedAdoptedStl : null;
  }

  function adoptionStatus(project) {
    return reprintFile(project) ? '使用STLを確認済み' : '使用STLは未確認';
  }

  function openProject(project, button) {
    opener = button;
    byId('project-title').textContent = project.name;
    const files = element('section');
    const candidates = element('ul', '', 'stl-list');
    files.append(element('h3', '採用STLの確認状況'), element('p', adoptionStatus(project)));
    const adopted = reprintFile(project);
    if (adopted) files.append(element('h4', '再印刷用STL'), stl(adopted));
    for (const filename of project.candidates) {
      const item = element('li');
      item.append(stl(filename));
      candidates.append(item);
    }
    files.append(element('h4', '手元にある候補STL'), candidates);
    body.replaceChildren(
      element('p', project.status + '・' + adoptionStatus(project), 'project-status'),
      element('p', project.size),
      photo(project), files,
      ...(project.specs ? [field('設計仕様', project.specs)] : []),
      field('素材・印刷設定', project.settings || '素材、ノズル、積層ピッチ、サポートなどの記録は未確認。'),
      field('実際の印刷結果', project.outcome || '実際に刷った結果は未確認。'),
      field('スライスの見積もり', project.estimate || '見積もりの記録は未確認。'),
      field('試作・修正履歴', project.history),
    );
    detail.showModal();
  }

  function normalized(value) {
    return value.normalize('NFKC').toLowerCase();
  }

  function render() {
    const keywords = normalized(query.value).trim().split(/s+/);
    const projects = PRINT_PROJECTS.filter(project => {
      const searchable = normalized([project.name, project.size, project.status, project.confirmedAdoptedStl, ...project.candidates].join(' '));
      return keywords.every(keyword => searchable.includes(keyword));
    });
    byId('project-count').textContent = projects.length ? projects.length + '件' : '一致する作品がありません。';
    list.replaceChildren(...projects.map(project => {
      const item = element('li');
      const button = element('button', '', 'project-card');
      button.type = 'button';
      button.setAttribute('aria-haspopup', 'dialog');
      button.append(element('strong', project.name), element('span', project.status + '・' + adoptionStatus(project), 'project-status'),
        element('span', project.size), photo(project));
      button.addEventListener('click', () => openProject(project, button));
      item.append(button);
      return item;
    }));
  }

  query.addEventListener('input', render);
  detail.addEventListener('close', () => opener?.focus());
  render();
})();
