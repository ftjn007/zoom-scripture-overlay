# Scripture Overlay for Zoom · 經文字幕 · Versículos en Pantalla

A free ministry Zoom App from **DeDao Institute (得道學院)**. The host shows Bible verses on their own camera video, and everyone in the meeting sees them, on any device, with nothing to install.

| View | Who | Where |
|---|---|---|
| **Host panel** | The person running the app | Zoom sidebar: versions, sermon list, style, icons, custom text |
| **Camera overlay** | Everyone in the meeting | Drawn on the host's video (Zoom Camera Mode) |

**Features in v0.1**

- Interface in English, Español, 繁體中文, 简体中文
- Any Bible version your API.Bible key allows, grouped English / Español / 中文
- **Side-by-side second version** (e.g. KJV + 和合本) for bilingual congregations
- References typed in any of the three languages: `John 3:16-18`, `Juan 3:16`, `約翰福音 3:16`, `约3:16`, `约翰福音3章16节`, `Jude 24`
- **Sermon list**: prepare before the service, then **Next / Prev** (or → / ←), **H** to hide/show. Saved on the host's computer for next time
- 5 fonts, 5 text colors, 5 text backgrounds, 3 sizes, 5 fixed positions, reference line on/off
- Icons (cross, fish, dove, heart, candle, star) and one small uploaded image, in any corner (image stays on the host's computer)
- Custom text (sermon title, points, announcements)
- Ministry footer, "Support this ministry", "Churches: partner with DeDao" and "Request a Bible version" links to DeDao's website
- Long passages trimmed to 6 verses; text shrinks automatically when long

No user data is stored on the server and the app keeps no Zoom tokens.

---

## 1. Try it in your browser (no Zoom, no API key)

Needs Node.js 20.12+.

```bash
npm install
npm run dev
```

Open both in the same browser:

- Host panel: http://localhost:3000/app?view=panel
- Camera overlay: http://localhost:3000/app?view=overlay

Without `API_BIBLE_KEY` the app runs in **sample mode** (KJV, Reina-Valera 1909, 和合本 繁/简; John 3:16–17 and Psalm 23:1 only). `npm test` runs the automated checks.

## 2. Get the API.Bible key (non-commercial)

1. Sign up at https://api.bible as **DeDao Institute**.
2. Create an app and answer **Commercial use: No**. The app has no ads, sales, subscriptions or paid features; the only links are to DeDao's website (donations, partnership, version requests).
3. Pick the Bibles you want (English, Spanish, Chinese). Put the key in `API_BIBLE_KEY`. Optionally limit the list with `BIBLE_IDS`.
4. Before public launch, email support@api.bible to confirm the setup in writing: *free app, published by a 501(c)(3), all features open to everyone, logo in the app interface only, two non-intrusive links (donate, partner) to our website, no donor recognition inside the app.*

The app already does what API.Bible requires: it reports each displayed passage through **FUMS** (their usage tracker, loaded from `pkg.api.bible`), shows the version abbreviation after every verse, and lists each version's copyright notice in the About tab. Scripture text is never altered.

## 3. Put it online (Azure, same as Team Scoreboard)

1. Create a new GitHub repository (e.g. `ftjn007/scripture-overlay`) and push this folder.
2. In Azure, create a new **Web App** (Node 22, Linux), e.g. `dedao-scripture`. In **Deployment Center**, connect it to the new repository; Azure writes the deploy workflow for you.
3. In **Configuration → Application settings**, add the values from `.env.example` (at least `ZOOM_CLIENT_ID`, `ZOOM_CLIENT_SECRET`, `ZOOM_REDIRECT_URL`, `ZOOM_WEBHOOK_SECRET`, `API_BIBLE_KEY`, `SESSION_SECRET`).
4. Optional: a friendly domain such as `scripture.dedaoinst.org` (GoDaddy CNAME → the Azure app).

No database or storage is needed.

## 4. Create the Zoom app

marketplace.zoom.us → **Develop → Build App → General App**

1. **Basic Information:** user-managed. OAuth Redirect URL `https://YOUR-DOMAIN/auth/callback` (also in the allow list). Copy Client ID / Secret into the settings.
2. **Features → Surface:** Meetings. Home URL `https://YOUR-DOMAIN/app`. Domain allow list: `YOUR-DOMAIN`, `appssdk.zoom.us`, `pkg.api.bible`, `fums.api.bible`, `dedaoinst.org`.
3. **In-client app features:** turn on **Zoom App SDK**, then **Add APIs**:
   `getRunningContext, getUserContext, openUrl, showNotification, runRenderingContext, closeRenderingContext, onRenderedAppOpened, drawParticipant, clearParticipant, drawWebView, clearWebView, postMessage, onMessage, getVideoState, setVideoState, onMyMediaChange`
4. **Scopes:** `zoomapp:inmeeting`. Description: "Shows Bible verses chosen by the host on the host's own camera video during a meeting."
5. **Event subscription:** `https://YOUR-DOMAIN/webhooks/zoom` with the app's Secret Token (`ZOOM_WEBHOOK_SECRET`); subscribe to *App deauthorized*.
6. **Local Test → Add App Now**, start a meeting, open **Apps → Scripture Overlay**.
7. For the listing: Privacy `/privacy`, Terms `/terms`, Support `/support`, Docs `/docs`. Pricing: **Free**.

## 5. Test before Sunday (important)

Camera Mode has broken after some Zoom updates. Test on the exact Zoom versions your churches use:

- [ ] Windows and Mac, latest Zoom desktop app: verse appears on video, Next/Hide work
- [ ] Bilingual (English + 中文) is readable in **gallery view** on a phone
- [ ] Uploaded image arrives on camera (it travels in Zoom's message channel; keep it small)
- [ ] Turning video off and on brings the overlay back
- [ ] Mirror note: text looks reversed to the host only

## Project layout

```
server.js            Express server: Zoom context check, OAuth install, Bible API proxy, pages
lib/bible.js         API.Bible client, caching, sample data
lib/zoomContext.js   Decrypts Zoom's x-zoom-app-context header (from Team Scoreboard)
public/entry.html    Home URL page; picks panel or overlay from Zoom's running context
public/panel.html    Host panel                 (js/panel.js)
public/overlay.html  Camera overlay             (js/overlay.js)
public/js/common.js  Languages, Zoom SDK, messages, the overlay renderer
public/js/books.js   66 books in EN/ES/繁/简 and the reference parser
public/*.html        docs, privacy, terms, support, installed
test/smoke.js        Automated checks
```

## Next (from the plan)

- Run the camera from a second computer (a tech volunteer controls the pastor's overlay)
- Verse search by keyword
- Quick "verse of the day"
- DeDao website: apps page, version requests form, Zeffy receipts already automatic
