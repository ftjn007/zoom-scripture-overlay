// API.Bible client: lists the Bibles this app's key may use, and fetches passages.
// Results are cached in memory. Without API_BIBLE_KEY the app runs on a few sample
// verses from public-domain Bibles, so you can try everything before the key arrives.
//
// Docs: https://docs.api.bible  (base URL https://rest.api.bible/v1/, header "api-key")

const KEY = process.env.API_BIBLE_KEY || '';
const BASE = (process.env.API_BIBLE_URL || 'https://rest.api.bible/v1').replace(/\/$/, '');
// Optional allow-list: only offer these Bible IDs (comma-separated). Empty = all the key allows.
const ALLOW = (process.env.BIBLE_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
// API.Bible language codes we offer, mapped to our three interface languages.
const LANGS = { eng: 'en', spa: 'es', cmn: 'zh', zho: 'zh', yue: 'zh' };

const usingMock = !KEY;
const cache = new Map();
const TTL = 24 * 3600 * 1000;

function cached(key, fn) {
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.value;
  const value = fn().catch((e) => { cache.delete(key); throw e; });
  cache.set(key, { value, exp: Date.now() + TTL });
  if (cache.size > 3000) cache.delete(cache.keys().next().value);
  return value;
}

function fail(status, code, message) {
  const e = new Error(message || code);
  e.status = status; e.code = code;
  return e;
}

async function call(pathAndQuery) {
  const r = await fetch(`${BASE}${pathAndQuery}`, { headers: { 'api-key': KEY }, signal: AbortSignal.timeout(10000) });
  if (r.status === 404) throw fail(404, 'not_found');
  if (r.status === 401 || r.status === 403) throw fail(502, 'bible_not_licensed', `API.Bible refused (${r.status}) ${pathAndQuery}`);
  if (!r.ok) throw fail(502, 'bible_service', `API.Bible HTTP ${r.status}`);
  return r.json();
}

const BIBLE_ID = /^[A-Za-z0-9-]{1,64}$/;
// e.g. JHN.3.16, JHN.3.16-JHN.3.18, PSA.23, 1CO.13.4-1CO.13.7
const PASSAGE_ID = /^[1-3A-Z]{3}\.\d{1,3}(\.\d{1,3})?(-[1-3A-Z]{3}\.\d{1,3}(\.\d{1,3})?)?$/;

async function listBibles() {
  if (usingMock) return MOCK.bibles;
  return cached('bibles', async () => {
    const out = [];
    for (const code of Object.keys(LANGS)) {
      let res;
      try { res = await call(`/bibles?language=${code}`); } catch (e) { if (e.code === 'not_found') continue; throw e; }
      for (const b of res.data || []) {
        if (ALLOW.length && !ALLOW.includes(b.id)) continue;
        if (out.some((x) => x.id === b.id)) continue;
        out.push({
          id: b.id,
          abbr: b.abbreviationLocal || b.abbreviation || b.id,
          name: b.nameLocal || b.name,
          nameEn: b.name,
          lang: LANGS[code],
          script: (b.language && b.language.script) || '',
        });
      }
    }
    return out.sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
  });
}

async function listBooks(bibleId) {
  if (!BIBLE_ID.test(bibleId)) throw fail(400, 'bad_request');
  if (usingMock) return MOCK.books[bibleId] || MOCK.books.default;
  return cached(`books:${bibleId}`, async () => {
    const res = await call(`/bibles/${bibleId}/books`);
    return (res.data || []).map((b) => ({ id: b.id, name: b.name || b.nameLong, abbr: b.abbreviation || '' }));
  });
}

// Turns API.Bible's plain-text content ("     [16] For God so loved…") into verses.
function splitVerses(content) {
  const text = String(content || '').replace(/\s+/g, ' ').trim();
  const parts = text.split(/\[(\d{1,3})\]\s*/);
  const verses = [];
  for (let i = 1; i < parts.length; i += 2) {
    const t = (parts[i + 1] || '').trim();
    if (t) verses.push({ n: Number(parts[i]), text: t });
  }
  if (!verses.length && text) verses.push({ n: null, text });
  return verses;
}

async function getPassage(bibleId, passageId) {
  if (!BIBLE_ID.test(bibleId) || !PASSAGE_ID.test(passageId)) throw fail(400, 'bad_request');
  if (usingMock) {
    const bibleText = MOCK.text[bibleId] || {};
    const ids = expandMock(passageId);
    const verses = ids.filter((id) => bibleText[id]).map((id) => ({ n: Number(id.split('.')[2]), text: bibleText[id] }));
    if (!verses.length) throw fail(404, 'sample_only');
    const b = MOCK.bibles.find((x) => x.id === bibleId);
    return { passageId, verses, copyright: b ? b.copyright : '', fumsToken: null };
  }
  return cached(`p:${bibleId}:${passageId}`, async () => {
    const q = 'content-type=text&include-notes=false&include-titles=false&include-chapter-numbers=false&include-verse-numbers=true&include-verse-spans=false';
    const res = await call(`/bibles/${bibleId}/passages/${passageId}?${q}`);
    const d = res.data || {};
    return {
      passageId,
      reference: d.reference || '',
      verses: splitVerses(d.content),
      copyright: String(d.copyright || '').replace(/\s+/g, ' ').trim(),
      fumsToken: (res.meta && res.meta.fumsToken) || null,
    };
  });
}

function expandMock(passageId) {
  const [a, b] = passageId.split('-');
  const [book, ch, v1] = a.split('.');
  if (!v1) return [];
  const v2 = b ? Number(b.split('.')[2] || v1) : Number(v1);
  const ids = [];
  for (let v = Number(v1); v <= Math.min(v2, Number(v1) + 20); v++) ids.push(`${book}.${ch}.${v}`);
  return ids;
}

// --- Sample data (public domain only) --------------------------------------------------
const MOCK = {
  bibles: [
    { id: 'sample-kjv', abbr: 'KJV', name: 'King James Version (sample)', nameEn: 'King James Version', lang: 'en', copyright: 'Public domain' },
    { id: 'sample-rv1909', abbr: 'RV1909', name: 'Reina-Valera 1909 (muestra)', nameEn: 'Reina-Valera 1909', lang: 'es', copyright: 'Dominio público' },
    { id: 'sample-cuvt', abbr: '和合本', name: '和合本（繁體，樣本）', nameEn: 'Chinese Union Version (Traditional)', lang: 'zh', script: 'Hant', copyright: '公有領域' },
    { id: 'sample-cuvs', abbr: '和合本', name: '和合本（简体，样本）', nameEn: 'Chinese Union Version (Simplified)', lang: 'zh', script: 'Hans', copyright: '公有领域' },
  ],
  books: { default: [] }, // empty: the panel falls back to its own book names
  text: {
    'sample-kjv': {
      'JHN.3.16': 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.',
      'JHN.3.17': 'For God sent not his Son into the world to condemn the world; but that the world through him might be saved.',
      'PSA.23.1': 'The LORD is my shepherd; I shall not want.',
    },
    'sample-rv1909': {
      'JHN.3.16': 'Porque de tal manera amó Dios al mundo, que haya dado á su Hijo unigénito, para que todo aquel que en él cree, no se pierda, mas tenga vida eterna.',
      'JHN.3.17': 'Porque no envió Dios á su Hijo al mundo, para que condene al mundo, mas para que el mundo sea salvo por él.',
      'PSA.23.1': 'JEHOVA es mi pastor; nada me faltará.',
    },
    'sample-cuvt': {
      'JHN.3.16': '神愛世人，甚至將他的獨生子賜給他們，叫一切信他的，不至滅亡，反得永生。',
      'JHN.3.17': '因為神差他的兒子降世，不是要定世人的罪，乃是要叫世人因他得救。',
      'PSA.23.1': '耶和華是我的牧者，我必不致缺乏。',
    },
    'sample-cuvs': {
      'JHN.3.16': '神爱世人，甚至将他的独生子赐给他们，叫一切信他的，不至灭亡，反得永生。',
      'JHN.3.17': '因为神差他的儿子降世，不是要定世人的罪，乃是要叫世人因他得救。',
      'PSA.23.1': '耶和华是我的牧者，我必不致缺乏。',
    },
  },
};

module.exports = { listBibles, listBooks, getPassage, splitVerses, usingMock, PASSAGE_ID };
