(() => {
  const storageKey = 'sgame.workshop.pin';
  const byId = id => document.getElementById(id);
  const entrance = byId('workshop-open');
  const dialog = byId('workshop-pin');
  const form = byId('workshop-pin-form');
  const current = byId('workshop-current');
  const next = byId('workshop-new');
  const message = byId('workshop-message');
  const change = byId('workshop-change');
  const submit = byId('workshop-submit');
  const title = byId('workshop-pin-title');
  const currentLabel = byId('workshop-current-label');
  const nextLabel = byId('workshop-new-label');
  let mode;

  function setMode(nextMode) {
    mode = nextMode;
    const setup = mode === 'setup';
    const needsSecondPin = mode !== 'unlock';
    title.textContent = setup ? 'WorkshopのPINを設定' : 'Workshop';
    currentLabel.textContent = setup ? '設定する4桁のPIN' : mode === 'change' ? '現在の4桁のPIN' : '4桁のPIN';
    nextLabel.textContent = setup ? '確認用のPIN（もう一度入力）' : '新しい4桁のPIN';
    byId('workshop-change-fields').hidden = !needsSecondPin;
    next.disabled = !needsSecondPin;
    next.required = needsSecondPin;
    next.value = '';
    change.hidden = setup;
    change.setAttribute('aria-expanded', String(mode === 'change'));
    change.textContent = mode === 'change' ? 'PIN入力にもどる' : 'PINを変更';
    submit.textContent = setup ? '登録して開く' : mode === 'change' ? '保存する' : '開く';
    message.textContent = '';
  }

  function openWorkshop() {
    dialog.close();
    location.assign('workshop/index.html');
  }

  entrance.addEventListener('click', () => {
    form.reset();
    try {
      setMode(localStorage.getItem(storageKey) === null ? 'setup' : 'unlock');
    } catch {
      setMode('setup');
      message.textContent = 'このブラウザではPINを保存できません。';
    }
    dialog.showModal();
  });
  byId('workshop-cancel').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    form.reset();
    entrance.focus();
  });
  change.addEventListener('click', () => {
    setMode(mode === 'unlock' ? 'change' : 'unlock');
    current.focus();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    try {
      const savedPin = localStorage.getItem(storageKey);
      if (mode === 'setup') {
        if (savedPin !== null) {
          form.reset();
          setMode('unlock');
          message.textContent = '登録済みのPINを入力してください。';
          current.focus();
          return;
        }
        if (current.value !== next.value) {
          message.textContent = '確認用のPINが一致しません。';
          next.select();
          return;
        }
        localStorage.setItem(storageKey, current.value);
        openWorkshop();
        return;
      }
      if (current.value !== savedPin) {
        message.textContent = 'PINが違います。もう一度入力してください。';
        current.select();
        return;
      }
      if (mode === 'unlock') {
        openWorkshop();
        return;
      }
      localStorage.setItem(storageKey, next.value);
      form.reset();
      setMode('unlock');
      message.textContent = 'PINを変更しました。';
      current.focus();
    } catch {
      message.textContent = 'このブラウザではPINを保存できませんでした。';
    }
  });
})();
