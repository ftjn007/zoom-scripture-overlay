// Picks the view from where Zoom opened the app:
//   inCamera -> overlay (drawn on the host's video)
//   anything else -> the host panel
(async function () {
  const token = document.querySelector('meta[name="so-session"]').content;
  const dev = document.querySelector('meta[name="so-dev"]').content === '1';
  const query = new URLSearchParams(location.search);
  let view = null;
  if (window.zoomSdk) {
    try {
      const cfg = await zoomSdk.config({ version: '0.16', capabilities: ['getRunningContext'] });
      view = cfg.runningContext === 'inCamera' ? 'overlay' : 'panel';
    } catch (e) {
      if (!dev) {
        document.querySelector('.loading').textContent = 'Please open this app from inside Zoom. 請在 Zoom 中開啟本應用。';
        return;
      }
    }
  }
  if (!view) view = query.get('view') === 'overlay' ? 'overlay' : 'panel';
  if (!token && view !== 'overlay') {
    document.querySelector('.loading').textContent = 'Please open this app from inside Zoom. 請在 Zoom 中開啟本應用。';
    return;
  }
  location.replace(`/${view}.html#t=${encodeURIComponent(token)}${dev ? '&dev=1' : ''}`);
})();
