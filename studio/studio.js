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

  const tiles = [...document.querySelectorAll('.silk-tile')], tileRow = document.querySelector('.silk-tiles');
  const say = document.querySelector('.silk-say');
  const ROOM = '#FFFDFE';
  // shown: what the cloth carries now. 's1' = store 1's print, 't4' = scarf 4's tile picture, 'c4' = its full print
  let chosen = 0, scarf = -1, picked = false, shown = '', silk = null, poses = null, live = false, visible = true;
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

  // a store's print that is also one of the scarves (Roblox shows Jardin de Nuit) marks that tile
  const same = (a, b) => new URL(a, location).pathname === new URL(b, location).pathname;
  const tileOf = i => tiles.findIndex(b => same(b.dataset.print, stores[i].print));
  function mark(n) {
    tiles.forEach((b, k) => { b.setAttribute('aria-pressed', String(k === n)); });
    if (n >= 0) tiles.forEach((b, k) => { b.tabIndex = k === n ? 0 : -1; });
  }

  function choose(i) {
    if (i === chosen && scarf < 0) return;
    chosen = i; scarf = -1;
    const s = stores[i];
    rows.forEach((li, k) => { li.classList.toggle('is-on', k === i); });
    mark(tileOf(i));
    caption.textContent = s.caption;
    view.setAttribute('aria-label', s.alt);
    body.style.setProperty('--tint', s.tint);
    if (!live) { still.src = s.still; still.alt = s.alt; return; }
    const t = tileOf(i);
    if (t >= 0 && shown === `c${t}`) { shown = `s${i}`; return; }      // already on the cloth
    print(i).then(img => {
      if (chosen !== i || scarf >= 0 || shown === `s${i}` || !live) return;
      silk.dye(img, quiet.matches || !running);
      shown = `s${i}`;
      wake();
    }, () => {});
  }

  // ---- the ten scarves: a full print (200 to 500 KB) is fetched only when chosen; the tile picture goes on the
  // cloth at once and the full print is swapped in under it when ready. At most three full prints are kept.
  const fulls = new Map();               // n -> Promise<img>, most recent last
  function full(n) {
    const st = stores.findIndex((_, i) => tileOf(i) === n);
    if (st >= 0) return print(st);       // a store's print is already kept
    let p = fulls.get(n);
    if (p) fulls.delete(n);
    else {
      const img = new Image();
      img.decoding = 'async';
      img.src = tiles[n].dataset.print;
      p = img.decode().then(() => img);
      p.catch(() => { fulls.delete(n); });
    }
    fulls.set(n, p);
    if (fulls.size > 3) fulls.delete(fulls.keys().next().value);
    return p;
  }
  const done = new Set();                // full prints known decoded
  function pick(n, focus) {
    if (!live) return;
    scarf = n; chosen = -1; picked = true;
    const b = tiles[n];
    rows.forEach(li => { li.classList.remove('is-on'); });
    mark(n);
    if (focus) b.focus({preventScroll: true});
    caption.textContent = b.dataset.name;
    say.textContent = b.dataset.name;     // the only line read out: hovering stores stays quiet
    view.setAttribute('aria-label', b.dataset.alt);
    body.style.setProperty('--tint', ROOM);
    if (shown === `c${n}` || shown === `t${n}`) return;
    const st = stores.findIndex((_, i) => tileOf(i) === n);
    if (st >= 0 && shown === `s${st}`) { shown = `c${n}`; return; }
    const instant = quiet.matches || !running, pic = b.firstElementChild;
    const kept = done.has(n) && (st >= 0 || fulls.has(n));   // checked before full(n) below re-adds it
    if (!kept && pic.complete && pic.naturalWidth) {
      silk.dye(pic, instant);
      shown = `t${n}`;
      wake();
    }
    full(n).then(img => {
      done.add(n);
      if (scarf !== n || !live) return;
      if (shown === `t${n}`) silk.swap(img);
      else if (shown !== `c${n}`) silk.dye(img, instant);
      shown = `c${n}`;
      wake();
    }, () => {});
  }
  tiles.forEach((b, i) => {
    b.addEventListener('click', () => pick(i, false));
    b.addEventListener('keydown', e => {
      const across = tiles.filter(x => x.offsetTop === tiles[0].offsetTop).length;
      const down = across < tiles.length ? across : 1;     // as on the homepage: one row steps by one, two rows by a row
      const to = {ArrowLeft: i - 1, ArrowRight: i + 1, ArrowUp: i - down, ArrowDown: i + down, Home: 0, End: tiles.length - 1};
      if (!Object.hasOwn(to, e.key)) return;
      e.preventDefault();
      pick((to[e.key] + tiles.length) % tiles.length, true);
    });
  });
  if (tiles.length) tiles[0].tabIndex = 0;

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
    if (tileRow) tileRow.hidden = true;  // the scarves need the live silk (their stills do not fit this square)
    if (chosen < 0) { chosen = 0; scarf = -1; }
    still.src = stores[chosen].still; still.alt = stores[chosen].alt; still.hidden = false;
  }

  async function start() {
    if (location.protocol === 'file:' || navigator.connection?.saveData || !window.LoveSparkSilk) {
      if (tileRow) tileRow.hidden = true;
      return;
    }
    try {
      poses = poses || await LoveSparkSilk.load(body.dataset.folds);
      const img = await print(chosen);
      silk = LoveSparkSilk.create(view, poses);
      silk.onwake = wake;
      view.hidden = false;
      silk.dye(img, true);
      shown = `s${chosen}`;
      silk.frame(0, false);              // pose 0, the same pose the still was captured in
      live = true;
      still.hidden = true;
      play.hidden = false;
      for (const b of tiles) { const pic = b.firstElementChild; if (pic.dataset.src) pic.src = pic.dataset.src; }
      if (tileRow) tileRow.removeAttribute('data-off');
      wake();
      stores.forEach((_, i) => { print(i); }); // the other prints, so a hover dyes at once
    } catch (_) { fallback(); }
  }
  view.addEventListener('webglcontextlost', e => { e.preventDefault(); fallback(); });
  view.addEventListener('webglcontextrestored', () => { shown = ''; start(); });

  // ---- choosing: pointer (mouse or pen) and keyboard focus anywhere in a store's row
  rows.forEach((li, i) => {
    // no hover on a touch screen: a tap leaves a mouse position behind, and scrolling under it fires 'mouse' events
    li.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch' && !touch.matches) choose(i); });
    li.addEventListener('focusin', () => choose(i));
  });
  // on touch: the store crossing the middle of the screen
  if ('IntersectionObserver' in window) {
    const middle = new IntersectionObserver(entries => {
      if (!touch.matches || picked) return;   // a scarf picked by a tap stays: scrolling does not undo it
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
    ink.font = font.replace(/([\d.]+)px/, (_m, v) => `${v * S}px`);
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
      el.style.setProperty('--sb', `${bearing(t[0], font, false).toFixed(2)}px`);
      el.style.setProperty('--sbr', `${bearing(t[t.length - 1], font, true).toFixed(2)}px`);
    }
  }
  document.fonts.ready.then(inkEdges);
  addEventListener('resize', inkEdges);

  // after first paint, so the folds and prints never hold up the page
  const later = window.requestIdleCallback || (fn => setTimeout(fn, 200));
  if (document.readyState === 'complete') later(start); else addEventListener('load', () => later(start), {once: true});
})();
