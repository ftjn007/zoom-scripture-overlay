// End-to-end checks: Zoom context verification, sessions, the Bible API (sample mode),
// security headers, webhook validation and the reference parser. Run: npm test
const assert = require('assert');
const { spawn } = require('child_process');
const path = require('path');
const crypto = require('crypto');
const { encryptZoomAppContext } = require('../lib/zoomContext');
const Books = require('../public/js/books.js');
const { splitVerses } = require('../lib/bible');

const PORT = 3998;
const SECRET = 'test-client-secret';
const WEBHOOK_SECRET = 'whsec-test';
const base = `http://localhost:${PORT}`;
const tokenFrom = (html) => html.match(/name="so-session" content="([^"]*)"/)[1];

(async () => {
  // Parser
  assert.strictEqual(Books.parse('John 3:16-18').passageId, 'JHN.3.16-JHN.3.18');
  assert.strictEqual(Books.parse('約翰福音 3:16').passageId, 'JHN.3.16');
  assert.strictEqual(Books.parse('约翰福音3章16节').passageId, 'JHN.3.16');
  assert.strictEqual(Books.parse('1 Juan 4:8').passageId, '1JN.4.8');
  assert.strictEqual(Books.parse('Jude 24').passageId, 'JUD.1.24');
  assert.strictEqual(Books.parse('Gen 1').error, 'verse');
  assert.strictEqual(Books.parse('Hezekiah 1:1').error, 'book');
  assert.deepStrictEqual(splitVerses('   [16] For God so loved. [17] For God sent.'), [{ n: 16, text: 'For God so loved.' }, { n: 17, text: 'For God sent.' }]);

  const env = { ...process.env, PORT, ZOOM_CLIENT_SECRET: SECRET, SESSION_SECRET: 'x', ZOOM_WEBHOOK_SECRET: WEBHOOK_SECRET, API_BIBLE_KEY: '', DEV_MODE: '' };
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env, stdio: 'inherit' });
  await new Promise((r) => setTimeout(r, 700));
  try {
    // 1. No Zoom header: page loads (camera copy) with no session, and security headers.
    let r = await fetch(`${base}/app`);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(tokenFrom(await r.text()), '');
    for (const h of ['strict-transport-security', 'content-security-policy', 'x-content-type-options', 'referrer-policy']) assert.ok(r.headers.get(h), h);

    // 2. Forged header rejected; real header gives a session.
    r = await fetch(`${base}/app`, { headers: { 'x-zoom-app-context': encryptZoomAppContext({ uid: 'u1', exp: Date.now() + 60000 }, 'wrong') } });
    assert.strictEqual(r.status, 401);
    r = await fetch(`${base}/app`, { headers: { 'x-zoom-app-context': encryptZoomAppContext({ uid: 'u1', mid: 'm1', exp: Date.now() + 60000 }, SECRET) } });
    const token = tokenFrom(await r.text());
    assert.ok(token.length > 20);
    const auth = { headers: { Authorization: 'Bearer ' + token } };

    // 3. API needs the session.
    assert.strictEqual((await fetch(`${base}/api/bibles`)).status, 401);
    const { bibles } = await (await fetch(`${base}/api/bibles`, auth)).json();
    assert.deepStrictEqual([...new Set(bibles.map((b) => b.lang))].sort(), ['en', 'es', 'zh']);

    // 4. Passages (sample mode), bad input and unknown passages.
    let p = await (await fetch(`${base}/api/passage?bibleId=sample-kjv&passageId=JHN.3.16-JHN.3.17`, auth)).json();
    assert.strictEqual(p.verses.length, 2);
    assert.ok(p.verses[0].text.startsWith('For God so loved'));
    p = await (await fetch(`${base}/api/passage?bibleId=sample-cuvt&passageId=JHN.3.16`, auth)).json();
    assert.ok(p.verses[0].text.startsWith('神愛世人'));
    assert.strictEqual((await fetch(`${base}/api/passage?bibleId=sample-kjv&passageId=../../x`, auth)).status, 400);
    assert.strictEqual((await fetch(`${base}/api/passage?bibleId=sample-kjv&passageId=GEN.1.1`, auth)).status, 404);

    // 5. Zoom webhook URL validation and signature check.
    r = await fetch(`${base}/webhooks/zoom`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event: 'endpoint.url_validation', payload: { plainToken: 'abc' } }) });
    const v = await r.json();
    assert.strictEqual(v.encryptedToken, crypto.createHmac('sha256', WEBHOOK_SECRET).update('abc').digest('hex'));
    r = await fetch(`${base}/webhooks/zoom`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"event":"app_deauthorized"}' });
    assert.strictEqual(r.status, 401);

    // 6. Public pages render with the organization filled in.
    for (const pg of ['docs', 'privacy', 'terms', 'support']) {
      const html = await (await fetch(`${base}/${pg}`)).text();
      assert.ok(html.includes('DeDao Institute') && !html.includes('{{'), pg);
    }
    console.log('All checks passed.');
  } finally {
    srv.kill();
  }
})().catch((e) => { console.error(e); process.exit(1); });
