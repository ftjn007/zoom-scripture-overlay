// Host panel (Zoom sidebar): pick verses, style them, and put them on your camera.
(async function () {
  const $ = (s) => document.querySelector(s);
  const t = SO.t;

  // ---- Saved settings (kept on this computer, so they are there next meeting) --------
  const DEFAULT_STYLE = { font: 'sans', color: '#ffffff', box: 'dark', size: 'm', position: 'bottom', showRef: true };
  const DEFAULT_EXTRAS = { icon: null, iconCorner: 'tr', imageCorner: 'tl' };
  const state = {
    visible: true,
    item: null,
    style: { ...DEFAULT_STYLE, ...(SO.store('style') || {}) },
    extras: { ...DEFAULT_EXTRAS, ...(SO.store('extras') || {}), image: SO.store('image') || null },
  };
  let list = SO.store('list') || [];
  let current = -1;
  let bibles = [];
  let config = { links: {}, mock: false, fums: false };
  let cfg = null;          // Zoom SDK config (null outside Zoom)
  let cameraOn = false;
  let wantCamera = false;

  // ---- Server calls ------------------------------------------------------------------
  async function api(path) {
    const r = await fetch(path, { headers: { Authorization: 'Bearer ' + SO.token } });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(body.error || 'bible_service'); e.code = body.error || 'bible_service'; throw e; }
    return body;
  }
  const passageCache = new Map();
  function getPassage(bibleId, passageId) {
    const key = bibleId + '|' + passageId;
    if (!passageCache.has(key)) {
      passageCache.set(key, api(`/api/passage?bibleId=${encodeURIComponent(bibleId)}&passageId=${encodeURIComponent(passageId)}`)
        .catch((e) => { passageCache.delete(key); throw e; }));
    }
    return passageCache.get(key);
  }

  // API.Bible requires its usage tracker (FUMS) wherever Scripture is displayed.
  function loadFums() {
    window.fumsData = window.fumsData || [];
    window.fums = window.fums || function () { window.fumsData.push(arguments); };
    const s = document.createElement('script');
    s.src = 'https://pkg.api.bible/fumsV3.min.js';
    s.async = true;
    document.body.appendChild(s);
  }
  function trackView(tokens) {
    tokens = tokens.filter(Boolean);
    if (config.fums && tokens.length && window.fums) window.fums('trackView', tokens);
  }

  // ---- Bible versions ----------------------------------------------------------------
  const bibleById = (id) => bibles.find((b) => b.id === id);
  const scriptOf = (b) => (b && /simpl|hans/i.test((b.script || '') + ' ' + (b.name || '') + ' ' + (b.nameEn || '')) ? 'Hans' : 'Hant');
  function fillBibleSelects() {
    const groups = { en: 'English', es: 'Español', zh: '中文' };
    const opts = (withNone) => (withNone ? `<option value="">${SO.esc(t('none'))}</option>` : '') +
      Object.entries(groups).map(([code, name]) => {
        const items = bibles.filter((b) => b.lang === code);
        return items.length ? `<optgroup label="${name}">${items.map((b) => `<option value="${SO.esc(b.id)}">${SO.esc(b.name)}${b.abbr && !b.name.includes(b.abbr) ? ' (' + SO.esc(b.abbr) + ')' : ''}</option>`).join('')}</optgroup>` : '';
      }).join('');
    const b1 = $('#bible').value || SO.store('bible');
    const b2 = $('#bible2').value || SO.store('bible2') || '';
    $('#bible').innerHTML = opts(false);
    $('#bible2').innerHTML = opts(true);
    $('#bible').value = bibleById(b1) ? b1 : defaultBible();
    $('#bible2').value = bibleById(b2) ? b2 : '';
    renderCopyrights();
  }
  function defaultBible() {
    const l = SO.lang.startsWith('zh') ? 'zh' : SO.lang;
    const want = SO.lang === 'zh-Hans' ? 'Hans' : 'Hant';
    const same = bibles.filter((b) => b.lang === l);
    const pick = same.find((b) => l !== 'zh' || scriptOf(b) === want) || same[0] || bibles[0];
    return pick ? pick.id : '';
  }
  $('#bible').addEventListener('change', () => { SO.store('bible', $('#bible').value); refreshCurrent(); renderCopyrights(); });
  $('#bible2').addEventListener('change', () => { SO.store('bible2', $('#bible2').value); refreshCurrent(); renderCopyrights(); });

  // ---- Building what goes on screen ---------------------------------------------------
  const MAX_VERSES = 6;
  function labelFor(ref, b) {
    const lbl = Books.label(ref, b.lang, scriptOf(b));
    return b.lang === 'zh' ? `${lbl}（${b.abbr}）` : `${lbl} (${b.abbr})`;
  }
  async function buildVerseItem(ref) {
    const ids = [$('#bible').value, $('#bible2').value].filter(Boolean);
    const results = await Promise.all(ids.map((id) => getPassage(id, ref.passageId)));
    let trimmed = false;
    const parts = results.map((p, i) => {
      const b = bibleById(ids[i]);
      if (p.verses.length > MAX_VERSES) trimmed = true;
      return { verses: p.verses.slice(0, MAX_VERSES), label: labelFor(ref, b), copyright: p.copyright };
    });
    return { item: { kind: 'verse', parts }, tokens: results.map((p) => p.fumsToken), trimmed };
  }

  function errText(code) {
    return { format: t('errFormat'), book: t('errBook'), verse: t('errVerse'), not_found: t('errNotFound'),
      sample_only: t('errSample'), bible_not_licensed: t('errLicensed') }[code] || t('errService');
  }
  function setMsg(text, isErr) { const m = $('#refMsg'); m.textContent = text || ''; m.className = 'msg' + (isErr ? ' err' : ''); }

  async function showEntry(entry) {
    if (entry.kind === 'text') {
      state.item = { kind: 'text', parts: [], title: entry.title, body: entry.body };
      state.visible = true;
      update();
      return true;
    }
    setMsg(t('loading'));
    try {
      const { item, tokens, trimmed } = await buildVerseItem(entry.ref);
      state.item = item;
      state.visible = true;
      update();
      trackView(tokens);
      setMsg(trimmed ? t('tooLong') : '');
      return true;
    } catch (e) {
      setMsg(errText(e.code), true);
      return false;
    }
  }
  // Re-fetch the verse on screen after a version change.
  function refreshCurrent() {
    if (state.item && state.item.kind === 'verse' && lastShown && lastShown.kind === 'verse') showEntry(lastShown);
  }
  let lastShown = null;
  async function show(entry) { if (await showEntry(entry)) lastShown = entry; }

  // ---- Reference box -----------------------------------------------------------------
  function readRef() {
    const raw = $('#ref').value.trim();
    if (!raw) return null;
    const ref = Books.parse(raw);
    if (ref.error) { setMsg(errText(ref.error), true); return null; }
    return ref;
  }
  $('#showBtn').addEventListener('click', () => { const ref = readRef(); if (ref) show({ kind: 'verse', ref }); });
  $('#addBtn').addEventListener('click', async () => {
    const typed = $('#ref').value;
    const ref = readRef();
    if (!ref) return;
    // Check it exists in the chosen version before adding.
    try { await getPassage($('#bible').value, ref.passageId); }
    catch (e) { return setMsg(errText(e.code), true); }
    list.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), kind: 'verse', ref });
    saveList();
    if ($('#ref').value === typed) $('#ref').value = '';
    setMsg('');
    renderList();
  });
  $('#ref').addEventListener('keydown', (e) => { if (e.key === 'Enter') $(e.shiftKey ? '#addBtn' : '#showBtn').click(); });

  // ---- Sermon list -------------------------------------------------------------------
  function saveList() { SO.store('list', list); }
  function entryLabel(entry) {
    if (entry.kind === 'text') return '✎ ' + (entry.title || entry.body || '').slice(0, 40);
    const b = bibleById($('#bible').value);
    return Books.label(entry.ref, b ? b.lang : (SO.lang.startsWith('zh') ? 'zh' : SO.lang), b ? scriptOf(b) : (SO.lang === 'zh-Hans' ? 'Hans' : 'Hant'));
  }
  function renderList() {
    const ul = $('#list');
    ul.dataset.empty = t('listEmpty');
    ul.innerHTML = list.map((e, i) => `<li data-i="${i}" class="${i === current ? 'current' : ''}"><span class="n">${i + 1}</span><span class="l">${SO.esc(entryLabel(e))}</span><button class="x" data-del="${i}" title="Remove">✕</button></li>`).join('');
    $('#prevBtn').disabled = current <= 0;
    $('#nextBtn').disabled = !list.length || current >= list.length - 1;
  }
  $('#list').addEventListener('click', (e) => {
    const del = e.target.closest('[data-del]');
    if (del) {
      const i = Number(del.dataset.del);
      list.splice(i, 1);
      if (current >= i) current--;
      saveList(); renderList();
      return;
    }
    const li = e.target.closest('li');
    if (li) go(Number(li.dataset.i));
  });
  async function go(i) {
    if (i < 0 || i >= list.length) return;
    current = i;
    renderList();
    await show(list[i]);
  }
  $('#nextBtn').addEventListener('click', () => go(current + 1));
  $('#prevBtn').addEventListener('click', () => go(current - 1));
  let clearArmed = false;
  $('#clearBtn').addEventListener('click', () => {
    if (!list.length) return;
    if (!clearArmed) { clearArmed = true; $('#clearBtn').textContent = '✓ ?'; setTimeout(() => { clearArmed = false; $('#clearBtn').textContent = t('clear'); }, 2500); return; }
    list = []; current = -1; saveList(); renderList();
    clearArmed = false; $('#clearBtn').textContent = t('clear');
  });

  // Keys: → next, ← previous, H hide/show (not while typing).
  document.addEventListener('keydown', (e) => {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(current + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(current - 1); }
    if (e.key === 'h' || e.key === 'H') toggleVisible();
  });

  // ---- Show / hide ---------------------------------------------------------------------
  function toggleVisible() { state.visible = !state.visible; update(); }
  $('#hideBtn').addEventListener('click', toggleVisible);

  // ---- Style tab -----------------------------------------------------------------------
  function chips(el, options, key, target) {
    el.innerHTML = options.map(([v, k]) => `<button data-v="${v}" class="${target[key] === v ? 'on' : ''}">${SO.esc(t(k))}</button>`).join('');
    el.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      target[key] = b.dataset.v;
      el.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      saveSettings(); update();
    };
  }
  const CORNERS = [['tl', '↖'], ['tr', '↗'], ['bl', '↙'], ['br', '↘']];
  function renderStyleControls() {
    chips($('#fontChips'), [['sans', 'fSans'], ['serif', 'fSerif'], ['kai', 'fKai'], ['round', 'fRound'], ['bold', 'fBold']], 'font', state.style);
    chips($('#boxChips'), [['dark', 'bDark'], ['light', 'bLight'], ['navy', 'bNavy'], ['wine', 'bWine'], ['none', 'bNone']], 'box', state.style);
    chips($('#sizeChips'), [['s', 'sS'], ['m', 'sM'], ['l', 'sL']], 'size', state.style);
    chips($('#posChips'), [['bottom', 'pBottom'], ['top', 'pTop'], ['left', 'pLeft'], ['right', 'pRight'], ['center', 'pCenter']], 'position', state.style);
    chips($('#iconCorner'), CORNERS, 'iconCorner', state.extras);
    chips($('#imageCorner'), CORNERS, 'imageCorner', state.extras);
    // Font chips preview their own typeface.
    $('#fontChips').querySelectorAll('button').forEach((b) => (b.style.fontFamily = SO.FONTS[b.dataset.v]));
    $('#colorSw').innerHTML = SO.COLORS.map((c) => `<button data-c="${c}" style="background:${c}" class="${state.style.color === c ? 'on' : ''}" aria-label="${c}"></button>`).join('');
    $('#iconGrid').innerHTML = `<button data-icon="" class="${!state.extras.icon ? 'on' : ''}">${SO.esc(t('none'))}</button>` +
      Object.entries(SO.ICONS).map(([k, svg]) => `<button data-icon="${k}" class="${state.extras.icon === k ? 'on' : ''}" title="${k}">${svg}</button>`).join('');
    $('#showRef').checked = state.style.showRef !== false;
  }
  $('#colorSw').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    state.style.color = b.dataset.c; saveSettings(); renderStyleControls(); update();
  });
  $('#iconGrid').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    state.extras.icon = b.dataset.icon || null; saveSettings(); renderStyleControls(); update();
  });
  $('#showRef').addEventListener('change', () => { state.style.showRef = $('#showRef').checked; saveSettings(); update(); });
  function saveSettings() {
    SO.store('style', state.style);
    const { image, ...rest } = state.extras;
    SO.store('extras', rest);
  }

  // ---- Image upload (shrunk, kept only on this computer) ----------------------------------
  $('#uploadBtn').addEventListener('click', () => $('#file').click());
  $('#file').addEventListener('change', async () => {
    const f = $('#file').files[0];
    $('#file').value = '';
    $('#imgMsg').textContent = '';
    if (!f || !/^image\/(png|jpeg|webp)$/.test(f.type)) return;
    try {
      const url = await shrink(f, 360);
      state.extras.image = url;
      SO.store('image', url);
      imageDirty = true;
      update();
    } catch { $('#imgMsg').textContent = t('imageTooBig'); }
  });
  $('#removeImg').addEventListener('click', () => { state.extras.image = null; SO.store('image', null); imageDirty = true; update(); });
  function shrink(file, max) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        let url = c.toDataURL('image/png');
        if (url.length > 300000) url = c.toDataURL('image/webp', 0.85);
        if (url.length > 300000) return reject(new Error('too big'));
        resolve(url);
      };
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }

  // ---- Custom text ---------------------------------------------------------------------
  function readText() {
    const title = $('#ctTitle').value.trim();
    const body = $('#ctBody').value.trim();
    return title || body ? { kind: 'text', title, body } : null;
  }
  $('#ctShow').addEventListener('click', () => { const e = readText(); if (e) show(e); });
  $('#ctAdd').addEventListener('click', () => {
    const e = readText(); if (!e) return;
    list.push({ id: Date.now().toString(36), ...e });
    saveList(); renderList();
    $('#ctTitle').value = ''; $('#ctBody').value = '';
  });

  // ---- Tabs, language, links ---------------------------------------------------------------
  document.querySelector('nav.tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    document.querySelectorAll('nav.tabs button').forEach((x) => x.classList.toggle('active', x === b));
    document.querySelectorAll('section.tab').forEach((s) => s.classList.toggle('active', s.id === 'tab-' + b.dataset.tab));
  });
  $('#uiLang').innerHTML = SO.LANGS.map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
  $('#uiLang').value = SO.lang;
  $('#uiLang').addEventListener('change', () => SO.setLang($('#uiLang').value));
  document.addEventListener('so-lang', () => { renderStyleControls(); renderList(); updateCamButton(); if (bibles.length) fillBibleSelects(); });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-link]');
    if (!a) return;
    e.preventDefault();
    const url = config.links[a.dataset.link];
    if (url) SO.openUrl(url);
  });

  function renderCopyrights() {
    const ids = [$('#bible').value, $('#bible2').value].filter(Boolean);
    Promise.all(ids.map((id) => getPassage(id, 'JHN.3.16').then((p) => [id, p.copyright]).catch(() => [id, ''])))
      .then((rows) => {
        $('#copyrights').innerHTML = rows.map(([id, c]) => {
          const b = bibleById(id) || {};
          return `<div class="copyright"><b>${SO.esc(b.name || id)}</b><br>${SO.esc(c || b.copyright || '')}</div>`;
        }).join('');
      });
  }

  // ---- Preview + camera sync ---------------------------------------------------------------
  let imageDirty = true; // send the image with the next message
  function update() {
    const view = { ...state, style: { ...state.style } };
    // Light glass needs dark text.
    if (view.style.box === 'light' && ['#ffffff', '#ffe9a8', '#f5d06f', '#bfe3ff'].includes(view.style.color)) {
      view.style.iconColor = view.style.color;
      view.style.color = '#1d2333';
    }
    SO.render($('#preview'), view);
    $('#hideBtn').textContent = t(state.visible ? 'hide' : 'unhide');
    const outgoing = { ...view, extras: { ...view.extras, image: imageDirty ? view.extras.image : '__same__' } };
    imageDirty = false;
    SO.post({ type: 'so-state', state: outgoing });
  }
  SO.listen((d) => {
    if (d.type === 'so-need-state') { imageDirty = true; update(); }
    if (d.type === 'so-camera-status') showNotice(d.ok ? '' : 'Camera overlay could not draw: ' + (d.error || 'unknown error') + '. Make sure your video is on and you use the latest Zoom desktop app.');
  });

  function showNotice(text) { $('#notice').textContent = text || ''; }

  // ---- Start-up --------------------------------------------------------------------------
  // Opening screen with the DeDao logo for 2 seconds, every time the app opens.
  setTimeout(() => { const sp = $('#splash'); if (sp) { sp.classList.add('gone'); setTimeout(() => sp.remove(), 600); } }, 2000);
  renderStyleControls();
  renderList();
  update();
  try {
    config = await api('/api/config');
    if (config.fums) loadFums();
    bibles = (await api('/api/bibles')).bibles;
    fillBibleSelects();
    renderList();
    if (config.mock) setMsg(t('errSample'));
  } catch (e) {
    setMsg(t('errService'), true);
  }

  // ---- Zoom Camera Mode (same flow as Team Scoreboard) -------------------------------------
  cfg = await SO.zoomConfig();
  function updateCamButton() {
    $('#camBtn').textContent = t(cameraOn ? 'camOff' : 'camOn');
    $('#camBtn').disabled = !cfg;
    const st = $('#camStatus');
    st.textContent = cfg ? t(cameraOn ? 'onCamera' : 'offCamera') : t('onlyInZoom') + (SO.dev ? ' (dev: open /app?view=overlay in another tab)' : '');
    st.className = 'status' + (cameraOn ? ' on' : '');
  }
  updateCamButton();
  if (!cfg) return;

  zoomSdk.onRenderedAppOpened && zoomSdk.onRenderedAppOpened(() => { imageDirty = true; update(); });
  async function videoIsOn() {
    try { const v = await zoomSdk.getVideoState(); return !!(v && (v.video === true || v.video === 'on')); }
    catch { return null; }
  }
  async function startCamera() {
    let on = await videoIsOn();
    if (on === false) {
      try { await zoomSdk.setVideoState({ video: true }); await new Promise((r) => setTimeout(r, 1500)); on = await videoIsOn(); } catch {}
      if (on === false) { showNotice(t('videoOff')); return false; }
    }
    showNotice(t('startingCam'));
    await zoomSdk.runRenderingContext({ view: 'camera' });
    setTimeout(() => { if ($('#notice').textContent === t('startingCam')) showNotice(''); }, 6000);
    return true;
  }
  $('#camBtn').addEventListener('click', async () => {
    try {
      if (!cameraOn) { wantCamera = true; cameraOn = await startCamera(); }
      else { wantCamera = false; await zoomSdk.closeRenderingContext(); cameraOn = false; showNotice(''); }
    } catch (e) {
      const msg = (e && e.message) || String(e);
      showNotice(/video/i.test(msg) ? t('videoOff') : 'Camera overlay error: ' + msg);
      cameraOn = false;
    }
    updateCamButton();
  });
  try {
    zoomSdk.onMyMediaChange && zoomSdk.onMyMediaChange(async (e) => {
      const video = e && e.media && e.media.video;
      const on = video && (video.state === true || video.state === 'on');
      if (!wantCamera) return;
      if (on && !cameraOn) { try { cameraOn = await startCamera(); } catch {} updateCamButton(); }
      if (video && !on && cameraOn) { cameraOn = false; updateCamButton(); }
    });
  } catch {}
})();
