// Scripture Overlay — a free ministry Zoom App from DeDao Institute (得道學院).
// Shows Bible verses on the host's own camera video (Zoom Camera Mode).
//
// Two views of one app:
//   panel   – the host's control panel in the Zoom sidebar
//   overlay – the copy Zoom runs inside the camera; draws the verse on the video
// The panel fetches verses through this server (the API.Bible key never reaches the
// browser) and sends the finished text to the overlay over Zoom's postMessage.
// Nothing about users is stored on the server.

try { process.loadEnvFile(); } catch {} // reads .env if present (Node 20.12+)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { decryptWithAny } = require('./lib/zoomContext');
const bible = require('./lib/bible');

const PORT = process.env.PORT || 3000;
const CLIENT_ID = process.env.ZOOM_CLIENT_ID || '';
const CLIENT_SECRET = process.env.ZOOM_CLIENT_SECRET || '';
const DEV_CLIENT_SECRET = process.env.ZOOM_DEV_CLIENT_SECRET || '';
const REDIRECT_URL = process.env.ZOOM_REDIRECT_URL || '';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const WEBHOOK_SECRET = process.env.ZOOM_WEBHOOK_SECRET || '';
const DEV_MODE = process.env.DEV_MODE === '1';

// Links shown in the app footer (all lead to DeDao's website).
const LINKS = {
  support: process.env.SUPPORT_URL || 'https://dedaoinst.org/support',
  partner: process.env.PARTNER_URL || 'https://dedaoinst.org/partner',
  request: process.env.REQUEST_VERSION_URL || 'https://dedaoinst.org/apps#request-version',
  apps: process.env.APPS_URL || 'https://dedaoinst.org/apps',
};

const app = express();
app.disable('x-powered-by');

// --- Security headers (Zoom requires these on pages loaded in the client) -------------
app.use((req, res, next) => {
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      // pkg.api.bible serves API.Bible's required usage tracker (FUMS).
      "script-src 'self' https://appssdk.zoom.us https://pkg.api.bible",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "connect-src 'self' https://fums.api.bible https://*.api.bible",
      "frame-ancestors 'self'",
    ].join('; ')
  );
  next();
});

// --- Session tokens: prove a request came from someone who opened the app in Zoom -----
function signSession(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}
function verifySession(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (payload.exp && Date.now() > payload.exp) return null;
    return payload;
  } catch { return null; }
}

// --- Home URL: Zoom loads this in every running context (sidebar and camera) ----------
app.get('/app', (req, res) => {
  const header = req.get('x-zoom-app-context');
  let uid = null;
  if (header && (CLIENT_SECRET || DEV_CLIENT_SECRET)) {
    try {
      uid = decryptWithAny(header, [CLIENT_SECRET, DEV_CLIENT_SECRET]).uid || 'zoom-user';
    } catch (e) {
      console.error('Zoom app context check failed:', e.message);
      return res.status(401).send('Could not verify Zoom app context. See the server log.');
    }
  } else if (DEV_MODE) {
    uid = 'dev-user';
  }
  // No header (Zoom's camera copy, or a plain browser): page loads without a session.
  // The camera copy never calls the API; it only draws what the panel sends it.
  const token = uid ? signSession({ uid, exp: Date.now() + 12 * 3600 * 1000 }) : '';
  const html = fs.readFileSync(path.join(__dirname, 'public', 'entry.html'), 'utf8')
    .replace('__SESSION__', token)
    .replace('__DEV__', DEV_MODE ? '1' : '0');
  res.type('html').send(html);
});

// --- Bible API (needs a session from /app) --------------------------------------------
function requireSession(req, res, next) {
  const token = (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!verifySession(token)) return res.status(401).json({ error: 'no_session' });
  next();
}

// Simple per-IP rate limit so the API key can't be drained.
const hits = new Map();
function rateLimit(req, res, next) {
  const key = req.ip;
  const now = Date.now();
  const h = hits.get(key) || { n: 0, reset: now + 60000 };
  if (now > h.reset) { h.n = 0; h.reset = now + 60000; }
  h.n++;
  hits.set(key, h);
  if (h.n > 120) return res.status(429).json({ error: 'slow_down' });
  next();
}
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (now > v.reset) hits.delete(k); }, 60000).unref();

app.get('/api/config', requireSession, (req, res) => {
  res.json({ links: LINKS, mock: bible.usingMock, fums: !bible.usingMock });
});

app.get('/api/bibles', requireSession, rateLimit, async (req, res) => {
  try { res.json({ bibles: await bible.listBibles() }); }
  catch (e) { console.error('listBibles:', e.message); res.status(502).json({ error: 'bible_service' }); }
});

app.get('/api/books', requireSession, rateLimit, async (req, res) => {
  try { res.json({ books: await bible.listBooks(String(req.query.bibleId || '')) }); }
  catch (e) { console.error('listBooks:', e.message); res.status(e.status || 502).json({ error: e.code || 'bible_service' }); }
});

