(() => {
  'use strict';
  const ui = window.NightfallUI;
  const canvas = ui.canvas;
  const urls = [];
  let failed = false;
  function fail(message) {
    if (failed) return;
    failed = true;
    console.error(message);
    ui.error(message);
  }
  function release() {
    while (urls.length) URL.revokeObjectURL(urls.pop());
  }
  const loadScript = src => new Promise((ok, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = ok;
    script.onerror = () => reject(new Error('Could not load the Unity player. Check your connection and try again.'));
    document.head.appendChild(script);
  });

  // Independent gzip members work on GitHub Pages without Content-Encoding
  // overrides. A failed transfer retries only the affected chunk.
  async function getPart(item, received) {
    let lastError;
    for (let attempt = 0; attempt < 3; attempt++) {
      const abort = new AbortController();
      let timer;
      const arm = () => {
        clearTimeout(timer);
        timer = setTimeout(() => abort.abort(), 45000);
      };
      try {
        arm();
        const response = await fetch(item.url, {signal: abort.signal, cache: attempt ? 'reload' : 'default'});
        if (!response.ok || !response.body) throw new Error('HTTP ' + response.status);
        let count = 0;
        const meter = new TransformStream({
          transform(bytes, out) {
            arm();
            count += bytes.byteLength;
            received(count);
            out.enqueue(bytes);
          }
        });
        const stream = response.body.pipeThrough(meter).pipeThrough(new DecompressionStream('gzip'));
        const block = await new Response(stream).blob();
        if (block.size !== item.raw) throw new Error('Incomplete file');
        return block;
      } catch (error) {
        lastError = error;
        if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 600 * (attempt + 1)));
      } finally {
        clearTimeout(timer);
      }
    }
    console.error(item.url, lastError);
    throw new Error('A game file could not be loaded. Check your connection and retry.');
  }
  async function download(files) {
    const all = Object.values(files).flatMap(f => f.parts);
    const total = all.reduce((n, p) => n + p.bytes, 0);
    let next = 0, loaded = 0, last = -1;
    async function worker() {
      while (next < all.length && !failed) {
        const part = all[next++];
        let high = 0;
        part.contents = await getPart(part, bytes => {
          const value = Math.min(part.bytes, Math.max(high, bytes));
          loaded += value - high;
          high = value;
          if (Math.floor(loaded / 200000) === last) return;
          last = Math.floor(loaded / 200000);
          ui.progress(.84 * loaded / total, 'Loading ' + Math.floor(loaded / 1e6) + ' / ' + Math.ceil(total / 1e6) + ' MB');
        });
      }
    }
    await Promise.all(Array.from({length: 4}, worker));
    const cfg = {};
    for (const [name, file] of Object.entries(files)) {
      const blob = new Blob(file.parts.map(p => p.contents), {type: file.mime});
      cfg[name] = URL.createObjectURL(blob);
      urls.push(cfg[name]);
      for (const part of file.parts) delete part.contents;
    }
    return cfg;
  }

  // Width of the drawing buffer. 1600 stays the default. Open the page with
  // ?res=1280 for slow GPUs or ?res=2240 for sharp high-DPI displays. The
  // choice is remembered; ?res=1600 restores the default.
  function renderWidth() {
    const asked = Number(new URLSearchParams(location.search).get('res'));
    try {
      if (asked >= 960 && asked <= 2880) localStorage.setItem('nightfall.res', String(asked));
      const kept = Number(localStorage.getItem('nightfall.res'));
      return kept >= 960 && kept <= 2880 ? kept : 1600;
    } catch { return asked >= 960 && asked <= 2880 ? asked : 1600; }
  }

  ui.onStart(async () => {
    try {
      if (typeof WebAssembly !== 'object' || !document.createElement('canvas').getContext('webgl2')) {
        throw new Error('WebGL 2 is unavailable. Enable graphics acceleration or try a current desktop browser.');
      }
      if (typeof DecompressionStream !== 'function') {
        throw new Error('Please update your browser to use compressed game downloads.');
      }
      ui.progress(0, 'Connecting');
      const manifest = await fetch('build.json', {cache:'no-cache'});
      if (!manifest.ok) throw new Error('The game build is unavailable. Please try again shortly.');
      const build = await manifest.json();
      const [binary] = await Promise.all([download(build.files), loadScript(build.loader)]);
      ui.progress(.84, 'Starting engine');
      const firstFrame = new Promise(resolve => window.addEventListener('nightfall:frame', resolve, {once:true}));
      const cfg = {
        ...binary, frameworkUrl: build.framework, streamingAssetsUrl:'StreamingAssets',
        productVersion: build.version, productName:'Nightfall', companyName:'Scarlet District',
        devicePixelRatio: Math.max(.5, Math.min(window.devicePixelRatio || 1, renderWidth() / Math.max(1, canvas.clientWidth))),
        showBanner(message, type) {
          if (type === 'error') {
            console.error(message);
            fail('The game could not start. Close other graphics-heavy tabs and reload.');
          } else console.warn(message);
        }
      };
      const player = await createUnityInstance(canvas, cfg, p =>
        ui.progress(.84 + Math.min(1, p) * .15, p < .65 ? 'Starting engine' : 'Preparing district'));
      if (failed) return;
      await Promise.race([firstFrame, new Promise((_, reject) => setTimeout(() =>
        reject(new Error('The district took too long to start. Try again in a fresh tab.')), 90000))]);
      if (failed) return;
      ui.ready();
      canvas.focus({preventScroll:true});
      // Pause Unity input on browser blur. The game also pauses the mission.
      canvas.addEventListener('contextmenu', e => e.preventDefault());
      canvas.addEventListener('pointerdown', () => canvas.focus({preventScroll:true}));
    } catch (error) {
      console.error(error);
      fail(error instanceof Error ? error.message : 'The game could not start. Please reload and try again.');
    } finally { release(); }
  });
})();
