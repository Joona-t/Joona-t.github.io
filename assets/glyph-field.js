/* Glyph field for lovespark.love: ported from forge-notebook/index.html (itself from the Glyph Grid Studio site).
 * Shown in basalt and parchment only (CSS decides: #glyphField is display:none elsewhere). Differences from the
 * notebook copy: it re-tints on the html class (this site's themes), and it fully pauses while hidden. */
/* Glyph field — the page background, drawn the way the studio draws.
 *
 * A fixed canvas behind the page holds a character grid of vertical-hatching
 * glyphs (strokes only, no dots). Each cell samples a slowly drifting value-noise field (stretched
 * vertically so it reads as strands of ink), adds a 4x4 Bayer threshold, and
 * picks a glyph from a density ramp: the same signal → dither → ramp pipeline
 * as the app, at ~12 fps (timer-paced rAF so the browser wakes 12x/s, not 60-120x/s).
 *
 *   - Glyphs are pre-rendered once into an atlas (one sprite per ramp step,
 *     in the theme's ink), so a frame is drawImage calls, never fillText.
 *   - Only cells whose glyph changed are repainted.
 *   - The field thins out behind the centre text column so copy stays clean.
 *   - Paused when the tab is hidden; one still frame under
 *     prefers-reduced-motion (no drift, no parallax).
 *   - Ink and strength come from CSS (--field-ink, --field-alpha), so the
 *     three themes tint it; a data-theme change re-tints the atlas.
 */
