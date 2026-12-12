/* Glyph field for lovespark.love: ported from forge-notebook/index.html (itself from the Glyph Grid Studio site).
 * Shown in basalt and parchment only (CSS decides: #glyphField is display:none elsewhere). Differences from the
 * notebook copy: it re-tints on the html class (this site's themes), and it fully pauses while hidden. */
/* Glyph field — the page background, drawn the way the studio draws.
 *
 * A fixed canvas behind the page holds a character grid of vertical-hatching
 * glyphs (strokes only, no dots). Each cell samples a slowly drifting value-noise field (stretched
 * vertically so it reads as strands of ink), adds a 4x4 Bayer threshold, and
 * picks a glyph from a density ramp: the same signal → dither → ramp pipeline
 * as the app, at ~12 fps.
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
  var canvas = document.getElementById('glyphField');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  var RAMP = [' ', '╷', '┆', '╎', '¦', '│', '┃', '║'];   // strokes only, faintest first: hatching, never dots
  var CELL_W = 9, CELL_H = 15, FONT_PX = 13;      // CSS px
  var FPS = 12;
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var dpr = 1, W = 0, H = 0, cols = 0, rows = 0;
  var atlas = null, atlasCache = {}, prev = null, colMask = null, colX = null;
  var currentInk = '#5e3a24', paintedInk = '', needsResize = false;
  var sliceRaf = 0, sliceRow = 0, sliceNow = 0;
  var t0 = performance.now(), lastFrame = 0, raf = 0, scrollY = window.scrollY;

  // ---- value noise (hash lattice + smoothstep), two octaves ----------------
  function hash(x, y) {
    var h = (x * 374761393 + y * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function vnoise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y);
    var xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function field(x, y, t) {
    return 0.65 * vnoise(x * 0.11 + t * 0.06, y * 0.022 - t * 0.09)
         + 0.35 * vnoise(x * 0.31 - t * 0.04, y * 0.07 + t * 0.05);
  }
  function smooth(e0, e1, x) { var k = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return k * k * (3 - 2 * k); }

  // ---- atlas: one sprite per ramp glyph, cached per ink & cell size --------
  // Strength (--field-alpha) is applied via CSS opacity on #glyphField.on, so
  // switching themes only needs a single GPU source-in fillRect on the existing
  // canvas instead of repainting ~19,000 cells synchronously during the wipe.
  function buildAtlas(ink) {
    currentInk = ink || (getComputedStyle(document.documentElement).getPropertyValue('--field-ink').trim() || '#5e3a24');
    var cw = Math.ceil(CELL_W * dpr), ch = Math.ceil(CELL_H * dpr);
    var key = currentInk + '|' + cw + 'x' + ch;
    if (atlasCache[key]) { atlas = atlasCache[key]; return; }
    var c = document.createElement('canvas');
    c.width = cw * RAMP.length; c.height = ch;
    var a = c.getContext('2d');
    a.font = (FONT_PX * dpr) + 'px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    a.textAlign = 'center'; a.textBaseline = 'middle';
    a.fillStyle = currentInk;
    for (var i = 1; i < RAMP.length; i++) {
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
    var z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    dpr = Math.min(window.devicePixelRatio || 1, 2) * z;
    W = (document.documentElement.clientWidth || window.innerWidth) / z; H = window.innerHeight / z;   // clientWidth: excludes a classic scrollbar
    var cw0 = Math.ceil(W * dpr), ch0 = Math.ceil(H * dpr);
    var resized = canvas.width !== cw0 || canvas.height !== ch0;
    // Reallocating a full-screen canvas is the expensive part: only do it when the size really changed.
    if (resized) { canvas.width = cw0; canvas.height = ch0; prev = null; }
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    cols = Math.ceil(W / CELL_W) + 1; rows = Math.ceil(H / CELL_H) + 1;
    // Precompute column mask & pixel x once per resize instead of 80x per column every frame.
    var half = Math.min(530, W * 0.5), cx = W / 2, floor = W < 760 ? 0.5 : 0.32;
    colMask = new Float32Array(cols);
    colX = new Int32Array(cols);
    for (var c = 0; c < cols; c++) {
      var px = c * CELL_W;
      colMask[c] = floor + (1 - floor) * smooth(half * 0.55, half * 1.08, Math.abs(px + CELL_W / 2 - cx));
      colX[c] = Math.round(px * dpr);
    }
    buildAtlas();
  }

  function drawRows(now, r0, r1, full) {
    var still = reduce.matches;
    var t = still ? 0 : (now - t0) / 1000;
    var drift = still ? 0 : scrollY * 0.12 / CELL_H;     // gentle parallax, in rows
    var cw = Math.ceil(CELL_W * dpr), ch = Math.ceil(CELL_H * dpr);
    var top = Math.floor(drift), frac = drift - top;
    var rampLen = RAMP.length;
    for (var r = r0; r < r1; r++) {
      var gy = r + top, y = Math.round(r * CELL_H * dpr), rowOff = r * cols, bRow = (gy & 3) * 4;
      var fy = gy + frac;
      for (var c = 0; c < cols; c++) {
        var s = field(c, fy, t) * colMask[c];
        s = s * 1.45 - 0.02 + (BAYER[bRow + (c & 3)] / 16 - 0.5) * 0.22;
        var g = Math.max(0, Math.min(rampLen - 1, Math.floor(s * rampLen)));
        var i = rowOff + c;
        if (g === prev[i]) continue;
        prev[i] = g;
        var x = colX[c];
        if (!full) ctx.clearRect(x, y, cw, ch);
        if (g) ctx.drawImage(atlas, g * cw, 0, cw, ch, x, y, cw, ch);
      }
    }
  }

  function draw(now) {
    var n = cols * rows, full = !prev || prev.length !== n;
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
    var n = cols * rows;
    prev = new Uint8Array(n).fill(255);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    sliceNow = performance.now();
    sliceRow = 0;
    var step = Math.max(12, Math.ceil(rows / 4));
    function tick() {
      sliceRaf = 0;
      if (!on) { prev = null; return; }
      var end = Math.min(rows, sliceRow + step);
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

  var on = true;   // false while the theme hides the canvas: no drawing, no animation frames
  var themeKey = '';
  // What the field looks like in the current theme. Theme switches also add and remove helper classes on <html>
  // (the wipe's is-theme-wipe): those must not trigger any work. 2026-11-12: each switch caused 4 class changes and
  // up to 3 full-canvas reallocations, two of them at the start and end of the View Transition wipe (the glitch).
  function readTheme() {
    var cs = getComputedStyle(document.documentElement);
    on = getComputedStyle(canvas).display !== 'none';
    var ink = cs.getPropertyValue('--field-ink').trim() || '#5e3a24';
    var alpha = cs.getPropertyValue('--field-alpha').trim();
    return { key: on + '|' + ink + '|' + alpha, ink: ink };
  }
  function refreshOn() { themeKey = readTheme().key; }

  function loop(now) {
    raf = 0;
    if (!on || document.hidden || reduce.matches) return;
    if (!document.documentElement.classList.contains('is-theme-wipe') && now - lastFrame >= 1000 / FPS) { lastFrame = now; draw(now); }
    raf = requestAnimationFrame(loop);
  }
  function scheduleLoop() {
    if (!reduce.matches && !document.hidden && !raf) raf = requestAnimationFrame(loop);
  }
  function start() {
    cancelSlice();
    if (!on) return;
    if (needsResize || !colMask) resize();
    draw(performance.now());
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

  var rt = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      if (!on) { needsResize = true; return; }
      resize(); start();
    }, 120);
  });
  window.addEventListener('scroll', function () { scrollY = window.scrollY; }, { passive: true });
  document.addEventListener('visibilitychange', start);
  if (reduce.addEventListener) reduce.addEventListener('change', start);
  new MutationObserver(function () {
    var t = readTheme();
    if (t.key === themeKey) return;        // a helper class, not a theme change: nothing to do
    themeKey = t.key;
    if (!on) { cancelSlice(); return; }    // hidden in this theme: loop() stops by itself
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
