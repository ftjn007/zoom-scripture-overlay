// Shared by the host panel and the camera overlay: interface language, the Zoom SDK,
// messages between the two copies of the app, and the overlay renderer itself
// (the panel's preview uses the same renderer, so what you see is what goes on camera).
(function () {
  // Every Zoom Apps API the app uses. Tick the same list under Features > Zoom App SDK
  // in the Zoom Marketplace build flow, or the calls will be rejected.
  const CAPABILITIES = [
    'getRunningContext', 'getUserContext', 'openUrl', 'showNotification',
    'runRenderingContext', 'closeRenderingContext', 'onRenderedAppOpened',
    'drawParticipant', 'clearParticipant', 'drawWebView', 'clearWebView',
    'postMessage', 'onMessage', 'getVideoState', 'setVideoState', 'onMyMediaChange',
  ];

  const hash = new URLSearchParams(location.hash.slice(1));
  const token = hash.get('t') || '';
  const dev = hash.get('dev') === '1';

  // --- Interface language: English, Español, 繁體中文, 简体中文 ------------------------
  const STR = {
    en: {
      byOrg: 'A free ministry of DeDao Institute · 得道學院', orgName: 'DeDao Institute · 得道學院',
      appName: 'ShowBible', tabVerses: 'Verses', tabStyle: 'Style', tabExtras: 'Extras', tabAbout: 'About',
      version: 'Bible version', second: 'Second version (side by side)', none: 'None',
      refPlaceholder: 'e.g. John 3:16-18', show: 'Show now', add: 'Add to list',
      list: 'Sermon list', listEmpty: 'Add verses before the service, then click Next during the sermon.',
      prev: '◀ Prev', next: 'Next ▶', hide: 'Hide', unhide: 'Show', clear: 'Clear list',
      camOn: 'Put on my camera', camOff: 'Remove from camera', onCamera: 'On your camera', offCamera: 'Not on camera',
      onlyInZoom: 'Camera works inside a Zoom meeting.', preview: 'Preview',
      mirrorNote: 'Text may look reversed to you if Zoom mirrors your video. Everyone else sees it correctly.',
      videoOff: 'Turn on your video first, then click “Put on my camera” again.', startingCam: 'Starting camera overlay…',
      font: 'Font', color: 'Text color', box: 'Text background', size: 'Size', position: 'Position',
      fSans: 'Clean', fSerif: 'Classic', fKai: 'Brush', fRound: 'Rounded', fBold: 'Bold',
      bDark: 'Dark glass', bLight: 'Light glass', bNavy: 'Navy', bWine: 'Burgundy', bNone: 'None (shadow)',
      sS: 'Small', sM: 'Medium', sL: 'Large',
      pBottom: 'Bottom', pTop: 'Top', pLeft: 'Left side', pRight: 'Right side', pCenter: 'Center',
      showRef: 'Show reference line', icons: 'Icon on camera', iconCorner: 'Icon corner',
      image: 'Your image', upload: 'Upload small image', removeImage: 'Remove image', imageHint: 'PNG or JPG. Kept on this computer only.',
      imageTooBig: 'That image is too large even after shrinking. Try a simpler PNG.',
      customText: 'Custom text', customTitle: 'Title (e.g. sermon title)', customBody: 'Text (sermon point, announcement)',
      showText: 'Show text', addText: 'Add text to list', lyricsNote: 'Please don’t paste song lyrics: they need a CCLI license.',
      ministry: 'This app is a free ministry of DeDao Institute.', support: 'Support this ministry →',
      partner: 'Churches: partner with DeDao →', request: 'Request a Bible version →',
      copyright: 'Copyright', about: 'Scripture text is provided through API.Bible. Each version belongs to its publisher; see the notices below.',
      keys: 'Keys: → next · ← previous · H hide/show',
      errFormat: 'Could not read that reference. Try “John 3:16” or “約翰福音 3:16”.', errBook: 'Book not recognized.',
      errVerse: 'Please add a verse number (a whole chapter is too long for the screen).', errNotFound: 'That passage was not found in this version.',
      errSample: 'Sample mode: only John 3:16–17 and Psalm 23:1 are available until the API key is added.',
      errService: 'The Bible service did not answer. Please try again.', errLicensed: 'This version is not available to the app.',
      tooLong: 'Long passage: showing the first 6 verses.', loading: 'Loading…', lang: 'Language',
    },
    es: {
      byOrg: 'Un ministerio gratuito de DeDao Institute · 得道學院', orgName: 'DeDao Institute · 得道學院',
      appName: 'ShowBible', tabVerses: 'Versículos', tabStyle: 'Estilo', tabExtras: 'Extras', tabAbout: 'Acerca de',
      version: 'Versión de la Biblia', second: 'Segunda versión (lado a lado)', none: 'Ninguna',
      refPlaceholder: 'p. ej. Juan 3:16-18', show: 'Mostrar ahora', add: 'Añadir a la lista',
      list: 'Lista del sermón', listEmpty: 'Añada versículos antes del servicio y pulse Siguiente durante el sermón.',
      prev: '◀ Anterior', next: 'Siguiente ▶', hide: 'Ocultar', unhide: 'Mostrar', clear: 'Vaciar lista',
      camOn: 'Poner en mi cámara', camOff: 'Quitar de la cámara', onCamera: 'En su cámara', offCamera: 'No está en la cámara',
      onlyInZoom: 'La cámara funciona dentro de una reunión de Zoom.', preview: 'Vista previa',
      mirrorNote: 'Si Zoom refleja su video, usted puede ver el texto al revés. Los demás lo ven bien.',
      videoOff: 'Primero encienda su video y luego pulse “Poner en mi cámara”.', startingCam: 'Iniciando la superposición…',
      font: 'Letra', color: 'Color del texto', box: 'Fondo del texto', size: 'Tamaño', position: 'Posición',
      fSans: 'Limpia', fSerif: 'Clásica', fKai: 'Pincel', fRound: 'Redonda', fBold: 'Negrita',
      bDark: 'Vidrio oscuro', bLight: 'Vidrio claro', bNavy: 'Azul marino', bWine: 'Vino', bNone: 'Ninguno (sombra)',
      sS: 'Pequeño', sM: 'Mediano', sL: 'Grande',
      pBottom: 'Abajo', pTop: 'Arriba', pLeft: 'Izquierda', pRight: 'Derecha', pCenter: 'Centro',
      showRef: 'Mostrar la referencia', icons: 'Icono en la cámara', iconCorner: 'Esquina del icono',
      image: 'Su imagen', upload: 'Subir imagen pequeña', removeImage: 'Quitar imagen', imageHint: 'PNG o JPG. Se guarda solo en esta computadora.',
      imageTooBig: 'La imagen es demasiado grande. Pruebe con un PNG más sencillo.',
      customText: 'Texto propio', customTitle: 'Título (p. ej. del sermón)', customBody: 'Texto (punto del sermón, anuncio)',
      showText: 'Mostrar texto', addText: 'Añadir texto a la lista', lyricsNote: 'No pegue letras de canciones: requieren licencia CCLI.',
      ministry: 'Esta aplicación es un ministerio gratuito de DeDao Institute.', support: 'Apoye este ministerio →',
      partner: 'Iglesias: colaboren con DeDao →', request: 'Solicitar una versión de la Biblia →',
      copyright: 'Derechos de autor', about: 'El texto bíblico se obtiene a través de API.Bible. Cada versión pertenece a su editorial; vea los avisos abajo.',
      keys: 'Teclas: → siguiente · ← anterior · H ocultar/mostrar',
      errFormat: 'No se pudo leer la cita. Pruebe “Juan 3:16”.', errBook: 'Libro no reconocido.',
      errVerse: 'Añada el número de versículo (un capítulo entero es demasiado largo).', errNotFound: 'Ese pasaje no se encontró en esta versión.',
      errSample: 'Modo de muestra: solo Juan 3:16–17 y Salmos 23:1 hasta que se añada la clave de API.',
      errService: 'El servicio bíblico no respondió. Inténtelo de nuevo.', errLicensed: 'Esta versión no está disponible para la aplicación.',
      tooLong: 'Pasaje largo: se muestran los primeros 6 versículos.', loading: 'Cargando…', lang: 'Idioma',
    },
    'zh-Hant': {
      byOrg: '得道學院 DeDao Institute 免費事工', orgName: '得道學院 · DeDao Institute',
      appName: 'ShowBible', tabVerses: '經文', tabStyle: '樣式', tabExtras: '圖示與文字', tabAbout: '關於',
      version: '聖經譯本', second: '第二譯本（對照顯示）', none: '不使用',
      refPlaceholder: '例如：約翰福音 3:16-18', show: '立即顯示', add: '加入清單',
      list: '講道經文清單', listEmpty: '聚會前先加入經文，講道時按「下一節」即可。',
      prev: '◀ 上一節', next: '下一節 ▶', hide: '隱藏', unhide: '顯示', clear: '清空清單',
      camOn: '顯示在我的視訊上', camOff: '從視訊上移除', onCamera: '已顯示在視訊上', offCamera: '未顯示在視訊上',
      onlyInZoom: '視訊顯示需在 Zoom 會議中使用。', preview: '預覽',
      mirrorNote: '若 Zoom 開啟鏡像，您自己看到的文字可能是反的，其他人看到的是正常的。',
      videoOff: '請先開啟視訊，再按「顯示在我的視訊上」。', startingCam: '正在啟動視訊字幕…',
      font: '字體', color: '文字顏色', box: '文字底色', size: '大小', position: '位置',
      fSans: '黑體', fSerif: '明體', fKai: '楷體', fRound: '圓體', fBold: '粗體',
      bDark: '深色半透明', bLight: '淺色半透明', bNavy: '深藍', bWine: '酒紅', bNone: '無（陰影）',
      sS: '小', sM: '中', sL: '大',
      pBottom: '下方', pTop: '上方', pLeft: '左側', pRight: '右側', pCenter: '中央',
      showRef: '顯示經文出處', icons: '視訊圖示', iconCorner: '圖示位置',
      image: '自訂圖片', upload: '上傳小圖片', removeImage: '移除圖片', imageHint: 'PNG 或 JPG，只存在這台電腦上。',
      imageTooBig: '圖片縮小後仍太大，請改用較簡單的 PNG。',
      customText: '自訂文字', customTitle: '標題（例如講道題目）', customBody: '內容（講道重點、報告事項）',
      showText: '顯示文字', addText: '將文字加入清單', lyricsNote: '請勿貼上詩歌歌詞，歌詞需要 CCLI 授權。',
      ministry: '本應用由得道學院免費提供，服事眾教會。', support: '支持這項事工 →',
      partner: '歡迎教會與得道同工 →', request: '申請新增聖經譯本 →',
      copyright: '版權', about: '經文由 API.Bible 提供，各譯本版權屬於其出版者，請見下方說明。',
      keys: '快速鍵：→ 下一節 · ← 上一節 · H 隱藏/顯示',
      errFormat: '無法辨識經文出處，請輸入如「約翰福音 3:16」。', errBook: '無法辨識書卷名稱。',
      errVerse: '請加上節數（整章經文太長，不適合顯示）。', errNotFound: '此譯本中找不到這段經文。',
      errSample: '範例模式：加入 API 金鑰前，只能使用約翰福音 3:16–17 和詩篇 23:1。',
      errService: '聖經服務沒有回應，請再試一次。', errLicensed: '本應用無法使用此譯本。',
      tooLong: '經文較長，只顯示前 6 節。', loading: '載入中…', lang: '語言',
    },
    'zh-Hans': {
      byOrg: '得道学院 DeDao Institute 免费事工', orgName: '得道学院 · DeDao Institute',
      appName: 'ShowBible', tabVerses: '经文', tabStyle: '样式', tabExtras: '图标与文字', tabAbout: '关于',
      version: '圣经译本', second: '第二译本（对照显示）', none: '不使用',
      refPlaceholder: '例如：约翰福音 3:16-18', show: '立即显示', add: '加入清单',
      list: '讲道经文清单', listEmpty: '聚会前先加入经文，讲道时按“下一节”即可。',
      prev: '◀ 上一节', next: '下一节 ▶', hide: '隐藏', unhide: '显示', clear: '清空清单',
      camOn: '显示在我的视频上', camOff: '从视频上移除', onCamera: '已显示在视频上', offCamera: '未显示在视频上',
      onlyInZoom: '视频显示需在 Zoom 会议中使用。', preview: '预览',
      mirrorNote: '若 Zoom 开启镜像，您自己看到的文字可能是反的，其他人看到的是正常的。',
      videoOff: '请先开启视频，再按“显示在我的视频上”。', startingCam: '正在启动视频字幕…',
      font: '字体', color: '文字颜色', box: '文字底色', size: '大小', position: '位置',
      fSans: '黑体', fSerif: '宋体', fKai: '楷体', fRound: '圆体', fBold: '粗体',
      bDark: '深色半透明', bLight: '浅色半透明', bNavy: '深蓝', bWine: '酒红', bNone: '无（阴影）',
      sS: '小', sM: '中', sL: '大',
      pBottom: '下方', pTop: '上方', pLeft: '左侧', pRight: '右侧', pCenter: '中央',
      showRef: '显示经文出处', icons: '视频图标', iconCorner: '图标位置',
      image: '自定义图片', upload: '上传小图片', removeImage: '移除图片', imageHint: 'PNG 或 JPG，只存在这台电脑上。',
      imageTooBig: '图片缩小后仍太大，请改用较简单的 PNG。',
      customText: '自定义文字', customTitle: '标题（例如讲道题目）', customBody: '内容（讲道重点、报告事项）',
      showText: '显示文字', addText: '将文字加入清单', lyricsNote: '请勿粘贴诗歌歌词，歌词需要 CCLI 授权。',
      ministry: '本应用由得道学院免费提供，服事众教会。', support: '支持这项事工 →',
      partner: '欢迎教会与得道同工 →', request: '申请新增圣经译本 →',
      copyright: '版权', about: '经文由 API.Bible 提供，各译本版权属于其出版者，请见下方说明。',
      keys: '快捷键：→ 下一节 · ← 上一节 · H 隐藏/显示',
      errFormat: '无法识别经文出处，请输入如“约翰福音 3:16”。', errBook: '无法识别书卷名称。',
      errVerse: '请加上节数（整章经文太长，不适合显示）。', errNotFound: '此译本中找不到这段经文。',
      errSample: '示例模式：加入 API 密钥前，只能使用约翰福音 3:16–17 和诗篇 23:1。',
      errService: '圣经服务没有响应，请再试一次。', errLicensed: '本应用无法使用此译本。',
      tooLong: '经文较长，只显示前 6 节。', loading: '加载中…', lang: '语言',
    },
  };
  const LANGS = [['en', 'English'], ['es', 'Español'], ['zh-Hant', '繁體中文'], ['zh-Hans', '简体中文']];

  function store(key, value) {
    try {
      if (value === undefined) return JSON.parse(localStorage.getItem('so-' + key));
      localStorage.setItem('so-' + key, JSON.stringify(value));
    } catch { return undefined; }
  }

  function guessLang() {
    const n = (navigator.language || 'en').toLowerCase();
    if (n.startsWith('es')) return 'es';
    if (n.startsWith('zh')) return /cn|sg|hans/.test(n) ? 'zh-Hans' : 'zh-Hant';
    return 'en';
  }
  let lang = store('lang') || guessLang();
  const t = (k) => (STR[lang] && STR[lang][k]) || STR.en[k] || k;
  function setLang(l) {
    lang = STR[l] ? l : 'en';
    store('lang', lang);
    document.documentElement.lang = lang === 'zh-Hans' ? 'zh-CN' : lang === 'zh-Hant' ? 'zh-TW' : lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n)));
    document.querySelectorAll('[data-i18n-ph]').forEach((el) => (el.placeholder = t(el.dataset.i18nPh)));
    document.dispatchEvent(new Event('so-lang'));
  }

  // --- Zoom SDK ------------------------------------------------------------------------
  let configPromise = null;
  function zoomConfig() {
    if (!configPromise) {
      configPromise = (async () => {
        if (!window.zoomSdk) return null;
        try { return await window.zoomSdk.config({ version: '0.16', capabilities: CAPABILITIES }); }
        catch (e) { console.warn('Not running inside Zoom:', e && e.message); return null; }
      })();
    }
    return configPromise;
  }

  // Messages between the host's sidebar copy and the camera copy. Inside Zoom they go
  // through zoomSdk.postMessage; in a plain browser (dev preview) through BroadcastChannel.
  let channel = null;
  const listeners = [];
  function readMessage(e) {
    let d = e && e.payload !== undefined ? e.payload : e;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch { return null; } }
    // Our messages travel as { so: '<json>' } so nested data survives any client.
    if (d && typeof d.so === 'string') { try { d = JSON.parse(d.so); } catch { return null; } }
    return d && typeof d === 'object' ? d : null;
  }
  async function listen(fn) {
    listeners.push(fn);
    if (listeners.length > 1) return;
    const cfg = await zoomConfig();
    if (cfg) zoomSdk.onMessage((e) => { const d = readMessage(e); if (d) listeners.forEach((f) => f(d)); });
    else if ('BroadcastChannel' in window) {
      channel = channel || new BroadcastChannel('scripture-overlay');
      channel.onmessage = (e) => { const d = readMessage(e.data); if (d) listeners.forEach((f) => f(d)); };
    }
  }
  async function post(data) {
    const cfg = await zoomConfig();
    if (cfg) {
      // One flat string field, so nested data (verses, image) arrives intact.
      try { const r = zoomSdk.postMessage({ so: JSON.stringify(data) }); if (r && r.catch) r.catch(() => {}); } catch {}
    } else if ('BroadcastChannel' in window) {
      channel = channel || new BroadcastChannel('scripture-overlay');
      channel.postMessage({ so: JSON.stringify(data) });
    }
  }

  async function openUrl(url) {
    const cfg = await zoomConfig();
    if (cfg) { try { await zoomSdk.openUrl({ url }); return; } catch {} }
    window.open(url, '_blank', 'noopener');
  }

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // --- Icons (original simple shapes) -------------------------------------------------
  const ICONS = {
    cross: '<svg viewBox="0 0 64 64"><path d="M27 4h10v16h14v10H37v30H27V30H13V20h14z" fill="currentColor"/></svg>',
    fish: '<svg viewBox="0 0 64 64"><path d="M4 32c10-14 30-18 44-6l10-8v28l-10-8C34 50 14 46 4 32z" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/></svg>',
    dove: '<svg viewBox="0 0 64 64"><path d="M6 38c8 2 15 1 21-3-4-6-5-15-1-24 6 6 10 13 11 20 5-4 11-5 17-3l5-3-2 6c-2 9-10 17-22 18-9 1-17-1-23-6l-6-5z" fill="currentColor"/><circle cx="50" cy="34" r="1.8" fill="#0006"/></svg>',
    heart: '<svg viewBox="0 0 64 64"><path d="M32 56S6 40 6 22c0-8 6-14 13-14 6 0 10 3 13 8 3-5 7-8 13-8 7 0 13 6 13 14 0 18-26 34-26 34z" fill="currentColor"/></svg>',
    candle: '<svg viewBox="0 0 64 64"><path d="M32 4c6 8 8 13 4 18-2 3-6 3-8 0-4-5-1-10 4-18z" fill="#ffc94d"/><rect x="24" y="26" width="16" height="32" rx="3" fill="currentColor"/></svg>',
    star: '<svg viewBox="0 0 64 64"><path d="M32 4l7 20h21L43 37l7 21-18-13-18 13 7-21L4 24h21z" fill="currentColor"/></svg>',
  };

  const FONTS = {
    sans: '"Noto Sans TC","Noto Sans SC","PingFang TC","PingFang SC","Microsoft JhengHei","Microsoft YaHei","Segoe UI",Arial,sans-serif',
    serif: '"Noto Serif TC","Noto Serif SC","Songti TC","Songti SC","PMingLiU","SimSun",Georgia,"Times New Roman",serif',
    kai: '"Kaiti TC","Kaiti SC","STKaiti","BiauKai","DFKai-SB","KaiTi","Palatino Linotype",Palatino,serif',
    round: '"Arial Rounded MT Bold","Yuanti TC","Yuanti SC","Varela Round","Nunito","Microsoft YaHei",sans-serif',
    bold: '"Arial Black","Segoe UI Black","PingFang TC","Microsoft JhengHei","Heiti TC",Impact,sans-serif',
  };
  const COLORS = ['#ffffff', '#ffe9a8', '#f5d06f', '#bfe3ff', '#1d2333'];

  // --- The overlay renderer --------------------------------------------------------------
  // state = { visible, item, style, extras }. stage = a 16:9 element sized like the camera.
  function render(stage, state) {
    const s = state.style || {};
    const ex = state.extras || {};
    const item = state.item;
    stage.innerHTML = '';
    stage.className = `stage pos-${s.position || 'bottom'} box-${s.box || 'dark'} size-${s.size || 'm'}`;
    stage.style.setProperty('--font', FONTS[s.font] || FONTS.sans);
    stage.style.setProperty('--color', s.color || '#ffffff');
    stage.style.setProperty('--icon-color', s.iconColor || s.color || '#ffffff');

    if (state.visible && item) {
      const block = document.createElement('div');
      block.className = 'block';
      const parts = item.kind === 'text' ? [{ title: item.title, text: item.body }] : item.parts || [];
      // Shrink the text when there is a lot of it.
      const chars = parts.reduce((n, p) => n + (p.text || '').length * (/[\u3400-\u9fff]/.test(p.text || '') ? 1.8 : 1), 0);
      const scale = chars < 90 ? 1 : chars < 160 ? 0.85 : chars < 260 ? 0.72 : chars < 380 ? 0.6 : 0.5;
      block.style.setProperty('--scale', scale);
      block.classList.toggle('two', parts.length > 1 && s.position !== 'left' && s.position !== 'right');
      for (const p of parts) {
        const col = document.createElement('div');
        col.className = 'part';
        const add = (cls, fill) => { const d = document.createElement('div'); d.className = cls; fill(d); col.appendChild(d); };
        if (p.title) add('title', (d) => { d.textContent = p.title; });
        if (p.verses) {
          const many = p.verses.length > 1;
          add('text', (d) => p.verses.forEach((v, i) => {
            if (i) d.append(' ');
            if (many && v.n) { const sup = document.createElement('sup'); sup.textContent = String(v.n); d.appendChild(sup); }
            d.append(String(v.text || ''));
          }));
        } else if (p.text) {
          add('text', (d) => String(p.text).split('\n').forEach((line, i) => { if (i) d.appendChild(document.createElement('br')); d.append(line); }));
        }
        if (p.label && s.showRef !== false) add('ref', (d) => { d.textContent = p.label; });
        block.appendChild(col);
      }
      stage.appendChild(block);
    }
    // App name and credit: always shown, so everyone in the meeting sees it.
    // Moves to the bottom when the verse sits at the top.
    const credit = document.createElement('div');
    credit.className = `credit ${s.position === 'top' ? 'at-bottom' : 'at-top'}`;
    credit.textContent = 'ShowBible · © DeDao Institute 2026';
    stage.appendChild(credit);
    if (ex.icon && ICONS[ex.icon]) {
      const i = document.createElement('div');
      i.className = `icon corner-${ex.iconCorner || 'tr'}`;
      i.innerHTML = ICONS[ex.icon];
      stage.appendChild(i);
    }
    if (ex.image) {
      const img = document.createElement('img');
      img.className = `userimg corner-${ex.imageCorner || 'tl'}`;
      img.src = ex.image;
      img.alt = '';
      stage.appendChild(img);
    }
  }

  window.SO = { token, dev, t, setLang, get lang() { return lang; }, LANGS, store, zoomConfig, listen, post, openUrl, esc,
    render, ICONS, FONTS, COLORS };
  document.addEventListener('DOMContentLoaded', () => setLang(lang));
})();
