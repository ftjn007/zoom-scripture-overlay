// The 66 books: API.Bible book ID | English | Spanish | 繁體 | 简体 | extra short names.
// Used to read references typed in any of the three languages ("John 3:16",
// "Juan 3:16-18", "約翰福音 3:16", "约3:16", "约翰福音3章16节") and to label verses.
(function () {
  const RAW = `
GEN|Genesis|Génesis|創世記|创世记|gen,gn,創,创
EXO|Exodus|Éxodo|出埃及記|出埃及记|ex,exod,出
LEV|Leviticus|Levítico|利未記|利未记|lev,lv,利
NUM|Numbers|Números|民數記|民数记|num,nm,民
DEU|Deuteronomy|Deuteronomio|申命記|申命记|deut,dt,申
JOS|Joshua|Josué|約書亞記|约书亚记|josh,jos,書,书
JDG|Judges|Jueces|士師記|士师记|judg,jdg,jue,士
RUT|Ruth|Rut|路得記|路得记|ru,rut,得
1SA|1 Samuel|1 Samuel|撒母耳記上|撒母耳记上|1sam,1sa,1s,撒上
2SA|2 Samuel|2 Samuel|撒母耳記下|撒母耳记下|2sam,2sa,2s,撒下
1KI|1 Kings|1 Reyes|列王紀上|列王纪上|1kgs,1ki,1re,王上
2KI|2 Kings|2 Reyes|列王紀下|列王纪下|2kgs,2ki,2re,王下
1CH|1 Chronicles|1 Crónicas|歷代志上|历代志上|1chr,1ch,1cr,代上
2CH|2 Chronicles|2 Crónicas|歷代志下|历代志下|2chr,2ch,2cr,代下
EZR|Ezra|Esdras|以斯拉記|以斯拉记|ezr,esd,拉
NEH|Nehemiah|Nehemías|尼希米記|尼希米记|neh,ne,尼
EST|Esther|Ester|以斯帖記|以斯帖记|est,esth,斯
JOB|Job|Job|約伯記|约伯记|jb,伯
PSA|Psalms|Salmos|詩篇|诗篇|ps,psa,psalm,pss,sal,salmo,詩,诗
PRO|Proverbs|Proverbios|箴言|箴言|prov,prv,pr,箴
ECC|Ecclesiastes|Eclesiastés|傳道書|传道书|eccl,ecc,qoh,ec,傳,传
SNG|Song of Songs|Cantares|雅歌|雅歌|song,sos,songofsolomon,cantar,cnt,歌
ISA|Isaiah|Isaías|以賽亞書|以赛亚书|isa,is,賽,赛
JER|Jeremiah|Jeremías|耶利米書|耶利米书|jer,jr,耶
LAM|Lamentations|Lamentaciones|耶利米哀歌|耶利米哀歌|lam,la,哀
EZK|Ezekiel|Ezequiel|以西結書|以西结书|ezek,ezk,eze,結,结
DAN|Daniel|Daniel|但以理書|但以理书|dan,dn,但
HOS|Hosea|Oseas|何西阿書|何西阿书|hos,os,何
JOL|Joel|Joel|約珥書|约珥书|jl,珥
AMO|Amos|Amós|阿摩司書|阿摩司书|am,摩
OBA|Obadiah|Abdías|俄巴底亞書|俄巴底亚书|obad,ob,abd,俄
JON|Jonah|Jonás|約拿書|约拿书|jon,jnh,拿
MIC|Micah|Miqueas|彌迦書|弥迦书|mic,mi,彌,弥
NAM|Nahum|Nahúm|那鴻書|那鸿书|nah,na,鴻,鸿
HAB|Habakkuk|Habacuc|哈巴谷書|哈巴谷书|hab,hb,哈
ZEP|Zephaniah|Sofonías|西番雅書|西番雅书|zeph,zep,sof,番
HAG|Haggai|Hageo|哈該書|哈该书|hag,hg,該,该
ZEC|Zechariah|Zacarías|撒迦利亞書|撒迦利亚书|zech,zec,zac,亞,亚
MAL|Malachi|Malaquías|瑪拉基書|玛拉基书|mal,瑪,玛
MAT|Matthew|Mateo|馬太福音|马太福音|matt,mt,mat,太
MRK|Mark|Marcos|馬可福音|马可福音|mk,mrk,mr,mc,可
LUK|Luke|Lucas|路加福音|路加福音|lk,luk,lc,路
JHN|John|Juan|約翰福音|约翰福音|jn,jhn,joh,jua,約,约
ACT|Acts|Hechos|使徒行傳|使徒行传|ac,hch,hech,徒
ROM|Romans|Romanos|羅馬書|罗马书|rom,rm,ro,羅,罗
1CO|1 Corinthians|1 Corintios|哥林多前書|哥林多前书|1cor,1co,林前
2CO|2 Corinthians|2 Corintios|哥林多後書|哥林多后书|2cor,2co,林後,林后
GAL|Galatians|Gálatas|加拉太書|加拉太书|gal,ga,加
EPH|Ephesians|Efesios|以弗所書|以弗所书|eph,ef,弗
PHP|Philippians|Filipenses|腓立比書|腓立比书|phil,php,flp,fil,腓
COL|Colossians|Colosenses|歌羅西書|歌罗西书|col,西
1TH|1 Thessalonians|1 Tesalonicenses|帖撒羅尼迦前書|帖撒罗尼迦前书|1thess,1th,1ts,帖前
2TH|2 Thessalonians|2 Tesalonicenses|帖撒羅尼迦後書|帖撒罗尼迦后书|2thess,2th,2ts,帖後,帖后
1TI|1 Timothy|1 Timoteo|提摩太前書|提摩太前书|1tim,1ti,1tm,提前
2TI|2 Timothy|2 Timoteo|提摩太後書|提摩太后书|2tim,2ti,2tm,提後,提后
TIT|Titus|Tito|提多書|提多书|tit,ti,多
PHM|Philemon|Filemón|腓利門書|腓利门书|phlm,phm,flm,門,门
HEB|Hebrews|Hebreos|希伯來書|希伯来书|heb,he,來,来
JAS|James|Santiago|雅各書|雅各书|jas,jm,stg,雅
1PE|1 Peter|1 Pedro|彼得前書|彼得前书|1pet,1pe,1pt,1p,彼前
2PE|2 Peter|2 Pedro|彼得後書|彼得后书|2pet,2pe,2pt,2p,彼後,彼后
1JN|1 John|1 Juan|約翰一書|约翰一书|1jn,1jo,1john,約壹,约壹,約一,约一,1約,1约
2JN|2 John|2 Juan|約翰二書|约翰二书|2jn,2jo,2john,約貳,约贰,約二,约二,2約,2约
3JN|3 John|3 Juan|約翰三書|约翰三书|3jn,3jo,3john,約參,约叁,約三,约三,3約,3约
JUD|Jude|Judas|猶大書|犹大书|jud,jd,猶,犹
REV|Revelation|Apocalipsis|啟示錄|启示录|rev,rv,re,ap,apoc,revelations,啟,启`;

  const BOOKS = RAW.trim().split('\n').map((line) => {
    const [id, en, es, zhHant, zhHans, extra] = line.split('|');
    return { id, en, es, zhHant, zhHans, extra: extra ? extra.split(',') : [] };
  });

  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/^(iii|ii|i)(?=\s|[a-z])/, (m) => ({ i: '1', ii: '2', iii: '3' }[m]))
    .replace(/^(first|primera?|primero)\s*/, '1').replace(/^(second|segunda?|segundo)\s*/, '2').replace(/^(third|tercera?|tercero)\s*/, '3')
    .replace(/^(san|st\.?|saint)\s+/, '')
    .replace(/[\s.]/g, '');

  // Exact names and short names first; then unique prefixes of English/Spanish names.
  const exact = new Map();
  for (const b of BOOKS) for (const n of [b.en, b.es, b.zhHant, b.zhHans, ...b.extra]) exact.set(norm(n), b);
  function findBook(text) {
    const k = norm(text);
    if (!k) return null;
    if (exact.has(k)) return exact.get(k);
    if (k.length < 2) return null;
    const hits = BOOKS.filter((b) => norm(b.en).startsWith(k) || norm(b.es).startsWith(k));
    return hits.length === 1 ? hits[0] : null;
  }

  const ONE_CHAPTER = ['OBA', 'PHM', '2JN', '3JN', 'JUD'];

  // Full-width digits/punctuation → ASCII; "3章16節" → "3:16".
  function clean(s) {
    return String(s)
      .replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0))
      .replace(/[：︰]/g, ':').replace(/[－—–~～至到]/g, '-').replace(/[，、]/g, ',')
      .replace(/(\d)\s*章\s*(?=\d)/g, '$1:').replace(/[章節节篇]/g, '')
      .replace(/\s+/g, ' ').trim();
  }

  // Returns { book, ch, v1, ch2, v2, passageId } or { error }.
  function parse(input) {
    const s = clean(input);
    const m = s.match(/^(.+?)\s*(\d{1,3})(?:\s*[:.]\s*(\d{1,3}))?(?:\s*-\s*(\d{1,3})(?:\s*[:.]\s*(\d{1,3}))?)?$/);
    if (!m) return { error: 'format' };
    const book = findBook(m[1]);
    if (!book) return { error: 'book' };
    let ch = Number(m[2]);
    let v1 = Number(m[3]);
    if (!m[3]) {
      // One-chapter books are cited by verse alone ("Jude 24").
      if (!ONE_CHAPTER.includes(book.id)) return { error: 'verse' }; // whole chapter: too long for an overlay
      v1 = ch; ch = 1;
    }
    let ch2 = ch, v2 = v1;
    if (!m[3] && m[4]) v2 = Number(m[4]);
    else if (m[4] && m[5]) { ch2 = Number(m[4]); v2 = Number(m[5]); }
    else if (m[4] && m[3]) v2 = Number(m[4]);
    if (ch2 < ch || (ch2 === ch && v2 < v1)) return { error: 'format' };
    const a = `${book.id}.${ch}.${v1}`;
    const b = `${book.id}.${ch2}.${v2}`;
    return { book: book.id, ch, v1, ch2, v2, passageId: a === b ? a : `${a}-${b}` };
  }

  // Display name of a book in a Bible's language/script.
  function bookName(id, lang, script) {
    const b = BOOKS.find((x) => x.id === id);
    if (!b) return id;
    if (lang === 'zh') return script === 'Hans' ? b.zhHans : b.zhHant;
    if (lang === 'es') return b.es;
    return b.en;
  }

  // "John 3:16-18" / "約翰福音 3:16–18"
  function label(ref, lang, script) {
    const name = bookName(ref.book, lang, script);
    let tail = `${ref.ch}:${ref.v1}`;
    if (ref.ch2 !== ref.ch) tail += `–${ref.ch2}:${ref.v2}`;
    else if (ref.v2 !== ref.v1) tail += `–${ref.v2}`;
    return `${name} ${tail}`;
  }

  const api = { BOOKS, parse, findBook, bookName, label, clean };
  if (typeof window !== 'undefined') window.Books = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
