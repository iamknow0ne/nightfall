(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const canvas = byId('unity-canvas'), splash = byId('splash');
  const play = byId('play'), help = byId('help'), controls = byId('controls');
  const loading = byId('loading'), meter = byId('progress'), status = byId('status');
  const fullscreen = byId('fullscreen'), screen = document.body.dataset;
  let start, hideTimer, noticeTimer;

  function progress(value, label) {
    if (screen.state !== 'loading') return;
    meter.value = Math.max(0, Math.min(1, Number(value) || 0));
    byId('percent').textContent = Math.floor(meter.value * 100) + '%';
    status.textContent = label || (meter.value >= 1 ? 'Starting game' : 'Loading');
    // Avoid announcing hundreds of small download updates to screen readers.
    const milestone = status.textContent.replace(/\s+\d+.*$/, '') + ' ' + Math.floor(meter.value * 10) * 10 + '%';
    const announcement = byId('announcement');
    if (announcement.textContent !== milestone) announcement.textContent = milestone;
  }

  function error(message) {
    screen.state = 'error';
    if (controls.open) controls.close();
    splash.hidden = false;
    loading.hidden = true;
    byId('error').textContent = String(message || 'The game could not start. Reload to try again.');
    play.querySelector('span').textContent = 'Reload';
    play.hidden = false;
    play.focus({preventScroll:true});
  }

  function ready() {
    if (screen.state !== 'loading') return;
    if (controls.open) controls.close();
    screen.state = 'playing';
    splash.hidden = true;
    canvas.focus({preventScroll:true});
  }

  function launch() {
    if (screen.state === 'error') return location.reload();
    if (screen.state !== 'title') return;
    if (!start) return error('The game loader is unavailable. Reload to try again.');
    screen.state = 'loading';
    play.hidden = true;
    loading.hidden = false;
    progress(0);
    // Keep the first call on the user gesture for browser audio and input.
    try { Promise.resolve(start()).catch(error); }
    catch (exception) { error(exception); }
  }

  // Unity reads physical key positions, so WASD sits in the same place on every
  // keyboard. The printed letters differ. Ask the browser for them, and where it
  // cannot answer, learn from the keys that are pressed.
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const codes = [...letters].map(c => 'Key' + c).concat('Comma', 'Period');
  const layouts = {
    qwerty: {KeyA:'A', KeyQ:'Q', KeyW:'W', KeyZ:'Z', KeyM:'M', KeyY:'Y', Comma:',', Period:'.'},
    azerty: {KeyA:'Q', KeyQ:'A', KeyW:'Z', KeyZ:'W', KeyM:',', KeyY:'Y', Comma:';', Period:':'},
    qwertz: {KeyA:'A', KeyQ:'Q', KeyW:'W', KeyZ:'Y', KeyM:'M', KeyY:'Z', Comma:',', Period:'.'}
  };
  const labels = {};
  codes.forEach((code, i) => labels[code] = (letters + ',.')[i]);
  function relabel() {
    for (const cap of document.querySelectorAll('kbd[data-keys]'))
      cap.textContent = [...cap.dataset.keys].map(c => c === ' ' ? c : labels['Key' + c]).join('');
  }
  function learn(code, key) {
    const label = key && key.length === 1 ? key.toUpperCase() : '';
    if (!(code in labels) || labels[code] === label || !/^[A-Z0-9,.;:!'\/-]$/.test(label)) return;
    if ('KeyA KeyQ KeyW KeyZ KeyY'.includes(code)) {
      const match = Object.values(layouts).find(map => map[code] === label);
      if (match) Object.assign(labels, match);
    }
    labels[code] = label;
    relabel();
  }
  if (/^fr(-(FR|BE))?$/i.test(navigator.language || '')) Object.assign(labels, layouts.azerty);
  if (navigator.keyboard && navigator.keyboard.getLayoutMap)
    navigator.keyboard.getLayoutMap().then(map => { for (const code of codes) learn(code, map.get(code)); }).catch(() => {});
  document.addEventListener('keydown', event => {
    if (!event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey) learn(event.code, event.key);
  }, true);

  // Width of the drawing buffer. Automatic is 1600, or 1280 on a phone. The
  // choice belongs to this device, so it is kept apart from the save.
  const coarse = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches;
  const valid = n => n >= 960 && n <= 2880 ? n : 0;
  let player, chosen = 0, automatic = coarse ? 1280 : 1600;
  try {
    const asked = new URLSearchParams(location.search).get('res');
    if (asked === 'auto') localStorage.removeItem('nightfall.res');
    else if (valid(Number(asked))) localStorage.setItem('nightfall.res', asked);
    chosen = valid(Number(asked)) || valid(Number(localStorage.getItem('nightfall.res')));
  } catch {}
  const ratio = () => Math.max(.5, Math.min(window.devicePixelRatio || 1, (chosen || automatic) / Math.max(1, canvas.clientWidth)));
  // Unity reads this ratio every frame. Keep the buffer at the chosen width
  // when the window is resized or enters fullscreen.
  function fit() { if (player) player.Module.devicePixelRatio = ratio(); }
  new ResizeObserver(fit).observe(canvas);
  addEventListener('resize', fit);
  // 0 is automatic, -1 lets the game step automatic down, -2 only asks.
  function width(value) {
    if (value === -1) automatic = Math.min(automatic, 1280);
    else if (value >= 0) {
      chosen = valid(value);
      try {
        if (chosen) localStorage.setItem('nightfall.res', String(chosen));
        else localStorage.removeItem('nightfall.res');
      } catch {}
    }
    fit();
    return chosen;
  }

  // Display refresh rate, for the frame rate limit. Take the quickest frames,
  // because a busy page only ever makes them longer.
  let refresh = 60;
  (function measure() {
    const gaps = [];
    let last = 0;
    requestAnimationFrame(function tick(now) {
      if (last) gaps.push(now - last);
      last = now;
      if (gaps.length < 50) return requestAnimationFrame(tick);
      const rate = 1000 / gaps.sort((a, b) => a - b)[10];
      refresh = [60, 75, 90, 100, 120, 144, 165, 240].reduce((a, b) => Math.abs(b - rate) < Math.abs(a - rate) ? b : a);
    });
  })();

  // Save files. The picker answers later, so the game collects the text.
  let picked = null;
  function pickSave() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.addEventListener('change', async () => {
      const file = input.files[0];
      try { picked = file && file.size < 65536 ? await file.text() : '-'; } catch { picked = '-'; }
      canvas.focus({preventScroll:true});
    });
    input.click();
  }
  function takeSave() { const text = picked; picked = null; return text; }

  function credits() {
    byId('credits').showModal();
  }

  // Controllers. With several connected, the one used last is read.
  let padIndex = -1;
  function currentPad() {
    let list = [];
    try { list = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(p => p && p.connected !== false); } catch {}
    const live = list.find(p => p.buttons.some(b => b.pressed) || p.axes.slice(0, 4).some(a => Math.abs(a) > .5 && Math.abs(a) <= 1));
    if (live) padIndex = live.index;
    return list.find(p => p.index === padIndex) || list[0];
  }
  // Fills 4 axes and 20 buttons. Returns 0 none, 1 Xbox and others, 2 PlayStation, 3 Switch.
  function pad(out) {
    out.fill(0);
    const p = currentPad();
    if (!p) return 0;
    for (let i = 0; i < 4; i++) out[i] = Math.max(-1, Math.min(1, p.axes[i] || 0));
    for (let i = 0; i < Math.min(20, p.buttons.length); i++) out[4 + i] = p.buttons[i].pressed ? 1 : p.buttons[i].value;
    // Pads outside the standard mapping report the directional pad as one axis.
    if (p.mapping !== 'standard' && p.axes.length > 9 && Math.abs(p.axes[9]) <= 1.05) {
      const way = Math.round((p.axes[9] + 1) * 3.5);
      if ([7, 0, 1].includes(way)) out[16] = 1;
      if ([3, 4, 5].includes(way)) out[17] = 1;
      if ([5, 6, 7].includes(way)) out[18] = 1;
      if ([1, 2, 3].includes(way)) out[19] = 1;
    }
    if (/054c|playstation|dualshock|dualsense|wireless controller/i.test(p.id) && !/xbox/i.test(p.id)) return 2;
    return /057e|nintendo|switch|joy-con/i.test(p.id) ? 3 : 1;
  }
  const padName = () => ((currentPad() || {}).id || '').replace(/\s*\(.*$/, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').trim() || 'Controller';
  function rumble(power, ms) {
    const p = currentPad(), motor = p && p.vibrationActuator;
    if (motor && motor.playEffect) motor.playEffect('dual-rumble', {duration: ms, strongMagnitude: power, weakMagnitude: power * .6}).catch(() => {});
    else if (coarse && navigator.vibrate) navigator.vibrate(Math.round(ms * power));
  }

  // Free mouse look. The browser only grants the pointer on a click or a key,
  // and may refuse, so ask once for each of those while the game wants it.
  let wantPointer = false, travel = 0;
  const heldPointer = () => document.pointerLockElement === canvas;
  function askPointer() {
    if (!wantPointer || heldPointer() || !canvas.requestPointerLock) return;
    try { Promise.resolve(canvas.requestPointerLock()).catch(() => {}); } catch {}
  }
  function pointer(want) {
    if (want === wantPointer) return;
    wantPointer = want;
    travel = 0;
    if (want) { if (navigator.userActivation && navigator.userActivation.isActive) askPointer(); }
    else if (heldPointer()) document.exitPointerLock();
  }
  canvas.addEventListener('mousedown', askPointer);
  canvas.addEventListener('keydown', event => { if (event.key !== 'Escape' && !event.repeat) askPointer(); });
  document.addEventListener('mousemove', event => { if (heldPointer()) travel += event.movementX || 0; });
  function look() { const moved = travel; travel = 0; return moved; }

  let left = false;
  const canFill = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  // Bits: in fullscreen, fullscreen allowed, touch screen, fullscreen just left, pointer held.
  function state() {
    const bits = (isFull() ? 1 : 0) | (canFill ? 2 : 0) | (coarse ? 4 : 0) | (left ? 8 : 0) | (heldPointer() ? 16 : 0);
    left = false;
    return bits;
  }

  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  function reflectFullscreen() {
    // Escape normally leaves fullscreen before the game hears it. Where the
    // browser allows, keep a short press for pausing and a long one for leaving.
    if (isFull()) navigator.keyboard && navigator.keyboard.lock && navigator.keyboard.lock(['Escape']).catch(() => {});
    else left = true;
    fullscreen.dataset.active = String(isFull());
    fullscreen.title = isFull() ? 'Exit fullscreen' : 'Enter fullscreen';
    fullscreen.setAttribute('aria-label', fullscreen.title);
  }
  async function toggleFullscreen() {
    const root = document.documentElement;
    try {
      if (isFull()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    } catch {
      byId('notice').textContent = 'Fullscreen is unavailable in this browser window.';
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => byId('notice').textContent = '', 3200);
    }
    if (screen.state === 'playing') canvas.focus({preventScroll:true});
  }

  window.NightfallUI = Object.freeze({
    canvas, onStart(callback) { start = callback; }, progress, ready, error, toggleFullscreen,
    attach(instance) { player = instance; fit(); }, ratio, width, state, pickSave, takeSave, credits, pad, padName, rumble, pointer, look,
    keys: () => codes.map(code => labels[code]).join(''), refresh: () => refresh
  });
  relabel();

  play.addEventListener('click', launch);
  help.addEventListener('click', () => controls.showModal());
  byId('show-credits').addEventListener('click', () => { controls.close(); credits(); });
  for (const box of [controls, byId('credits')]) {
    box.addEventListener('click', event => {
      if (event.target !== box) return;
      const rect = box.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) box.close();
    });
    box.addEventListener('close', () => { if (screen.state === 'playing') canvas.focus({preventScroll:true}); });
  }
  document.addEventListener('keydown', event => {
    if (screen.state === 'playing' || controls.open || event.defaultPrevented ||
        event.target instanceof HTMLButtonElement || event.repeat ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.key === 'Enter' && !play.hidden) {
      event.preventDefault();
      launch();
    }
  });

  // A controller can start the game too.
  addEventListener('gamepadconnected', function poll() {
    if (screen.state !== 'title') return;
    const p = currentPad();
    if (p && !controls.open && !byId('credits').open && (p.buttons[0].pressed || (p.buttons[9] && p.buttons[9].pressed))) return launch();
    requestAnimationFrame(poll);
  });

  fullscreen.hidden = !canFill;
  fullscreen.addEventListener('click', toggleFullscreen);
  for (const event of ['fullscreenchange','webkitfullscreenchange'])
    document.addEventListener(event, reflectFullscreen);

  // The HUD occupies both top corners. Reveal the browser control at the
  // center edge only, without an invisible hit area over the game.
  document.addEventListener('pointermove', ({clientX,clientY,pointerType}) => {
    // Only from the very edge, and never under a fingertip: the game's own tabs are just below.
    if (screen.state !== 'playing' || fullscreen.hidden || pointerType === 'touch') return;
    const show = clientY < (fullscreen.hasAttribute('data-show') ? 40 : 10) && Math.abs(clientX - innerWidth / 2) < 70;
    if (!show && !fullscreen.hasAttribute('data-show')) return;
    clearTimeout(hideTimer);
    if (!show) return fullscreen.removeAttribute('data-show');
    fullscreen.dataset.show = 'true';
    hideTimer = setTimeout(() => fullscreen.removeAttribute('data-show'), 2300);
  }, {passive:true});

  // Sparse streaks at the same angle as the rain in the character art.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (let i = 0; i < 50; i++) {
      const spark = i >= 37, particle = document.createElement(spark ? 'b' : 'i');
      const duration = spark ? 4 + i % 4 : .62 + .07 * (i % 7);
      particle.style.cssText = 'left:' + (i*37.31%113) + '%;top:' + (spark ? 42+i*17%62 : 0) +
        '%;animation-duration:' + duration + 's;animation-delay:-' + (i*.713%duration) + 's';
      byId('weather').append(particle);
    }
  }
})();