(function () {
  'use strict';
  const canvas = document.getElementById('glyphField');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const RAMP = [' ', '╷', '┆', '╎', '¦', '│', '┃', '║'];   // strokes only, faintest first: hatching, never dots
  const CELL_W = 9, CELL_H = 15, FONT_PX = 13;      // CSS px
  const FPS = 12;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let dpr = 1, W = 0, H = 0, cols = 0, rows = 0;
  let atlas = null, prev = null, colMask = null, colX = null, colX1 = null, colX2 = null;
  const atlasCache = {};
  let currentInk = '#5e3a24', paintedInk = '', needsResize = false;
  let sliceRaf = 0, sliceRow = 0, sliceNow = 0;
  const t0 = performance.now();
  let lastFrame = 0, raf = 0, timer = 0, scrollY = window.scrollY;

  // ---- smoothstep helper (value noise is inlined with hoisted Y lattice inside drawRows) ----
  function smooth(e0, e1, x) {
    const k = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return k * k * (3 - 2 * k);
  }

  // ---- atlas: one sprite per ramp glyph, cached per ink & cell size --------
  // Strength (--field-alpha) is applied via CSS opacity on #glyphField.on, so
  // switching themes only needs a single GPU source-in fillRect on the existing
  // canvas instead of repainting ~19,000 cells synchronously during the wipe.
  function buildAtlas(ink) {
    currentInk = ink || (getComputedStyle(document.documentElement).getPropertyValue('--field-ink').trim() || '#5e3a24');
    const cw = Math.ceil(CELL_W * dpr), ch = Math.ceil(CELL_H * dpr);
    const key = `${currentInk}|${cw}x${ch}`;
    if (atlasCache[key]) { atlas = atlasCache[key]; return; }
    const c = document.createElement('canvas');
    c.width = cw * RAMP.length; c.height = ch;
    const a = c.getContext('2d');
    a.font = `${FONT_PX * dpr}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
    a.textAlign = 'center'; a.textBaseline = 'middle';
    a.fillStyle = currentInk;
    for (let i = 1; i < RAMP.length; i++) {
      a.globalAlpha = 0.55 + 0.45 * i / (RAMP.length - 1);   // denser glyphs carry a touch more ink
      a.fillText(RAMP[i], i * cw + cw / 2, ch / 2);
    }
    atlas = atlasCache[key] = c;
  }

  function reTint(ink) {
    if (!canvas.width || !canvas.height || paintedInk === ink) return;
    ctx.save();
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    paintedInk = ink;
  }

  function cancelSlice() {
    if (sliceRaf) { cancelAnimationFrame(sliceRaf); sliceRaf = 0; }
    sliceRow = 0;
  }

  function resize() {
    cancelSlice();
    needsResize = false;
    // Desktop pages render under CSS zoom (styles.css): the window is 1/z layout px wide, and each layout px covers
    // z screen px, so the canvas is sized in layout px and its backing store in screen px.
    const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    dpr = Math.min(window.devicePixelRatio || 1, 2) * z;
    W = (document.documentElement.clientWidth || window.innerWidth) / z;
    H = window.innerHeight / z;   // clientWidth: excludes a classic scrollbar
    const cw0 = Math.ceil(W * dpr), ch0 = Math.ceil(H * dpr);
    const resized = canvas.width !== cw0 || canvas.height !== ch0;
    // Reallocating a full-screen canvas is the expensive part: only do it when the size really changed.
    if (resized) { canvas.width = cw0; canvas.height = ch0; prev = null; }
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    cols = Math.ceil(W / CELL_W) + 1; rows = Math.ceil(H / CELL_H) + 1;
    // Precompute column mask & pixel x once per resize instead of 80x per column every frame.
    const half = Math.min(530, W * 0.5), cx = W / 2, floor = W < 760 ? 0.5 : 0.32;
    colMask = new Float32Array(cols);
    colX = new Int32Array(cols);
    colX1 = new Float32Array(cols);
    colX2 = new Float32Array(cols);
    for (let c = 0; c < cols; c++) {
      const px = c * CELL_W;
      colMask[c] = floor + (1 - floor) * smooth(half * 0.55, half * 1.08, Math.abs(px + CELL_W / 2 - cx));
      colX[c] = Math.round(px * dpr);
      colX1[c] = c * 0.11;
      colX2[c] = c * 0.31;
    }
    buildAtlas();
  }

  function drawRows(now, r0, r1, full) {
    const still = reduce.matches;
    const t = still ? 0 : (now - t0) / 1000;
    const drift = still ? 0 : scrollY * 0.12 / CELL_H;     // gentle parallax, in rows
    const cw = Math.ceil(CELL_W * dpr), ch = Math.ceil(CELL_H * dpr);
    const top = Math.floor(drift), frac = drift - top;
    const rampLen = RAMP.length;
    const tx1 = t * 0.06, ty1 = t * 0.09, tx2 = t * 0.04, ty2 = t * 0.05;
    for (let r = r0; r < r1; r++) {
      const gy = r + top, y = Math.round(r * CELL_H * dpr), rowOff = r * cols, bRow = (gy & 3) * 4;
      const fy = gy + frac;
      // Hoist row-invariant Y lattice coordinates out of the inner column loop (identical math, ~40% less work).
      const ny1 = fy * 0.022 - ty1, yi1 = Math.floor(ny1), yf1 = ny1 - yi1, v1 = yf1 * yf1 * (3 - 2 * yf1);
      const ny2 = fy * 0.07 + ty2, yi2 = Math.floor(ny2), yf2 = ny2 - yi2, v2 = yf2 * yf2 * (3 - 2 * yf2);
      const y1a = (yi1 * 668265263) | 0, y1b = ((yi1 + 1) * 668265263) | 0;
      const y2a = (yi2 * 668265263) | 0, y2b = ((yi2 + 1) * 668265263) | 0;
      for (let c = 0; c < cols; c++) {
        const nx1 = colX1[c] + tx1, xi1 = Math.floor(nx1), xf1 = nx1 - xi1, u1 = xf1 * xf1 * (3 - 2 * xf1);
        const x1a = (xi1 * 374761393) | 0, x1b = ((xi1 + 1) * 374761393) | 0;
        const h1a = Math.imul((x1a + y1a) ^ ((x1a + y1a) >>> 13), 1274126177);
        const h1b = Math.imul((x1b + y1a) ^ ((x1b + y1a) >>> 13), 1274126177);
        const h1c = Math.imul((x1a + y1b) ^ ((x1a + y1b) >>> 13), 1274126177);
        const h1d = Math.imul((x1b + y1b) ^ ((x1b + y1b) >>> 13), 1274126177);
        const a1 = ((h1a ^ (h1a >>> 16)) >>> 0) / 4294967295;
        const b1 = ((h1b ^ (h1b >>> 16)) >>> 0) / 4294967295;
        const c1 = ((h1c ^ (h1c >>> 16)) >>> 0) / 4294967295;
        const d1 = ((h1d ^ (h1d >>> 16)) >>> 0) / 4294967295;
        const n1 = a1 + (b1 - a1) * u1 + (c1 - a1) * v1 + (a1 - b1 - c1 + d1) * u1 * v1;

        const nx2 = colX2[c] - tx2, xi2 = Math.floor(nx2), xf2 = nx2 - xi2, u2 = xf2 * xf2 * (3 - 2 * xf2);
        const x2a = (xi2 * 374761393) | 0, x2b = ((xi2 + 1) * 374761393) | 0;
        const h2a = Math.imul((x2a + y2a) ^ ((x2a + y2a) >>> 13), 1274126177);
        const h2b = Math.imul((x2b + y2a) ^ ((x2b + y2a) >>> 13), 1274126177);
        const h2c = Math.imul((x2a + y2b) ^ ((x2a + y2b) >>> 13), 1274126177);
        const h2d = Math.imul((x2b + y2b) ^ ((x2b + y2b) >>> 13), 1274126177);
        const a2 = ((h2a ^ (h2a >>> 16)) >>> 0) / 4294967295;
        const b2 = ((h2b ^ (h2b >>> 16)) >>> 0) / 4294967295;
        const c2 = ((h2c ^ (h2c >>> 16)) >>> 0) / 4294967295;
        const d2 = ((h2d ^ (h2d >>> 16)) >>> 0) / 4294967295;
        const n2 = a2 + (b2 - a2) * u2 + (c2 - a2) * v2 + (a2 - b2 - c2 + d2) * u2 * v2;

        let s = (0.65 * n1 + 0.35 * n2) * colMask[c];
        s = s * 1.45 - 0.02 + (BAYER[bRow + (c & 3)] / 16 - 0.5) * 0.22;
        const g = Math.max(0, Math.min(rampLen - 1, Math.floor(s * rampLen)));
        const i = rowOff + c;
        if (g === prev[i]) continue;
        prev[i] = g;
        const x = colX[c];
        if (!full) ctx.clearRect(x, y, cw, ch);
        if (g) ctx.drawImage(atlas, g * cw, 0, cw, ch, x, y, cw, ch);
      }
    }
  }

  function draw(now) {
    const n = cols * rows, full = !prev || prev.length !== n;
    if (full) { prev = new Uint8Array(n).fill(255); ctx.clearRect(0, 0, canvas.width, canvas.height); }
    drawRows(now, 0, rows, full);
    paintedInk = currentInk;
  }

  // Spread the initial full-screen paint across 4 short rAF slices (~8 ms each) while the
  // canvas is still opacity: 0, eliminating the ~50 ms long task on page load.
  function drawInitialChunked() {
    cancelSlice();
    if (!on) return;
    if (needsResize || !colMask) resize();
    const n = cols * rows;
    prev = new Uint8Array(n).fill(255);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    sliceNow = performance.now();
    sliceRow = 0;
    const step = Math.max(12, Math.ceil(rows / 4));
    function tick() {
      sliceRaf = 0;
      if (!on) { prev = null; return; }
      const end = Math.min(rows, sliceRow + step);
      drawRows(sliceNow, sliceRow, end, true);
      sliceRow = end;
      if (sliceRow < rows) {
        sliceRaf = requestAnimationFrame(tick);
      } else {
        paintedInk = currentInk;
        canvas.classList.add('on');
        scheduleLoop();
      }
    }
    sliceRaf = requestAnimationFrame(tick);
  }

  let on = true;   // false while the theme hides the canvas: no drawing, no animation frames
  let themeKey = '';
  // What the field looks like in the current theme. Theme switches also add and remove helper classes on <html>
  // (the wipe's is-theme-wipe): those must not trigger any work. 2026-11-12: each switch caused 4 class changes and
  // up to 3 full-canvas reallocations, two of them at the start and end of the View Transition wipe (the glitch).
  function readTheme() {
    const cs = getComputedStyle(document.documentElement);
    on = getComputedStyle(canvas).display !== 'none';
    const ink = cs.getPropertyValue('--field-ink').trim() || '#5e3a24';
    const alpha = cs.getPropertyValue('--field-alpha').trim();
    return { key: `${on}|${ink}|${alpha}`, ink: ink };
  }
  function refreshOn() { themeKey = readTheme().key; }

  function stopLoop() {
    if (timer) { clearTimeout(timer); timer = 0; }
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  function loop(now) {
    raf = 0;
    if (!on || document.hidden || reduce.matches) return;
    if (!document.documentElement.classList.contains('is-theme-wipe')) {
      lastFrame = now;
      draw(now);
    }
    scheduleLoop();
  }
  function scheduleLoop() {
    if (!on || reduce.matches || document.hidden || raf || timer) return;
    const wait = Math.max(16, Math.round(1000 / FPS - (performance.now() - lastFrame)));
    timer = setTimeout(function () {
      timer = 0;
      if (on && !reduce.matches && !document.hidden && !raf) raf = requestAnimationFrame(loop);
    }, wait);
  }
  function start() {
    cancelSlice();
    stopLoop();
    if (!on) return;
    if (needsResize || !colMask) resize();
    lastFrame = performance.now();
    draw(lastFrame);
    canvas.classList.add('on');
    scheduleLoop();
  }

  refreshOn();
  // Wait 2 rAFs so Chromium commits Frame 1 (FCP/LCP hero) before allocating & filling the background canvas.
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      if (on) drawInitialChunked();
      else canvas.classList.add('on');
    });
  });

  let rt = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      if (!on) { needsResize = true; return; }
      resize(); start();
    }, 120);
  });
  window.addEventListener('scroll', function () {
    scrollY = window.scrollY;
    if (on && !reduce.matches && !document.hidden && !raf && !sliceRaf && prev) {
      if (timer) { clearTimeout(timer); timer = 0; }
      raf = requestAnimationFrame(loop);
    }
  }, { passive: true });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stopLoop();
    else start();
  });
  if (reduce.addEventListener) reduce.addEventListener('change', start);
  new MutationObserver(function () {
    const t = readTheme();
    if (t.key === themeKey) return;        // a helper class, not a theme change: nothing to do
    themeKey = t.key;
    if (!on) { cancelSlice(); stopLoop(); return; }    // hidden in this theme: stop immediately
    if (sliceRaf || needsResize || !colMask || !prev || prev.length !== cols * rows) {
      cancelSlice();
      prev = null;
      resize();
      start();
      return;
    }
    buildAtlas(t.ink);                     // cached 7-glyph sprite strip for future incremental ticks
    reTint(t.ink);                         // re-tint existing canvas in 1 GPU compositing op
    canvas.classList.add('on');
    scheduleLoop();
  })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
})();
