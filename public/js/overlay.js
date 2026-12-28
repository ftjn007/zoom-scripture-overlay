// The camera copy: Zoom runs this page inside the host's video (Camera Mode).
// It draws nothing on its own; it shows whatever state the host panel sends.
(async function () {
  const stage = document.getElementById('stage');
  let state = null;
  SO.render(stage, {}); // show the app name and credit right away

  SO.listen((d) => {
    if (d.type === 'so-state' && d.state) {
      // The image travels only when it changes, to keep messages small.
      const image = d.state.extras && d.state.extras.image === '__same__' && state && state.extras ? state.extras.image : undefined;
      state = d.state;
      if (image !== undefined) state.extras.image = image;
      SO.render(stage, state);
      SO.post({ type: 'so-shown', id: d.id || null });
    }
  });
  const askForState = () => SO.post({ type: 'so-need-state' });

  const cfg = await SO.zoomConfig();
  if (!cfg || cfg.runningContext !== 'inCamera') {
    // Browser preview (dev): just ask the panel tab for the current state.
    askForState();
    return;
  }

  // Inside Zoom's camera: draw your own video first, then this page on top of it.
  const width = (cfg.media && cfg.media.renderTarget && cfg.media.renderTarget.width) || 1280;
  const height = (cfg.media && cfg.media.renderTarget && cfg.media.renderTarget.height) || 720;
  async function draw(attempt = 1) {
    try {
      const user = await zoomSdk.getUserContext();
      await zoomSdk.drawParticipant({ participantUUID: user.participantUUID, x: 0, y: 0, width, height, zIndex: 1 });
      // Zoom requires the webview id 'camera' for the app's own page in Camera Mode.
      await zoomSdk.drawWebView({ webviewId: 'camera', x: 0, y: 0, width, height, zIndex: 2 });
      SO.post({ type: 'so-camera-status', ok: true });
    } catch (e) {
      console.error('Camera drawing failed (attempt ' + attempt + ')', e);
      if (attempt < 4) setTimeout(() => draw(attempt + 1), 800 * attempt);
      else SO.post({ type: 'so-camera-status', ok: false, error: String((e && e.message) || e) });
    }
  }
  draw();
  askForState();
  const retry = setInterval(() => (state ? clearInterval(retry) : askForState()), 1000);
})();