app.get('/api/passage', requireSession, rateLimit, async (req, res) => {
  try {
    const p = await bible.getPassage(String(req.query.bibleId || ''), String(req.query.passageId || ''));
    res.json(p);
  } catch (e) {
    console.error('getPassage:', e.message);
    res.status(e.status || 502).json({ error: e.code || 'bible_service' });
  }
});

// --- OAuth install flow ---------------------------------------------------------------
// This app keeps no Zoom tokens: the install just has to complete.
app.get('/auth/install', (req, res) => {
  if (!CLIENT_ID || !REDIRECT_URL) return res.status(500).send('ZOOM_CLIENT_ID / ZOOM_REDIRECT_URL not set.');
  const url = new URL('https://zoom.us/oauth/authorize');
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', CLIENT_ID);
  url.searchParams.set('redirect_uri', REDIRECT_URL);
  res.redirect(url.toString());
});

app.get('/auth/callback', async (req, res) => {
  const code = req.query.code;
  if (!code) return res.status(400).send('Missing code.');
  try {
    const r = await fetch('https://zoom.us/oauth/token', {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT_URL }),
    });
    if (!r.ok) {
      const text = (await r.text()).slice(0, 300);
      console.error(`OAuth token exchange failed: HTTP ${r.status} ${text}`);
      // Zoom's reason holds no secrets ("Invalid client_id or client_secret", "Redirect URI mismatch"…).
      let reason = '';
      try { const j = JSON.parse(text); reason = [j.error, j.reason || j.error_description].filter(Boolean).join(': '); } catch {}
      return res.status(500).type('text').send(`Install failed (${r.status}). Zoom says: ${reason || 'no reason given'}`);
    }
    await r.json(); // token deliberately not stored
    res.sendFile(path.join(__dirname, 'public', 'installed.html'));
  } catch (e) {
    console.error('Install error:', e.message);
    res.status(500).send('Install failed. Check server logs.');
  }
});

// --- Zoom event notifications (uninstall). Nothing is stored, so we just acknowledge. --
app.post('/webhooks/zoom', express.json({ limit: '64kb', verify: (req, res, buf) => (req.rawBody = buf) }), (req, res) => {
  if (!WEBHOOK_SECRET) return res.status(503).send('Webhook secret not configured');
  const body = req.body || {};
  if (body.event === 'endpoint.url_validation' && body.payload && body.payload.plainToken) {
    const encryptedToken = crypto.createHmac('sha256', WEBHOOK_SECRET).update(body.payload.plainToken).digest('hex');
    return res.json({ plainToken: body.payload.plainToken, encryptedToken });
  }
  const ts = req.get('x-zm-request-timestamp') || '';
  const sig = req.get('x-zm-signature') || '';
  const expected = 'v0=' + crypto.createHmac('sha256', WEBHOOK_SECRET).update(`v0:${ts}:${req.rawBody || ''}`).digest('hex');
  const ok = sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
    && Math.abs(Date.now() / 1000 - Number(ts)) < 300;
  if (!ok) return res.status(401).send('Bad signature');
  res.json({ ok: true });
});

// Health check. Also shows whether the API.Bible key works (never the key itself).
app.get('/healthz', async (req, res) => {
  const out = { ok: true, bible: bible.usingMock ? 'sample (no API_BIBLE_KEY)' : 'live' };
  if (!bible.usingMock) {
    try {
      const list = await bible.listBibles();
      out.versions = list.map((b) => `${b.abbr} [${b.lang}]`);
    } catch (e) {
      out.bible = 'error: ' + (e.code || 'bible_service');
    }
  }
  res.json(out);
});

// Public pages for the Zoom Marketplace listing.
const ORG = process.env.ORG_NAME || 'DeDao Institute';
const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || 'info@dedaoinst.org';
const POLICY_DATE = process.env.POLICY_DATE || 'December 20, 2026';
const escHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
app.get(['/docs', '/privacy', '/terms', '/support'], (req, res) => {
  const html = fs.readFileSync(path.join(__dirname, 'public', req.path.slice(1) + '.html'), 'utf8')
    .replaceAll('{{ORG}}', escHtml(ORG))
    .replaceAll('{{SUPPORT_EMAIL}}', escHtml(SUPPORT_EMAIL))
    .replaceAll('{{POLICY_DATE}}', escHtml(POLICY_DATE))
    .replaceAll('{{SUPPORT_URL}}', escHtml(LINKS.support))
    .replaceAll('{{REQUEST_URL}}', escHtml(LINKS.request));
  res.type('html').send(html);
});
app.use(express.static(path.join(__dirname, 'public'), { index: false }));
app.get('/', (req, res) => res.redirect('/docs'));

const server = app.listen(PORT, () => {
  console.log(`Scripture Overlay on http://localhost:${PORT}${DEV_MODE ? '  (DEV_MODE)' : ''}${bible.usingMock ? '  [no API_BIBLE_KEY: sample verses only]' : ''}`);
  if (DEV_MODE) {
    console.log(`  Host panel: http://localhost:${PORT}/app?view=panel`);
    console.log(`  Overlay:    http://localhost:${PORT}/app?view=overlay   (open both; they talk to each other)`);
  }
});

module.exports = { server };
