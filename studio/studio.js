/* LoveSpark Studio page: pointing at or focusing a store dyes the silk with that store's print and tints the room.
 * On touch, the store nearest the middle of the screen picks the silk. The page works without this file: names,
 * links and the first still are all in the HTML. Stores no data, sends nothing. */
(() => {
  'use strict';
  const body = document.body;
  const box = document.querySelector('.silk-box');
  if (!box) return;
  const still = box.querySelector('.silk-still'), view = box.querySelector('.silk-view');
  const caption = document.querySelector('.silk-caption'), play = document.querySelector('.silk-play');
  const rows = [...document.querySelectorAll('.store')];
  const stores = rows.map(li => ({li, ...li.dataset}));
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(hover: none)');

  let chosen = 0, shown = -1, silk = null, poses = null, live = false, visible = true;
  let running = !quiet.matches, pausedByUser = false, raf = 0, last = 0;
  const prints = new Map();

  function print(i) {                     // the full print for store i, decoded once
    if (!prints.has(i)) {
      const img = new Image();
      img.decoding = 'async';
      img.src = stores[i].print;
      prints.set(i, img.decode().then(() => img));
    }
    return prints.get(i);
  }

  function choose(i) {
    if (i === chosen) return;
    chosen = i;
    const s = stores[i];
    rows.forEach((li, k) => { li.classList.toggle('is-on', k === i); });
    caption.textContent = s.caption;
    view.setAttribute('aria-label', s.alt);
    body.style.setProperty('--tint', s.tint);
    if (!live) { still.src = s.still; still.alt = s.alt; return; }
    print(i).then(img => {
      if (chosen !== i || shown === i || !live) return;
      silk.dye(img, quiet.matches || !running);
      shown = i;
      wake();
    }, () => {});
  }

  // ---- the frame loop runs only while the silk is on screen, the tab is visible, and something moves
  function frame(now) {
    raf = 0;
    if (!live || !visible || document.hidden) { last = 0; return; }
    const dt = last ? Math.min(.05, (now - last) / 1000) : 0;
    last = now;
    silk.frame(dt, running);
    if (running || silk.busy()) wake(); else last = 0;
  }
  function wake() { if (live && visible && !document.hidden && !raf) raf = requestAnimationFrame(frame); }

  function transport() {
    play.classList.toggle('is-paused', !running);
    play.setAttribute('aria-label', running ? play.dataset.pause : play.dataset.play);
  }
  play.addEventListener('click', () => { running = !running; pausedByUser = true; transport(); wake(); });
  quiet.addEventListener?.('change', () => { if (!pausedByUser) { running = !quiet.matches; transport(); wake(); } });
  transport();

  function fallback() {                   // stills only: no WebGL, a lost context, a failed load
    live = false;
    if (silk) silk = null;
    view.hidden = true; play.hidden = true;
    still.src = stores[chosen].still; still.alt = stores[chosen].alt; still.hidden = false;
  }

  async function start() {
    if (location.protocol === 'file:' || navigator.connection?.saveData || !window.LoveSparkSilk) return;
    try {
      poses = poses || await LoveSparkSilk.load(body.dataset.folds);
      const img = await print(chosen);
      silk = LoveSparkSilk.create(view, poses);
      silk.onwake = wake;
      view.hidden = false;
      silk.dye(img, true);
      shown = chosen;
      silk.frame(0, false);              // pose 0, the same pose the still was captured in
      live = true;
      still.hidden = true;
      play.hidden = false;
      wake();
      stores.forEach((_, i) => { print(i); }); // the other prints, so a hover dyes at once
    } catch (_) { fallback(); }
  }
  view.addEventListener('webglcontextlost', e => { e.preventDefault(); fallback(); });
  view.addEventListener('webglcontextrestored', () => { shown = -1; start(); });

  // ---- choosing: pointer (mouse or pen) and keyboard focus anywhere in a store's row
  rows.forEach((li, i) => {
    li.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') choose(i); });
    li.addEventListener('focusin', () => choose(i));
  });
  // on touch: the store crossing the middle of the screen
  if ('IntersectionObserver' in window) {
    const middle = new IntersectionObserver(entries => {
      if (!touch.matches) return;
      for (const en of entries) if (en.isIntersecting) choose(rows.indexOf(en.target));
    }, {rootMargin: '-50% 0px -50% 0px'});
    rows.forEach(li => { middle.observe(li); });
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) wake(); else last = 0; }).observe(box);
  }
  document.addEventListener('visibilitychange', () => { last = 0; wake(); });
  addEventListener('pageshow', wake);
  if ('ResizeObserver' in window) new ResizeObserver(() => { if (live) { silk.frame(0, false); wake(); } }).observe(box);

  // ---- one left edge: a glyph's ink starts a little right of its box (its side bearing), more at 8rem than at
  // 1rem. Draw the first and last glyph of each piece of text on the edge at 4x, find where its ink really starts
  // and ends, and pull the text back by that much (the font's own metrics are a pixel off for Gowun Dodum).
  const S = 4, pad = 64;
  const ink = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function bearing(ch, font, fromRight) {
    ink.canvas.width = ink.canvas.height = 1;                       // reset
    ink.font = font;
    const adv = ink.measureText(ch).width;
    const W = Math.ceil(adv * S) + pad * 2, H = Math.ceil(parseFloat(font.match(/([\d.]+)px/)[1]) * S * 1.6);
    ink.canvas.width = W; ink.canvas.height = H;
    ink.font = font.replace(/([\d.]+)px/, (m, v) => `${v * S}px`);
    ink.textBaseline = 'alphabetic';
    ink.fillText(ch, pad, H * .75);
    const d = ink.getImageData(0, 0, W, H).data;
    const col = (x) => { for (let y = 0; y < H; y++) if (d[(y * W + x) * 4 + 3] > 127) return true; return false; };
    if (!fromRight) { for (let x = 0; x < W; x++) if (col(x)) return (x - pad) / S; }
    else { for (let x = W - 1; x >= 0; x--) if (col(x)) return (pad + adv * S - 1 - x) / S; }
    return 0;
  }
  function inkEdges() {
    for (const el of document.querySelectorAll('.hero h1, .store-name > *, .store-line, .store-more a')) {
      const s = getComputedStyle(el), t = el.textContent.trim();
      if (!t) continue;
      const font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      el.style.setProperty('--sb', bearing(t[0], font, false).toFixed(2) + 'px');
      el.style.setProperty('--sbr', bearing(t[t.length - 1], font, true).toFixed(2) + 'px');
    }
  }
  document.fonts.ready.then(inkEdges);
  addEventListener('resize', inkEdges);

  // after first paint, so the folds and prints never hold up the page
  const later = window.requestIdleCallback || (fn => setTimeout(fn, 200));
  if (document.readyState === 'complete') later(start); else addEventListener('load', () => later(start), {once: true});
})();
