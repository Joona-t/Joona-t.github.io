// LoveSpark — bubble gum Y2K script.
// Theme switcher, hero videos, Dyson swarm, smooth scroll, card-close wobble.
'use strict';

// Motion / pointer gates. Reduced motion → no swarm, instant scroll, videos
// paused on their poster.
const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
const mqFine = window.matchMedia('(hover: hover) and (pointer: fine)');
// Desktop pages render under CSS zoom (styles.css, html { zoom }): pointer coordinates, getBoundingClientRect and
// innerWidth are screen px, while offsets and CSS lengths are layout px. Divide screen px by this to get layout px.
const pageZoom = () => parseFloat(getComputedStyle(document.documentElement).zoom) || 1;

// ══════════════════════════════════════════════════════════════════════════════
// THEME SWITCHER (Joona, 2026-12-04) — basalt / cream as one-click pills, then a
// dropdown: four Korean themes (Holo Mochi default · Seoul Y2K · Gingham Sticker ·
// Neon Usagi) and the classics: basalt, cream (key 'parchment') and retro, the
// original arcade theme, kept as an archive (archive/styles-retro.css, loaded
// only when chosen). Bubblegum and kawaii left the menu; the <head> script opens
// a saved one on Holo Mochi. The Korean themes reuse the bubblegum glass skin
// (html.theme-kr) with their own tokens (html.theme-kr.theme-kr-*).
//
// Latency: basalt and cream paint their ankh, glyph-ink tiles and Cinzel /
// Cormorant from files that used to start downloading only on the click, racing
// the 0.8 MB wordmark video (2.1 s to the ankh on lovespark.love, 2026-12-04).
// Now warm() fetches and decodes a theme's files (idle after load for basalt and
// cream, on hover / focus / menu-open for retro) and the switch waits for it,
// capped at WARM_CAP_MS, so the wipe reveals the finished theme.
// ══════════════════════════════════════════════════════════════════════════════
const themeWarm = (function () {
  // Site files resolve against this script's own folder (the site root), not the page: on a sub-page such as
  // /reads/ the bare 'assets/…' paths 404'd and retro's sheet never loaded (2026-12-05).
  const SITE = new URL('.', (document.currentScript && document.currentScript.src) || location.href);
  const at = p => new URL(p, SITE).href;
  const RETRO_CSS = [at('archive/styles-retro.min.css?v=2026-12-12-vroom2')];
  const SERIF = ['500 1em Cinzel', '600 1em Cinzel', '700 1em Cinzel', '500 1em "Cormorant Garamond"', '600 1em "Cormorant Garamond"'];
  const FILES = {
    basalt: { img: [at('assets/hero-ankh-beige.webp'), at('assets/glyph-ink-basalt.webp'), at('assets/hero-basalt-alpha.webp')], font: SERIF },
    parchment: { img: [at('assets/hero-ankh-ink.webp'), at('assets/glyph-ink-parchment.webp'), at('assets/hero-parchment-alpha.webp')], font: SERIF },
    retro: { css: RETRO_CSS, font: ['1em "Press Start 2P"'] },
    // Korean themes letter their titles in their own glyph ink (~38 KB) + true-alpha hero marks (~11-12 KB)
    'kr-seoul': { img: [at('assets/glyph-ink-kr-seoul.webp'), at('assets/heart-pulse-teal.webp'), at('assets/hero-pastel-teal.webp')], font: SERIF },
    'kr-gingham': { img: [at('assets/glyph-ink-kr-gingham.webp'), at('assets/heart-pulse-berry.webp'), at('assets/hero-pastel-berry.webp')], font: SERIF },
    'kr-holo': { img: [at('assets/glyph-ink-kr-holo.webp'), at('assets/heart-pulse-teal.webp'), at('assets/hero-pastel-teal.webp')], font: SERIF },
    'kr-neon': { img: [at('assets/glyph-ink-kr-neon.webp'), at('assets/heart-pulse-neon.webp'), at('assets/hero-pastel-neon.webp')], font: SERIF },
  };
  const done = {};
  const imgs = {}; // deduplicate by URL + retain decoded Image refs in Blink MemoryCache

  function activeThemeKey() {
    const cl = document.documentElement.classList;
    for (const k of ['basalt', 'parchment', 'retro', 'kr-seoul', 'kr-gingham', 'kr-holo', 'kr-neon']) {
      if (cl.contains('theme-' + k)) return k;
    }
    return 'kr-seoul';
  }

  function loadCss(href) {
    const have = [...document.querySelectorAll('link[rel="stylesheet"]')].find(l => l.href === href);
    if (have && have.sheet) return Promise.resolve();
    const link = have || Object.assign(document.createElement('link'), { rel: 'stylesheet', href });
    const p = new Promise(res => { link.addEventListener('load', res, { once: true }); link.addEventListener('error', res, { once: true }); });
    if (!have) document.head.append(link);
    return p;
  }
  function loadImg(src) {
    if (imgs[src]) return imgs[src];
    const img = new Image();
    img.src = src;
    const p = img.decode().catch(() => {}).then(() => img);
    imgs[src] = p;
    return p;
  }
  function warm(theme) {
    const f = FILES[theme];
    if (!f) return Promise.resolve();
    if (!done[theme]) {
      done[theme] = Promise.all([...(f.css || []).map(loadCss), ...(f.img || []).map(loadImg)])
        .then(() => Promise.all((f.font || []).map(x => document.fonts.load(x).catch(() => {}))))
        .then(() => {});
    }
    return done[theme];
  }

  // Idle prefetch of inactive theme art (basalt + cream + other Korean ink tiles): skipped on Save-Data or 2G.
  // Skip the already-active theme so its CSS-loaded glyph-ink tile is never fetched twice.
  const c = navigator.connection;
  if (!(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || '')))) {
    const idle = window.requestIdleCallback || (fn => setTimeout(fn, 1200));
    const go = () => idle(() => {
      const cur = activeThemeKey();
      ['basalt', 'parchment', 'kr-seoul', 'kr-gingham', 'kr-holo', 'kr-neon'].forEach(t => {
        if (t !== cur) warm(t);
      });
    }, { timeout: 400 });
    if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
  }
  return warm;
})();

(function setupThemeSwitcher() {
  const KEY = 'lovespark-theme';
  const WARM_CAP_MS = 1200;

  function init() {
    const root = document.documentElement;
    const toggle = document.getElementById('theme-toggle');
    const menu = document.getElementById('theme-menu');
    if (!toggle || !menu) {
      console.warn('[lovespark] theme dropdown not found');
      return;
    }
    const options = [...menu.querySelectorAll('.theme-option')];
    const quick = [...document.querySelectorAll('.theme-quick')];
    const nameEl = toggle.querySelector('.theme-toggle-name');
    const shortEl = toggle.querySelector('.theme-toggle-short');   // first word, for narrow phones
    const swatchEl = toggle.querySelector('.theme-swatch');

    const CLASSES = {
      'kr-seoul': ['theme-kr', 'theme-kr-seoul'], 'kr-gingham': ['theme-kr', 'theme-kr-gingham'],
      'kr-holo': ['theme-kr', 'theme-kr-holo'], 'kr-neon': ['theme-kr', 'theme-kr-neon'],
      basalt: ['theme-basalt'], parchment: ['theme-parchment'], retro: ['theme-retro'],
    };
    const ALL = [...new Set(Object.values(CLASSES).flat())];
    const DEFAULT = 'kr-seoul';

    function label(theme) {
      const o = options.find(x => x.dataset.theme === theme);
      return o ? o.childNodes[1].textContent.trim() : theme;
    }
    let current = DEFAULT;
    function sync(theme) {
      current = theme;
      options.forEach(o => { o.setAttribute('aria-checked', String(o.dataset.theme === theme)); });
      quick.forEach(q => { q.setAttribute('aria-pressed', String(q.dataset.theme === theme)); });
      nameEl.textContent = label(theme);
      if (shortEl) shortEl.textContent = label(theme).split(' ')[0];
      swatchEl.className = `theme-swatch theme-swatch--${theme}`;
      toggle.setAttribute('aria-label', `Site theme: ${label(theme)}`);
    }
    function apply(theme) {
      if (!(theme in CLASSES)) theme = DEFAULT;
      if ((theme === 'basalt' || theme === 'parchment') && window.__ensureAncientGlyphs) window.__ensureAncientGlyphs();
      root.classList.remove(...ALL);
      root.classList.add(...CLASSES[theme]);
      sync(theme);
      try { localStorage.setItem(KEY, theme); } catch (_) {}
      // Lets other modules (hero videos, swarm, retro effects) react to a theme change.
      document.dispatchEvent(new CustomEvent('lovespark:theme', { detail: theme }));
    }

    sync(Object.keys(CLASSES).find(t => CLASSES[t].every(c => root.classList.contains(c))) || DEFAULT);

    // Theme wipe: a clip-path circle grows from the clicked control over a View
    // Transition, once the theme's files are warm (or WARM_CAP_MS passed). Falls
    // back to a plain swap without the API or under reduced motion. Cross-tab
    // sync (storage event below) keeps using plain apply().
    let seq = 0;
    async function switchTheme(theme, from) {
      const mine = ++seq;
      root.classList.add('is-theme-loading');
      await Promise.race([themeWarm(theme), new Promise(r => setTimeout(r, WARM_CAP_MS))]);
      if (mine !== seq) return;                    // a newer click won
      root.classList.remove('is-theme-loading');
      if (!document.startViewTransition || mqReduce.matches || !from) {
        apply(theme);
        return;
      }
      // The clip circle is drawn in layout px (the root's zoom applies to it); rects and innerWidth are screen px.
      const z = pageZoom();
      const r = from.getBoundingClientRect();
      const x = (r.left + r.width / 2) / z;
      const y = (r.top + r.height / 2) / z;
      const radius = Math.hypot(Math.max(x, innerWidth / z - x), Math.max(y, innerHeight / z - y));
      root.classList.add('is-theme-wipe');
      let vt;
      try {
        vt = document.startViewTransition(() => apply(theme));
      } catch (_) {
        root.classList.remove('is-theme-wipe');
        apply(theme);
        return;
      }
      vt.ready.then(() => {
        const easing = getComputedStyle(root).getPropertyValue('--wipe-ease').trim() || 'ease-out';
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 560, easing, pseudoElement: '::view-transition-new(root)' }
        );
      }).catch(() => {});
      vt.finished.finally(() => {
        root.classList.remove('is-theme-wipe');
        document.dispatchEvent(new CustomEvent('lovespark:wipe-end'));
      });
    }

    // Quick pills: one click switches; hover / focus starts the warm-up early.
    quick.forEach(q => {
      const warmIt = () => themeWarm(q.dataset.theme);
      q.addEventListener('pointerenter', warmIt);
      q.addEventListener('focus', warmIt);
      q.addEventListener('click', () => { if (q.dataset.theme !== current) switchTheme(q.dataset.theme, q); });
    });

    // Menu button pattern (WAI-ARIA APG): Enter/Space/ArrowDown open on the
    // checked item, arrows move, Home/End jump, Escape/Tab close.
    function isOpen() { return !menu.hidden; }
    function open(focusLast) {
      menu.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
      options.forEach(o => { themeWarm(o.dataset.theme); });   // retro's sheet + font start now
      const checked = options.find(o => o.getAttribute('aria-checked') === 'true');
      (focusLast ? options[options.length - 1] : checked || options[0]).focus();
    }
    function close(refocus) {
      if (!isOpen()) return;
      menu.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      if (refocus) toggle.focus();
    }

    toggle.addEventListener('click', () => (isOpen() ? close(false) : open(false)));
    toggle.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); open(false); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); open(true); }
    });
    options.forEach(o => {
      o.addEventListener('click', () => {
        close(true);
        if (o.dataset.theme !== current) switchTheme(o.dataset.theme, toggle);
      });
    });
    menu.addEventListener('keydown', (e) => {
      const i = options.indexOf(document.activeElement);
      const go = (n) => { e.preventDefault(); options[(n + options.length) % options.length].focus(); };
      if (e.key === 'ArrowDown') go(i + 1);
      else if (e.key === 'ArrowUp') go(i - 1);
      else if (e.key === 'Home') go(0);
      else if (e.key === 'End') go(options.length - 1);
      else if (e.key === 'Escape') { e.preventDefault(); close(true); }
      else if (e.key === 'Tab') close(false);
    });
    document.addEventListener('pointerdown', (e) => {
      if (isOpen() && !menu.contains(e.target) && !toggle.contains(e.target)) close(false);
    });

    window.addEventListener('storage', (e) => {
      if (e.key === KEY && e.newValue in CLASSES) themeWarm(e.newValue).then(() => apply(e.newValue));
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

// ══════════════════════════════════════════════════════════════════════════════
// HERO VISIBILITY — one shared IntersectionObserver on the hero's visual stage
// (heart, wordmark, CTA group — excluding below-the-fold #silk & hiatus note) plus
// visibilitychange. Continuous hero motion (swarm, videos, specks) pauses the moment
// those elements scroll off-screen or the tab is hidden.
// ══════════════════════════════════════════════════════════════════════════════
const heroActivity = (function () {
  const subs = [];
  let inView = true;
  const targets = [...document.querySelectorAll('.hero .heart-orb, .hero .hero-mark, .hero .hero-cta-group')];
  const fallback = !targets.length && document.querySelector('.hero');
  if (fallback) targets.push(fallback);
  const active = () => inView && !document.hidden;
  const notify = () => { subs.forEach(fn => { fn(active()); }); };
  if (targets.length && 'IntersectionObserver' in window) {
    const visible = new Set();
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      });
      const next = visible.size > 0;
      if (next !== inView) { inView = next; notify(); }
    }, { rootMargin: '40px 0px' });
    targets.forEach(el => { io.observe(el); });
  }
  document.addEventListener('visibilitychange', notify);
  return {
    active,
    subscribe(fn) { subs.push(fn); },
  };
})();

// ══════════════════════════════════════════════════════════════════════════════
// AMBIENT MOTION GATE — pause infinite CSS animations (.section-deco, .heart-mark,
// .gallery-mascot, .mission-sparkles, .heart-orb::after, .tagline) whenever they
// are >80 px outside the viewport or the tab is hidden. Resumes before entering view
// so nothing looks frozen while cutting scrolled idle CPU/GPU draw dramatically.
// ══════════════════════════════════════════════════════════════════════════════
(function initAmbientMotionGate() {
  const syncTab = () => { document.documentElement.classList.toggle('is-tab-hidden', document.hidden); };
  syncTab();
  document.addEventListener('visibilitychange', syncTab);
  if (!('IntersectionObserver' in window)) return;
  const nodes = document.querySelectorAll('.section-deco, .mission-sparkles, .gallery-mascot, .heart-mark, .heart-orb, .tagline');
  if (!nodes.length) return;
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      entry.target.classList.toggle('is-anim-paused', !entry.isIntersecting);
    });
  }, { rootMargin: '80px 0px' });
  nodes.forEach(el => { io.observe(el); });
})();

const isMotionTheme = () => {
  const c = document.documentElement.classList;
  return !c.contains('theme-basalt') && !c.contains('theme-parchment') && !c.contains('theme-retro');
};

// ══════════════════════════════════════════════════════════════════════════════
// DYSON SWARM — every light theme (not basalt/parchment). Rebuilt 2026-12-03: the
// old version was 180 dots on three flat spinning circles and did not read as a
// swarm. Now a real 3D swarm around the heart, drawn on two canvases (one behind
// the heart, one in front, split by depth):
//   - inclined orbital rings at different nodes, so they cross like a gyroscope;
//   - collector panels on each ring that keep facing the star; each is a quad
//     projected from 3D, so it foreshortens as it turns;
//   - the lit face shows when a panel is behind the star (it faces us), the
//     dark back when it is in front: you can read which way they point;
//   - Kepler speeds (inner rings faster), slow precession of the whole swarm;
//   - faint orbit paths and dust for texture.
// Colours come from CSS (--swarm-ink, --swarm-lit, --swarm-path), so every theme
// tints it. Paused off-screen / hidden tab; one still frame under reduced motion.
// ══════════════════════════════════════════════════════════════════════════════
(function initDysonSwarm() {
  const host = document.querySelector('.heart-orb');
  if (!host) return;

  // v6 (2026-12-03, Joona: "make the old design but correct the ui and make it even more intricate").
  // The #77 look, nine orbits each at its own tilt, crossing one another like an armillary sphere, but solved
  // around the heart instead of drawn through it. For every orbit, layout() finds the flattest ellipse (ring
  // radius a, node angle) that still holds the heart's real silhouette plus a margin (HEART: the ink of all
  // 108 frames of heart-pulse.mp4, as row extents, fraction of the box), then lowers the tilt until the orbit
  // clears the site bar and the wordmark. Mirrored pairs keep it symmetric; depth bands carry the 3D (near
  // arcs heavy in the ink, far arcs hairline in the star-lit colour); collectors fly in tapered trains.
  // [radius px at full width, node deg, trains, panels per train]. An ellipse is symmetric through its centre and a
  // mirrored pair crosses on the vertical axis, so if every orbit just hugged the heart they would all cross the
  // axis at one point above and one below it (a knot, seen 2026-12-03). layout() builds a ladder instead: each
  // pair crosses the axis at least RUNG_GAP px beyond the pair inside it.
  const RINGS = [
    [300, 0, 6, 16],
    [280, 16, 5, 14], [280, -16, 5, 14],
    [250, 32, 5, 13], [250, -32, 5, 13],
    [215, 48, 4, 12], [215, -48, 4, 12],
    [180, 64, 4, 10], [180, -64, 4, 10],
  ];
  const RUNG_GAP = 11;
  // [y, x left, x right] of the heart's ink (union over every frame of the video), fractions of its box
  const HEART = [[.1875, .33, .67], [.20, .304, .694], [.23, .271, .725], [.26, .252, .746], [.29, .242, .754],
    [.32, .238, .758], [.35, .238, .762], [.38, .238, .758], [.41, .246, .754], [.44, .254, .74], [.47, .271, .725],
    [.50, .285, .706], [.53, .312, .685], [.56, .331, .662], [.59, .373, .625], [.62, .404, .598], [.65, .435, .567],
    [.68, .467, .531], [.702, .5, .5]];
  const HEART_CY = (0.1875 + 0.702) / 2, BREATH = 1.067, MARGIN = 12;
  const FULL_R = 300, FPS = 24, SWAY = 0.04;    // the orbits are slow: 24 fps looks the same as 60; mirrored pairs breathe ±4% of their tilt
  const BANDS = 6;                               // depth bands: 0 = farthest, BANDS-1 = nearest
  // The ascent (2026-12-03, Joona: "i want the dispersion effect thats floating upwards from the lovespark letters to
  // be stronger so it appears that the dyson swarm is forming or being appended from it"). Motes lift off the tops of
  // the letters, rise on a curve and dock on a point of a lower orbit below the heart's tip, ride the orbit a moment
  // and fade into it. MARK_TOP: the top of the wordmark's ink in 96 columns (fraction of the mark's height; null = no
  // ink), measured from hero-pastel.jpg, the same lettering every theme's wordmark video uses.
  const MARK_TOP = [null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null,
    .146, .139, .146, .576, .542, .486, null, .326, .292, .264, .257, .264, .285, .34, .271, .278, .278, .285, .431,
    .271, .278, .375, .306, .271, .25, .25, .285, .368, .514, .167, .146, .139, .132, .132, .174, .278, .278, .264,
    .299, .278, .271, .285, .333, null, .312, .278, .264, .264, .264, .306, null, .285, .271, .257, .285, .278, .278,
    .139, .118, .118, .403, .292, .285, .278, .285, null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, null, null];
  const MOTES = 300, RISE = [2.4, 4.2], RIDE = 1.4, TAIL = 5;   // motes alive at full width; rise and ride seconds; tail samples
  // Glitter x space dust (Joona, 2026-12-04: "make it more intricate and half of them 50% smaller, think glitter x space
  // dust"): every other mote is dust at half size, steady; the rest are glitter flakes that flash as they turn, and one
  // flake in four flickers in the swarm's lit colour at the peak of its flash. Joona, 2026-12-04, on the first glints
  // (four-point stars): "The stars just don't fit into the Dyson swarm", so a flicker is the same square speck.

  let wrap = null, back = null, front = null, bctx = null, fctx = null, rise = null, rctx = null;
  let cols = [], docks = [], motes = [], riseBox = { x: 0, y: 0, w: 0, h: 0 };
  let rings = [], scale = 1, dpr = 1, raf = 0, timer = 0, last = 0, t = 0, colors = null, tones = [], riseTones = [];
  let rnd = 7;                                   // seeded: the same swarm on every visit
  const rand = () => {
    rnd = (rnd * 16807) % 2147483647;
    return (rnd - 1) / 2147483646;
  };

  const hex = (c) => {                           // '#rrggbb' or '#rgb' -> [r, g, b]; anything else -> null
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c);
    if (!m) return null;
    const h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  };
  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n, d) => cs.getPropertyValue(n).trim() || d;
    const ink = v('--swarm-ink', '#8c3862'), lit = v('--swarm-lit', '#ff4fb3'), mark = v('--mark-ink', lit);
    // the ascent's colour ramp: the wordmark's ink at lift-off, the swarm's ink at the dock
    const m = hex(mark), b0 = hex(ink);
    riseTones = Array.from({ length: 4 }, (_, i) => !m || !b0 ? (i < 2 ? mark : ink)
      : `rgb(${m.map((x, j) => Math.round(x + (b0[j] - x) * i / 3)).join(',')})`);
    // one tone per depth band: far = the star-lit colour, near = the ink, blended in between
    const a = hex(lit), b = hex(ink);
    tones = Array.from({ length: BANDS }, (_, i) => {
      if (!a || !b) return i < BANDS / 2 ? lit : ink;
      const k = Math.min(1, i / (BANDS - 2));
      return `rgb(${a.map((x, j) => Math.round(x + (b[j] - x) * k)).join(',')})`;
    });
    return { ink, lit };
  }

  // Flattest ellipse (half-height b) of ring radius a, turned by th, that still holds every silhouette point
  function minB(pts, a, th) {
    const c = Math.cos(th), s = Math.sin(th);
    let b = 0;
    for (const [x, y] of pts) {
      const xr = x * c + y * s, yr = -x * s + y * c;
      if (Math.abs(xr) >= a * 0.995) return Infinity;
      b = Math.max(b, Math.abs(yr) / Math.sqrt(1 - (xr / a) * (xr / a)));
    }
    return b;
  }
  const docTop = (e) => { let y = 0; for (; e; e = e.offsetParent) y += e.offsetTop; return y; };

  // Canvas = the swarm's real extent (sampled over the full sway), not a square: most of a square canvas
  // would be empty pixels to clear and composite every frame.
  let sizeW = 0, sizeH = 0;
  function layout() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);         // sub-pixel panels: 1.5x is already sharp
    const heart = host.querySelector('.heart-mark');
    const size = (heart && heart.offsetWidth) || host.offsetWidth || 240;   // layout size: unaffected by the breath
    const s = size * BREATH, pts = [];
    for (const [y, l, r] of HEART) for (const x of [l, r]) {
      const dx = (x - 0.5) * s, dy = (y - HEART_CY) * s, d = Math.hypot(dx, dy) || 1, g = (d + MARGIN) / d;
      pts.push([dx * g, dy * g]);
    }
    // room: from the heart's ink centre up to the sticky site bar and down to the wordmark (layout offsets, not
    // getBoundingClientRect: the hero's entrance animation moves the boxes while this runs)
    const cy = docTop(host) + host.offsetHeight / 2 + (HEART_CY - 0.5) * size;
    const bar = document.querySelector('.site-bar'), mark = document.querySelector('.hero-mark');
    const up = cy - (bar ? bar.offsetHeight : 0), down = mark && mark.offsetHeight ? docTop(mark) - cy : up;
    const hMax = Math.min(up, down) - 14, wMax = innerWidth / pageZoom() / 2 - 14;   // layout px, like the offsets
    const sx = Math.min(1, wMax / FULL_R);
    scale = Math.max(0.6, sx);
    // Fit one orbit: radius a, tilt lowered until it fits the room, half-height b at least the silhouette's and at
    // least what puts its axis crossing at distance `rung` (1/r^2 = sin^2/a^2 + cos^2/b^2 at 90 deg).
    const r90 = (a, b, th) => 1 / Math.sqrt(Math.sin(th) ** 2 / (a * a) + Math.cos(th) ** 2 / (b * b));
    function fit(ring, rung) {
      const a = ring.r * sx;
      let th = ring.node0, b = 0;
      for (let i = 0; i < 80; i++) {
        const q = rung ? 1 / (rung * rung) - Math.sin(th) ** 2 / (a * a) : 1;
        const bRung = !rung ? 0 : q > 0 ? Math.abs(Math.cos(th)) / Math.sqrt(q) : Infinity;
        b = Math.min(a * 0.97, Math.max(minB(pts, a, th), bRung));
        const h = Math.hypot(a * Math.sin(th), b * Math.cos(th)) * (1 + SWAY * 0.6);
        if (h <= hMax || Math.abs(th) < 0.005) break;
        th *= 0.94;
      }
      return { a, th, b, r: r90(a, b, th) };
    }
    // The ladder: take the pairs in order of where they would naturally cross the axis, and move each one out to
    // at least RUNG_GAP beyond the pair before it.
    const gap = RUNG_GAP * size / 240;
    const groups = [...new Set(rings.map(r => Math.abs(r.node0)))]
      .map(n => ({ n, nat: fit(rings.find(r => Math.abs(r.node0) === n), 0).r }))
      .sort((x, y) => x.nat - y.nat);
    let prev = -Infinity;
    for (const g of groups) {
      const target = Math.max(g.nat, prev + gap);
      let got = 0;
      for (const ring of rings) if (Math.abs(ring.node0) === g.n) {
        const f = fit(ring, target);
        ring.R = f.a; ring.node = f.th; ring.inc = Math.acos(f.b / f.a); got = f.r;
      }
      prev = got;
    }
    wrap.style.top = `calc(50% + ${((HEART_CY - 0.5) * size).toFixed(1)}px)`;
    let mx = 0, my = 0;
    for (const ring of rings) for (const sw of [-1, 0, 1]) for (let i = 0; i < 72; i++) {
      const p = project(ring, (i / 72) * Math.PI * 2, 4, 3, sw);
      mx = Math.max(mx, Math.abs(p[0])); my = Math.max(my, Math.abs(p[1]));
    }
    sizeW = Math.ceil((mx + 10) * 2); sizeH = Math.ceil((my + 10) * 2);
    for (const c of [back, front]) {
      c.width = sizeW * dpr; c.height = sizeH * dpr;
      c.style.width = sizeW + 'px'; c.style.height = sizeH + 'px';
    }
    layoutRise(mark, cy, (0.702 - HEART_CY) * s + MARGIN);
  }

  // The ascent's geometry, in the swarm's frame (origin = the heart's ink centre): where motes lift off (the top of
  // each inked column of the wordmark) and where they may dock (orbit points below the heart's tip, so the whole
  // Bezier from letter to dock lies below the heart: its control point sits between the two in height).
  const docLeft = (e) => { let x = 0; for (; e; e = e.offsetParent) x += e.offsetLeft; return x; };
  function layoutRise(mark, cy, tipY) {
    cols = []; docks = [];
    if (!mark || !mark.offsetWidth) { rise.style.display = 'none'; motes = []; return; }
    const ox = docLeft(host) + host.offsetWidth / 2;
    const mx = docLeft(mark) - ox, my = docTop(mark) - cy, mw = mark.offsetWidth, mh = mark.offsetHeight;
    MARK_TOP.forEach((top, i) => { if (top !== null) cols.push([mx + (i + 0.5) / MARK_TOP.length * mw, my + top * mh, mh]); });
    for (let k = 0; k < rings.length; k++) for (let i = 0; i < 180; i++) {
      const a = i / 180 * Math.PI * 2, p = project(rings[k], a, 0, 0, 0);
      if (p[1] > tipY + 6 && p[2] > -rings[k].R * 0.2) docks.push({ k, a, x: p[0], y: p[1] });   // lower arc, near side
    }
    if (!docks.length) { rise.style.display = 'none'; motes = []; return; }
    rise.style.display = '';
    let y0 = Infinity;
    for (const d of docks) y0 = Math.min(y0, d.y);
    const half = Math.ceil(Math.max(sizeW / 2, mw / 2) + 8);
    riseBox = { x: -half, y: Math.floor(y0 - 60 * scale), w: half * 2, h: Math.ceil(my + mh * 0.62 - (y0 - 60 * scale)) };
    rise.width = riseBox.w * dpr; rise.height = riseBox.h * dpr;
    rise.style.width = riseBox.w + 'px'; rise.style.height = riseBox.h + 'px';
    rise.style.left = riseBox.x + 'px'; rise.style.top = riseBox.y + 'px';
    const n = Math.round(MOTES * scale);
    motes = Array.from({ length: n }, (_, i) => spawn(t - rand() * (RISE[1] + RIDE), i));
  }
  function spawn(born, i) {
    if (!cols.length || !docks.length) return null;
    const c = cols[(rand() * cols.length) | 0];
    const sx = c[0] + (rand() - 0.5) * 6, sy = c[1] + rand() * c[2] * 0.12;
    // a dock near overhead: weigh orbit points by closeness in x, so the word feeds the swarm above it
    let d = docks[0], best = Infinity;
    for (let j = 0; j < 10; j++) {
      const e = docks[(rand() * docks.length) | 0], cost = Math.abs(e.x - sx) * (0.6 + rand());
      if (cost < best) { best = cost; d = e; }
    }
    const dust = i % 2 === 0, glint = !dust && rand() < 0.25;
    return { born, sx, sy, d, T: RISE[0] + rand() * (RISE[1] - RISE[0]), ph: rand() * 6.28, i, dust, glint,
      s: (0.8 + rand() * 0.8) * (dust ? 0.5 : 1),
      f: 2.5 + rand() * 4,                                               // flash rate (rad/s) of a glitter flake
      hx: (rand() < 0.5 ? -1 : 1) * (2 + rand() * 4), tail: [] };       // helix: px of swirl while it climbs
  }

  // One frame of the ascent, batched by colour and alpha step: a fleck at the head, fainter specks where it was, and
  // the flickers (the same square speck, a little larger, in the lit colour) in their own paths.
  function drawRise(sw) {
    if (!rctx || !motes.length) return;
    rctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    rctx.clearRect(0, 0, riseBox.w, riseBox.h);
    rctx.translate(-riseBox.x, -riseBox.y);
    const streak = riseTones.map(() => [new Path2D(), new Path2D(), new Path2D()]);   // [tone][alpha step]
    const fleck = riseTones.map(() => [new Path2D(), new Path2D(), new Path2D()]);
    const flick = [new Path2D(), new Path2D(), new Path2D()];
    for (let i = 0; i < motes.length; i++) {
      let m = motes[i];
      if (!m) { m = motes[i] = spawn(t, i); if (!m) continue; }
      const age = t - m.born;
      if (age < 0) continue;
      if (age > m.T + RIDE) { motes[i] = spawn(t, i); continue; }
      const ring = rings[m.d.k];
      let x, y, a, u;
      if (age < m.T) {
        u = age / m.T;
        const e = u * u * (3 - 2 * u);                                  // lift off slowly, glide in to the dock
        const q = project(ring, m.d.a, 0, 0, sw);
        const cx = m.sx + Math.sin(m.ph) * 14 * scale, cy = m.sy - (m.sy - q[1]) * 0.6;   // control: above the letter
        const v = 1 - e;
        x = v * v * m.sx + 2 * v * e * cx + e * e * q[0];
        y = v * v * m.sy + 2 * v * e * cy + e * e * q[1];
        x += Math.sin(t * 1.9 + m.ph) * 2.2 * scale * v;                // a flicker of drift while it is loose
        x += Math.sin(u * Math.PI * 3 + m.ph) * m.hx * scale * v;          // and a swirl, unwinding as it docks
        a = Math.min(1, u / 0.08);                                       // fades in as it leaves the letter
      } else {
        u = 1;
        const r = (age - m.T) / RIDE;
        const q = project(ring, m.d.a + ring.w * (age - m.T), 0, 0, sw);   // rides the orbit, then fades into it
        x = q[0]; y = q[1]; a = 1 - r;
      }
      const tone = Math.min(riseTones.length - 1, (u * riseTones.length) | 0);
      const fl = m.dust ? 1 : Math.pow(0.5 + 0.5 * Math.sin(t * m.f + m.ph), 3);   // glitter: dim, then a brief flash
      const af = a * (m.dust ? 0.85 : 0.3 + 0.7 * fl);
      const step = af > 0.66 ? 2 : af > 0.33 ? 1 : 0;
      const z = (m.s * (0.9 + 0.5 * u)) * scale + (m.dust ? 0.25 : 0.5);
      fleck[tone][step].rect(x - z / 2, y - z / 2, z, z);
      if (m.glint && fl > 0.5) {                                         // the flicker: the speck itself catches the light
        const w = z * (1 + 0.4 * fl);
        flick[step].rect(x - w / 2, y - w / 2, w, w);
      }
      const tl = m.tail;
      if (tl.length && Math.hypot(x - tl[tl.length - 1][0], y - tl[tl.length - 1][1]) > 30) tl.length = 0;   // a respawn
      for (let j = tl.length - 2, g = 0.62; j >= 0; j -= 2, g *= 0.6) {   // ghost specks: the dust it sheds as it climbs
        const w = z * g;
        streak[tone][Math.max(0, step - 1)].rect(tl[j][0] - w / 2, tl[j][1] - w / 2, w, w);
      }
      tl.push([x, y]); if (tl.length > TAIL) tl.shift();
    }
    for (let k = 0; k < riseTones.length; k++) for (let j = 0; j < 3; j++) {
      rctx.strokeStyle = rctx.fillStyle = riseTones[k];
      rctx.globalAlpha = 0.22 + 0.16 * j; rctx.fill(streak[k][j]);
      rctx.globalAlpha = 0.42 + 0.27 * j; rctx.fill(fleck[k][j]);
    }
    rctx.fillStyle = colors.lit;
    for (let j = 0; j < 3; j++) { rctx.globalAlpha = 0.4 + 0.28 * j; rctx.fill(flick[j]); }
    rctx.globalAlpha = 1;
  }

  function build() {
    rnd = 7;
    rings = RINGS.map(([r, node, trains, per], k) => {
      const sats = [];
      const step = 0.026 * 252 / r;                              // the same ~6.5 px pitch on every ring
      for (let j = 0; j < trains; j++) {
        const head = (j / trains) * Math.PI * 2 + k * 0.9 + rand() * 0.4;
        const len = per - 3 + Math.round(rand() * 6);
        for (let i = 0; i < len; i++) {
          const edge = Math.min(i, len - 1 - i);               // trains taper: smaller panels at both ends
          sats.push({ a: head + i * step, s: Math.min(1, 0.55 + edge * 0.15) });
        }
      }
      const dir = k === 0 || k % 2 ? 1 : -1;                     // mirrored pairs counter-rotate
      return {
        r, node0: node * Math.PI / 180, R: r, node: 0, inc: 1.2,
        w: dir * 0.15 * Math.pow(200 / r, 1.5),                   // Kepler: smaller orbits run faster
        sats,
        dust: Array.from({ length: 26 + Math.round(r / 12) }, () => ({ a: rand() * Math.PI * 2, dr: (rand() - 0.5) * 7, dz: (rand() - 0.5) * 5, s: 0.5 + rand() * 0.5 })),
      };
    });
    wrap = document.createElement('div');
    wrap.className = 'dyson-swarm';
    wrap.setAttribute('aria-hidden', 'true');
    back = document.createElement('canvas'); back.className = 'dyson-back';
    front = document.createElement('canvas'); front.className = 'dyson-front';
    rise = document.createElement('canvas'); rise.className = 'dyson-rise';
    wrap.append(back, rise, front);
    host.appendChild(wrap);
    bctx = back.getContext('2d'); fctx = front.getContext('2d'); rctx = rise.getContext('2d');
    colors = readColors();
    layout();
  }

  // 3D point on a ring at angle a, radial offset dr, height dz -> screen [x, y, z] (z > 0 = toward the viewer).
  // sw in [-1, 1]: the breath, which opens and closes each mirrored pair's tilt together.
  function project(ring, a, dr, dz, sw) {
    const R = ring.R + dr * scale;
    const x = R * Math.cos(a), y = R * Math.sin(a), z = dz * scale;
    const ci = Math.cos(ring.inc), si = Math.sin(ring.inc);
    const y1 = y * ci - z * si, z1 = y * si + z * ci;              // tilt about x
    const n = ring.node * (1 + SWAY * sw), cn = Math.cos(n), sn = Math.sin(n);
    return [x * cn - y1 * sn, x * sn + y1 * cn, z1];               // then turn about the view axis
  }
  // Fast projection when ring's per-frame trig (ci, si, cn, sn) is hoisted once outside the loop.
  function projectFast(R, a, dzScaled, ci, si, cn, sn) {
    const x = R * Math.cos(a), y = R * Math.sin(a);
    const y1 = y * ci - dzScaled * si, z1 = y * si + dzScaled * ci;
    return [x * cn - y1 * sn, x * sn + y1 * cn, z1];
  }
  const band = (z, R) => Math.max(0, Math.min(BANDS - 1, ((z / R + 1) / 2 * BANDS) | 0));

  // One frame, batched: every primitive goes into a path keyed by layer (back/front) and depth band, then each path
  // is filled or stroked once: ~40 draw calls a frame (the unbatched v1 swarm cost ~110 ms of main thread per second).
  function draw() {
    for (const c of [bctx, fctx]) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, sizeW, sizeH); c.translate(sizeW / 2, sizeH / 2); }
    const sw = Math.sin(t * 0.21);
    const mk = () => Array.from({ length: BANDS }, () => new Path2D());
    const P = [0, 1].map(() => ({ orbit: mk(), panel: mk(), dust: mk(), glint: new Path2D() }));
    for (const ring of rings) {
      const R = ring.R;
      const ci = Math.cos(ring.inc), si = Math.sin(ring.inc);
      const n = ring.node * (1 + SWAY * sw), cn = Math.cos(n), sn = Math.sin(n);
      let p0 = projectFast(R, 0, 0, ci, si, cn, sn);
      for (let i = 1; i <= 128; i++) {
        const p1 = projectFast(R, (i / 128) * Math.PI * 2, 0, ci, si, cn, sn), z = (p0[2] + p1[2]) / 2;
        const o = P[z < 0 ? 0 : 1].orbit[band(z, R)];
        o.moveTo(p0[0], p0[1]); o.lineTo(p1[0], p1[1]);
        p0 = p1;
      }
      const spin = t * ring.w;
      for (const d of ring.dust) {
        const p = projectFast(R + d.dr * scale, d.a + spin * 0.9, d.dz * scale, ci, si, cn, sn), k = band(p[2], R);
        const s = d.s * (0.7 + 0.12 * k) * scale + 0.25;
        P[p[2] < 0 ? 0 : 1].dust[k].rect(p[0] - s / 2, p[1] - s / 2, s, s);
      }
      for (const s of ring.sats) {
        const a = s.a + spin;
        const p = projectFast(R, a, 0, ci, si, cn, sn), k = band(p[2], R);
        const near = 0.75 + 0.5 * (p[2] / R + 1) / 2;                 // perspective: x0.75 far .. x1.25 near
        const hw = (1.5 * s.s * near) * scale + 0.35, hh = (1.0 * s.s * near) * scale + 0.3;
        // panel axes: along the orbit (tangent) and across it (out of the ring plane), both projected from 3D
        const ta = projectFast(R, a + 0.001, 0, ci, si, cn, sn), nb = projectFast(R, a, scale, ci, si, cn, sn);
        let tx = ta[0] - p[0], ty = ta[1] - p[1]; const tl = Math.hypot(tx, ty, ta[2] - p[2]) || 1; tx /= tl; ty /= tl;
        let nx = nb[0] - p[0], ny = nb[1] - p[1]; const nl = Math.hypot(nx, ny, nb[2] - p[2]) || 1; nx /= nl; ny /= nl;
        const q = P[p[2] < 0 ? 0 : 1].panel[k];
        q.moveTo(p[0] + tx * hw + nx * hh, p[1] + ty * hw + ny * hh);
        q.lineTo(p[0] - tx * hw + nx * hh, p[1] - ty * hw + ny * hh);
        q.lineTo(p[0] - tx * hw - nx * hh, p[1] - ty * hw - ny * hh);
        q.lineTo(p[0] + tx * hw - nx * hh, p[1] + ty * hw - ny * hh);
        q.closePath();
        // far side, square-on to us: the panel's sun-facing side flashes
        if (p[2] < -R * 0.8 && s.s === 1) P[0].glint.rect(p[0] - 0.7, p[1] - 0.7, 1.4, 1.4);
      }
    }
    [bctx, fctx].forEach((c, layer) => {
      const L = P[layer];
      for (let k = 0; k < BANDS; k++) {
        const f = k / (BANDS - 1);                                     // 0 far .. 1 near
        c.strokeStyle = c.fillStyle = tones[k];
        c.lineWidth = 0.4 + 0.7 * f;
        c.globalAlpha = 0.1 + 0.28 * f; c.stroke(L.orbit[k]);
        c.globalAlpha = 0.16 + 0.3 * f; c.fill(L.dust[k]);
        c.globalAlpha = 0.48 + 0.42 * f; c.fill(L.panel[k]);
      }
      if (layer === 0) { c.globalAlpha = 0.9; c.fillStyle = colors.lit; c.fill(L.glint); }
      c.globalAlpha = 1;
    });
    drawRise(sw);
  }

  function stopLoop() {
    if (timer) { clearTimeout(timer); timer = 0; }
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  function scheduleNext() {
    if (timer || raf || !wrap || !isMotionTheme() || !heroActivity.active() || mqReduce.matches) return;
    const wait = Math.max(16, Math.round(1000 / FPS - (performance.now() - last)));
    timer = setTimeout(() => {
      timer = 0;
      if (!raf && wrap && isMotionTheme() && heroActivity.active() && !mqReduce.matches) {
        raf = requestAnimationFrame(frame);
      }
    }, wait);
  }
  function frame(now) {
    raf = 0;
    if (!wrap || !isMotionTheme() || !heroActivity.active() || mqReduce.matches) return;
    if (!document.documentElement.classList.contains('is-theme-wipe')) {
      t += Math.min(now - last, 100) / 1000;
      last = now;
      draw();
    }
    scheduleNext();
  }

  let layoutDirty = false;
  function sync() {
    const want = isMotionTheme();
    if (want && !wrap) build();
    if (!wrap) return;
    if (!want) {
      stopLoop();
      wrap.style.display = 'none';
      return;
    }
    wrap.style.display = '';
    if (layoutDirty) { layoutDirty = false; layout(); }
    colors = readColors();
    draw();                                                          // reduced motion: this still frame only
    if (heroActivity.active() && !mqReduce.matches) {
      if (!raf && !timer) { last = performance.now(); scheduleNext(); }
    } else {
      stopLoop();
    }
  }

  // Let Frame 1 commit hero text & posters before building and painting the 3D swarm canvases.
  requestAnimationFrame(() => requestAnimationFrame(sync));
  document.addEventListener('lovespark:theme', sync);
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', sync);
  heroActivity.subscribe(sync);
  let rz = 0;
  addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => {
      if (!wrap) return;
      if (isMotionTheme()) { layout(); draw(); }
      else { layoutDirty = true; }
    }, 150);
  });
})();

// ══════════════════════════════════════════════════════════════════════════════
// DESTINY SPECKS — fine gold sparkle on and just around the primary hero CTA
// (Qwen Guide), all themes, like the wordmark's speck shimmer: tiny dots that
// twinkle in place and creep a few px outward. ~40 spans, CSS keyframes only.
// Not built under reduced motion; paused with the shared hero visibility gate.
// ══════════════════════════════════════════════════════════════════════════════
(function initDestinySpecks() {
  const host = document.querySelector('.hero-cta--primary');
  if (!host) return;

  const COUNT = 40;
  const COLORS = ['#fff4d6', '#f7e2a6', '#efd08a'];
  let specks = null;

  function build() {
    specks = document.createElement('span');
    specks.className = 'destiny-specks';
    specks.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < COUNT; i++) {
      // scattered over the face and a thin halo past the edge (percent box)
      const x = -4 + Math.random() * 108;
      const y = -14 + Math.random() * 128;
      const dx = (x - 50) * 0.06;   // a few px outward, no further
      const dy = (y - 50) * 0.08;
      const size = (0.5 + Math.random() * 0.6).toFixed(2);
      const dot = document.createElement('span');
      dot.style.cssText =
        `left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;width:${size}px;height:${size}px;` +
        `--dx:${dx.toFixed(1)}px;--dy:${dy.toFixed(1)}px;--c:${COLORS[i % COLORS.length]};` +
        `animation-duration:${(1.8 + Math.random() * 2.4).toFixed(2)}s;` +
        `animation-delay:${(-Math.random() * 4).toFixed(2)}s;`;
      specks.appendChild(dot);
    }
    host.appendChild(specks);
  }

  function sync() {
    const want = !mqReduce.matches;
    if (want && !specks) build();
    if (!want && specks) { specks.remove(); specks = null; }
    if (specks) specks.classList.toggle('is-paused', !heroActivity.active());
  }

  sync();
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', sync);
  heroActivity.subscribe(sync);
})();

// ══════════════════════════════════════════════════════════════════════════════
// CARD SPOTLIGHT + TILT — one delegated, passive pointermove, throttled to one
// rAF. Sets --mx/--my (spotlight position on .card-body) and --rx/--ry (-1..1,
// scaled by the theme's --tilt-max in CSS) on the hovered card. Only for a
// hover-capable fine pointer with motion allowed; touch never tilts.
// ══════════════════════════════════════════════════════════════════════════════
(function initCardSpotlight() {
  let pending = null;
  let active = null;

  function reset(card) {
    if (!card) return;
    ['--mx', '--my', '--rx', '--ry'].forEach(k => { card.style.removeProperty(k); });
  }

  function frame() {
    const e = pending;
    pending = null;
    const card = e.target instanceof Element ? e.target.closest('.win98-card') : null;
    if (card !== active) { reset(active); active = card; }
    if (!card) return;
    const box = card.getBoundingClientRect();
    const body = card.querySelector('.card-body');
    const bb = body ? body.getBoundingClientRect() : box;
    const nx = (e.clientX - box.left) / box.width;   // 0..1
    const ny = (e.clientY - box.top) / box.height;
    card.style.setProperty('--rx', ((nx - 0.5) * 2).toFixed(3));
    card.style.setProperty('--ry', ((ny - 0.5) * 2).toFixed(3));
    const z = pageZoom();   // pointer and rects are screen px; --mx/--my are read as layout px
    card.style.setProperty('--mx', ((e.clientX - bb.left) / z).toFixed(0) + 'px');
    card.style.setProperty('--my', ((e.clientY - bb.top) / z).toFixed(0) + 'px');
  }

  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || mqReduce.matches || !mqFine.matches) {
      if (active) { reset(active); active = null; }
      return;
    }
    if (!pending) requestAnimationFrame(frame);
    pending = e;
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', () => { reset(active); active = null; }, { passive: true });
})();

// ══════════════════════════════════════════════════════════════════════════════
// IN-PAGE LINKS — skip link, site bar, hero CTAs. Smooth unless reduced motion;
// the sticky bar offset comes from `scroll-padding-top` in CSS. Focus moves to
// the target so keyboard and screen-reader users land where they jumped.
// ══════════════════════════════════════════════════════════════════════════════
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', e => {
    const id = link.getAttribute('href').slice(1);
    const target = id && document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: mqReduce.matches ? 'auto' : 'smooth', block: 'start' });
    if (!target.matches('a[href], button, input, select, textarea, summary, [tabindex]')) {
      target.setAttribute('tabindex', '-1');
    }
    target.focus({ preventScroll: true });
    if (history.replaceState) history.replaceState(null, '', '#' + id);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// SITE BAR — one IntersectionObserver marks the section in view with
// aria-current on its nav link; a 1px sentinel above the bar flips
// data-stuck once the page scrolls (CSS scroll-state queries do the same
// natively where supported). No scroll listener.
// ══════════════════════════════════════════════════════════════════════════════
(function initSiteBar() {
  if (!('IntersectionObserver' in window)) return;
  const bar = document.querySelector('.site-bar');
  const sentinel = document.querySelector('.site-bar-sentinel');
  if (bar && sentinel) {
    new IntersectionObserver(([entry]) => {
      bar.toggleAttribute('data-stuck', !entry.isIntersecting);
    }).observe(sentinel);
  }

  const links = new Map();
  document.querySelectorAll('.site-nav-link[href^="#"]').forEach(a => {
    const section = document.getElementById(a.getAttribute('href').slice(1));
    if (section) links.set(section, a);
  });
  if (!links.size) return;

  const visible = new Set();
  const order = [...links.keys()];
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) visible.add(en.target);
      else visible.delete(en.target);
    });
    // The last section (document order) crossing the band wins.
    const current = order.filter(sec => visible.has(sec)).pop();
    links.forEach((a, sec) => {
      if (sec === current) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }, { rootMargin: '-35% 0px -60% 0px' });
  order.forEach(sec => { io.observe(sec); });
})();

// ══════════════════════════════════════════════════════════════════════════════
// HERO MARKS — true-alpha RGBA posters + WebGL1 alpha-keyed video compositor.
// Why this architecture (2026-12-12):
//   1. Hardware video overlays in macOS/iOS Safari (AVSampleBufferDisplayLayer)
//      and Firefox (WebRender CoreAnimation) bypass CSS SVG filter: url(#...)
//      and mix-blend-mode on <video>, leaving opaque rectangles around marks.
//   2. On Chrome/Safari, direct on-screen WebGL1 (preserveDrawingBuffer: true)
//      runs in ~0.1 ms/frame with zero GPU-to-CPU readbacks and zero long tasks.
//   3. On Firefox, a shared offscreen WebGL1 shader blitted to visible 2D
//      canvases (~3 ms/frame) guarantees clean compositing under both hardware
//      ANGLE-Metal and software/headless WebRender.
// Reduced motion / no-WebGL / blocked autoplay / pre-load: crisp RGBA posters.
// ══════════════════════════════════════════════════════════════════════════════
(function gateHeroMarks() {
  const stages = [...document.querySelectorAll('.heart-mark[data-mark], .hero-mark[data-mark]')];
  if (!stages.length) return;
  const root = document.documentElement;
  const probe = document.createElement('video');
  // Safari hardware H.264 -> WebGL texImage2D is rock-solid; Chrome/Firefox prefer smaller VP9 WebM.
  const isSafari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
  const isFirefox = /firefox/i.test(navigator.userAgent);
  const preferWebm = !isSafari && !!(probe.canPlayType && probe.canPlayType('video/webm; codecs="vp9"'));
  let mediaReady = document.readyState === 'complete';

  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*0.5+0.5,0.5-p.y*0.5);gl_Position=vec4(p,0.0,1.0);}';
  const FS =
    'precision mediump float;uniform sampler2D u_tex;uniform vec3 u_col;uniform int u_mode;uniform int u_shape;varying vec2 v;' +
    'float edgeMask(){' +
    'if(u_shape==1){float r=length(v-0.5)/0.70710678;if(r<=0.50)return 1.0;if(r<=0.62)return 1.0-0.4*(r-0.50)/0.12;if(r<=0.75)return 0.6*(1.0-(r-0.62)/0.13);return 0.0;}' +
    'if(u_shape==2){float r=length(vec2((v.x-0.5)/0.70,(v.y-0.5)/0.58));if(r<=0.54)return 1.0;if(r<=0.76)return 1.0-0.55*(r-0.54)/0.22;if(r<=0.92)return 0.45*(1.0-(r-0.76)/0.16);return 0.0;}' +
    'return smoothstep(0.0,0.04,min(v.x,1.0-v.x))*smoothstep(0.0,0.08,min(v.y,1.0-v.y));}' +
    'void main(){vec4 c=texture2D(u_tex,v);float l=dot(c.rgb,vec3(0.2126,0.7152,0.0722));float em=edgeMask();' +
    'if(u_mode==0){float a=clamp(6.0*(0.865-l),0.0,1.0)*em;gl_FragColor=vec4(u_col*a,a);}' +
    'else if(u_mode==1){float a=smoothstep(0.09,0.58,l)*em;vec3 k=clamp(c.rgb/max(a,0.15),0.0,1.0);gl_FragColor=vec4(k*a,a);}' +
    'else{float a=smoothstep(0.90,0.30,l)*em;vec3 k=clamp((c.rgb-(1.0-a))/max(a,0.15),0.0,1.0);gl_FragColor=vec4(k*a,a);}}';

  function currentKoreanTint() {
    if (root.classList.contains('theme-kr-neon')) return { key: 'Neon', rgb: [0.243, 0.941, 0.863] };
    if (root.classList.contains('theme-kr-gingham')) return { key: 'Berry', rgb: [0.639, 0.063, 0.290] };
    return { key: 'Teal', rgb: [0.059, 0.710, 0.647] };
  }

  const GL_OPTS = { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true };

  function buildGL(cv) {
    let gl;
    try { gl = cv.getContext('webgl', GL_OPTS); } catch (_) { return null; }
    if (!gl) return null;
    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    }
    const vs = compile(gl.VERTEX_SHADER, VS), fs = compile(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const locP = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(locP);
    gl.vertexAttribPointer(locP, 2, gl.FLOAT, false, 0, 0);
    gl.clearColor(0, 0, 0, 0);
    return {
      gl, prog, lost: false,
      uCol: gl.getUniformLocation(prog, 'u_col'),
      uMode: gl.getUniformLocation(prog, 'u_mode'),
      uShape: gl.getUniformLocation(prog, 'u_shape'),
    };
  }

  function makeTex(g) {
    const t = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, t);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    return t;
  }

  // Firefox-only shared offscreen WebGL1 scratch canvas (1200x480) blitted to visible 2D canvases.
  const GL_W = 1200, GL_H = 480;
  let ffCanvas = null, ffState = null, glUnavailable = false;
  function initFirefoxGL() {
    if (glUnavailable) return null;
    if (ffState && !ffState.lost) return ffState;
    if (!ffCanvas) {
      ffCanvas = document.createElement('canvas');
      ffCanvas.width = GL_W; ffCanvas.height = GL_H;
      ffCanvas.addEventListener('webglcontextlost', e => {
        e.preventDefault();
        if (ffState) ffState.lost = true;
        items.forEach(it => { it.onContextLost(); });
      });
      ffCanvas.addEventListener('webglcontextrestored', () => {
        ffState = null;
        items.forEach(it => { it.onContextRestored(); });
      });
    }
    ffState = buildGL(ffCanvas);
    if (!ffState) { glUnavailable = true; return null; }
    ffState.gl.enable(ffState.gl.SCISSOR_TEST);
    return ffState;
  }

  function themeShowsStage(st) {
    if (root.classList.contains('theme-retro')) return false;
    const kind = st.dataset.mark;
    if (kind === 'basalt') return root.classList.contains('theme-basalt');
    if (kind === 'parchment') return root.classList.contains('theme-parchment');
    return !root.classList.contains('theme-basalt') && !root.classList.contains('theme-parchment');
  }

  const items = stages.map(st => {
    const kind = st.dataset.mark;
    const mode = kind === 'basalt' ? 1 : kind === 'parchment' ? 2 : 0;
    const shape = kind === 'heart' ? 1 : kind === 'pastel' ? 2 : 0;
    const poster = st.querySelector('.mark-poster');
    const canvas = st.querySelector('.mark-canvas');
    const ctx2d = (isFirefox && canvas) ? canvas.getContext('2d') : null;
    const video = st.querySelector('.mark-video');
    let ownGL = null, tex = null, texGL = null, hasFrame = false, raf = 0, vfc = 0, lastDraw = 0;

    function stopLoop() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (vfc && video && video.cancelVideoFrameCallback) { video.cancelVideoFrameCallback(vfc); vfc = 0; }
    }

    if (!isFirefox && canvas) {
      canvas.addEventListener('webglcontextlost', e => {
        e.preventDefault();
        if (ownGL) ownGL.lost = true;
        item.onContextLost();
      });
      canvas.addEventListener('webglcontextrestored', () => {
        ownGL = null;
        item.onContextRestored();
      });
    }
    if (video) {
      const kick = () => { if (!raf && !vfc && !video.paused) pump(); };
      video.addEventListener('playing', kick);
      video.addEventListener('loadeddata', kick);
    }

    function getGL() {
      if (glUnavailable) return null;
      if (isFirefox) return ctx2d ? initFirefoxGL() : null;
      if (ownGL && !ownGL.lost) return ownGL;
      if (!canvas) return null;
      ownGL = buildGL(canvas);
      if (!ownGL) { glUnavailable = true; return null; }
      ownGL.gl.viewport(0, 0, canvas.width, canvas.height);
      return ownGL;
    }

    function ensureTex(s) {
      if (tex && texGL === s.gl) return tex;
      tex = makeTex(s.gl);
      texGL = s.gl;
      hasFrame = false;
      return tex;
    }

    function render(rgb) {
      const s = getGL();
      if (!s || !hasFrame || !tex || texGL !== s.gl) return false;
      const g = s.gl, w = canvas.width, h = canvas.height;
      g.useProgram(s.prog);
      g.bindTexture(g.TEXTURE_2D, tex);
      g.uniform1i(s.uMode, mode);
      g.uniform1i(s.uShape, shape);
      if (rgb) g.uniform3f(s.uCol, rgb[0], rgb[1], rgb[2]);
      if (isFirefox) {
        g.viewport(0, GL_H - h, w, h);
        g.scissor(0, GL_H - h, w, h);
      }
      g.clear(g.COLOR_BUFFER_BIT);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      if (isFirefox && ctx2d) {
        ctx2d.clearRect(0, 0, w, h);
        ctx2d.drawImage(ffCanvas, 0, 0, w, h, 0, 0, w, h);
      }
      return true;
    }

    function uploadAndRender(rgb) {
      if (!video || video.readyState < 2 || !video.videoWidth) return false;
      const s = getGL();
      if (!s) return false;
      const t = ensureTex(s);
      try {
        s.gl.bindTexture(s.gl.TEXTURE_2D, t);
        s.gl.texImage2D(s.gl.TEXTURE_2D, 0, s.gl.RGBA, s.gl.RGBA, s.gl.UNSIGNED_BYTE, video);
        hasFrame = true;
        return render(rgb);
      } catch (_) { return false; }
    }

    function pump() {
      if (!themeShowsStage(st) || mqReduce.matches || !heroActivity.active() || !video || !video.getAttribute('src') || video.paused) {
        stopLoop();
        return;
      }
      if (!getGL()) return;
      if (!root.classList.contains('is-theme-wipe')) {
        const rgb = mode === 0 ? currentKoreanTint().rgb : null;
        if (uploadAndRender(rgb)) st.classList.add('is-video-live');
      }
      if (video.requestVideoFrameCallback) {
        vfc = video.requestVideoFrameCallback(() => { vfc = 0; pump(); });
      } else {
        raf = requestAnimationFrame(now => {
          raf = 0;
          if (now - lastDraw >= 40) lastDraw = now;
          pump();
        });
      }
    }

    const item = {
      st, kind, mode, poster, video,
      onContextLost() {
        tex = null; texGL = null; hasFrame = false;
        stopLoop();
        st.classList.remove('is-video-live');
      },
      onContextRestored() {
        tex = null; texGL = null; hasFrame = false;
        item.sync();
      },
      sync() {
        const show = themeShowsStage(st);
        const wiping = root.classList.contains('is-theme-wipe');
        if (!show) {
          stopLoop();
          st.classList.remove('is-video-live');
          if (video && video.getAttribute('src')) {
            video.pause();
            // Defer heavy decoder teardown (video.load) until after the View Transition wipe ends.
            if (!wiping) { video.removeAttribute('src'); video.load(); }
          }
          return;
        }
        // Always keep the true-alpha poster synced to the active theme color.
        if (poster) {
          if (poster.loading === 'lazy') poster.loading = 'eager';
          if (poster.dataset.posterTeal) {
            const wantPoster = poster.dataset['poster' + currentKoreanTint().key];
            if (wantPoster && poster.getAttribute('src') !== wantPoster) poster.src = wantPoster;
          }
        }
        // Re-tint an already-live frame synchronously (< 0.1 ms) for instant View Transitions.
        if (mode === 0 && hasFrame && st.classList.contains('is-video-live')) {
          render(currentKoreanTint().rgb);
        }
        if (mqReduce.matches) {
          stopLoop();
          st.classList.remove('is-video-live');
          if (video && video.getAttribute('src')) { video.pause(); if (!wiping) { video.removeAttribute('src'); video.load(); } }
          return;
        }
        // Never spin up a cold WebGL context/shader compile or start video decode mid-View-Transition;
        // the pre-warmed true-alpha poster holds frame 0 seamlessly until lovespark:wipe-end fires.
        if (wiping || !mediaReady || !video) return;
        if (!getGL()) return; // WebGL unavailable: keep crisp true-alpha poster, don't download video
        const wantSrc = (preferWebm && video.dataset.srcWebm) ? video.dataset.srcWebm : video.dataset.src;
        if (!video.getAttribute('src') && wantSrc) video.setAttribute('src', wantSrc);
        if (!heroActivity.active()) {
          stopLoop();
          video.autoplay = false;
          if (!video.paused) video.pause();
          return;
        }
        if (video.paused) {
          video.autoplay = true;
          const p = video.play();
          if (p && p.catch) p.catch(() => { stopLoop(); });
        }
        if (!raf && !vfc) pump();
      }
    };
    return item;
  });

  let wipeRaf = 0;
  function syncAll() { items.forEach(it => { it.sync(); }); }
  function onWipeEnd() {
    cancelAnimationFrame(wipeRaf);
    wipeRaf = requestAnimationFrame(syncAll);
  }
  syncAll();
  if (!mediaReady) window.addEventListener('load', () => { mediaReady = true; syncAll(); }, { once: true });
  document.addEventListener('lovespark:theme', () => { mediaReady = true; cancelAnimationFrame(wipeRaf); syncAll(); });
  document.addEventListener('lovespark:wipe-end', onWipeEnd);
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', syncAll);
  heroActivity.subscribe(syncAll);
})();

// ══════════════════════════════════════════════════════════════════════════════
// RETRO EFFECTS — the original arcade theme's sparkle field, cursor spark trail
// and starburst (restored 2026-12-04 from 929a199, where they ran on every page
// load). Now nothing is built until retro is on, and it is all removed again on
// a switch away. Field + starburst need motion allowed; the trail also needs a
// hover-capable fine pointer. Styling: styles.css (#sparkle-field,
// #cursor-sparks, .starburst) and archive/styles-retro.css.
// ══════════════════════════════════════════════════════════════════════════════
(function retroEffects() {
  const root = document.documentElement;
  const orb = document.querySelector('.heart-orb');   // the starburst centres on the heart
  const GLYPHS = ['✦', '★', '♡', '✿', '⋆', '✧'];
  const COLORS = ['#FF4FB3', '#FF79C6', '#FFF5B5', '#C5E1FF', '#B5F0E2'];
  let field = null, burst = null, trail = null, pool = [], next = 0, lastTime = 0;

  function el(tag, props) { return Object.assign(document.createElement(tag), props); }

  function buildField() {
    field = el('div', { id: 'sparkle-field' });
    field.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 48; i++) {
      const color = COLORS[Math.floor(Math.random() * COLORS.length)];
      const s = el('span', { textContent: GLYPHS[i % GLYPHS.length] });
      s.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;` +
        `font-size:${(9 + Math.random() * 12).toFixed(1)}px;color:${color};text-shadow:0 0 8px ${color};` +
        `animation:sparkleTwinkle ${(3 + Math.random() * 4).toFixed(2)}s ease-in-out infinite;` +
        `animation-delay:-${(Math.random() * 6).toFixed(2)}s;`;
      field.append(s);
    }
    document.body.prepend(field);
  }
  function buildBurst() {
    if (!orb) return;
    burst = el('div', { className: 'starburst-wrap' });
    burst.setAttribute('aria-hidden', 'true');
    burst.append(el('div', { className: 'starburst' }), el('div', { className: 'starburst starburst-slow' }));
    orb.prepend(burst);
  }

  function spark(x, y) {
    const s = pool[next];
    next = (next + 1) % pool.length;
    const color = COLORS[Math.floor(Math.random() * 4)];
    s.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
    s.style.cssText = `left:${x}px;top:${y}px;font-size:${(9 + Math.random() * 7).toFixed(1)}px;` +
      `color:${color};text-shadow:0 0 6px ${color};`;
    s.getAnimations().forEach(a => { a.cancel(); });
    s.animate([
      { transform: 'translate(0, 0) scale(0.6)', opacity: 1 },
      { transform: `translate(${((Math.random() - 0.5) * 50).toFixed(0)}px, ${(-(20 + Math.random() * 40)).toFixed(0)}px) scale(1.4)`, opacity: 0 },
    ], { duration: 800, easing: 'ease-out', fill: 'forwards' });
  }
  function onMove(e) {
    if (e.timeStamp - lastTime < 60) return;
    lastTime = e.timeStamp;
    const z = pageZoom();
    spark(e.clientX / z, e.clientY / z);
  }

  function sync() {
    const retro = root.classList.contains('theme-retro');
    const motion = retro && !mqReduce.matches;
    const wantTrail = motion && mqFine.matches && !!Element.prototype.animate;
    if (!motion && field) { field.remove(); field = null; if (burst) { burst.remove(); burst = null; } }
    if (!wantTrail && trail) {
      document.removeEventListener('pointermove', onMove);
      trail.remove(); trail = null; pool = []; next = 0;
    }
    // Wait for the 560 ms View Transition wipe to finish before mounting 48 text-shadow
    // sparkles and rotating starbursts so they don't re-rasterize the live wipe snapshot.
    if (motion && root.classList.contains('is-theme-wipe')) return;
    if (motion && !field) { buildField(); buildBurst(); }
    if (wantTrail && !trail) {
      trail = el('div', { id: 'cursor-sparks' });
      trail.setAttribute('aria-hidden', 'true');
      pool = Array.from({ length: 12 }, () => trail.appendChild(el('span')));
      document.body.prepend(trail);
      document.addEventListener('pointermove', onMove, { passive: true });
    }
  }

  sync();
  document.addEventListener('lovespark:theme', sync);
  document.addEventListener('lovespark:wipe-end', sync);
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', sync);
  if (mqFine.addEventListener) mqFine.addEventListener('change', sync);
})();

// ══════════════════════════════════════════════════════════════════════════════
// CARD CLOSE BUTTON — easter egg: card wobbles instead of closing. It's a real
// <button> (generator output), so Enter/Space trigger it too.
// ══════════════════════════════════════════════════════════════════════════════
document.querySelectorAll('.win-btn-close').forEach(btn => {
  btn.addEventListener('click', () => {
    const card = btn.closest('.win98-card');
    if (!card) return;
    card.style.animation = 'none';
    card.offsetHeight; // force reflow
    card.style.animation = 'cardWobble 0.4s ease';
    card.addEventListener('animationend', () => { card.style.animation = ''; }, { once: true });
  });
});
// @keyframes cardWobble lives in styles.css.

// ══════════════════════════════════════════════════════════════════════════════
// ANCIENT GLYPHS — basalt and parchment are esoteric themes, so the cute emoji,
// hearts, flowers and sparkles become glyphs from ancient scripts (Egyptian
// hieroglyphs, runes, alchemical and planetary signs). This only wraps each
// one once: <span class="glyph-swap" data-ancient="𓆸"><span class="glyph-orig">🌸</span></span>.
// CSS decides what shows: the original everywhere, the ancient glyph in
// html.theme-basalt / html.theme-parchment. Runs over the whole page, so the
// generated gallery (data/gallery.json) needs no edits. ✕ window buttons and
// glyphs that are already ancient (☉ ☥ 𓂀, the lore) are not in the table.
// ══════════════════════════════════════════════════════════════════════════════
(function ancientGlyphs() {
  const ANCIENT = {
    '✦': '🜂',                                    // sparkle → fire rising (the lore's 🜂)
    '✨': '𓇼', '💫': '𓇼', '✶': '𓆼',             // stars → star N014, lotus-thousand M012
    '♡': '𓄣', '💕': '𓄣', '💌': '𓄣',             // hearts → ib, the heart F034
    '✿': '⧫',                                     // ornament flower → the forge lozenge (⟊⧫ cipher)
    '🌸': '𓆸', '🎀': '𓆸',                        // blossom, ribbon → lotus M009
    '📖': '𓏛', '📚': '𓏛', '✉': '𓏛',             // books, letter → papyrus roll Y001
    '📝': '𓏞',                                    // notes → scribe's kit Y003
    '🧠': '𓂀',                                    // focus → wedjat eye D010
    '🛡': 'ᛉ',                                     // privacy → algiz, rune of protection
    '🍎': '𓊽',                                    // Mac & iOS → djed pillar R011
    '🗣': '𓂋',                                    // language → mouth D021
    '🃏': '𓎆',                                    // flashcards → tally of ten V020
    '🌐': '🜨',                                    // web → alchemical verdigris
    '⚛': '☿',                                     // STEM → Mercury
    '🖨': '𓊮',                                    // 3D printer → brazier Q007
    '🔭': '𓇯',                                    // physics → sky N001
    '🧪': '🝪',                                    // lab → alembic
    '🌙': '☽',                                     // sleep → moon
    '🧩': 'ᛝ',                                     // extensions → ing rune
    '📊': '𓍝',                                    // dashboard → plumb level U038
    '🛋': '𓉐',                                    // a11y home → house O001
    '🍪': '𓏏',                                    // cookies → bread loaf X001
    '🧹': '𓂡',                                    // ad blocker → arm with stick D040
    '✂': '𓌪',                                    // link cleaner → knife T030
    '🚫': '𓂜',                                    // popup blocker → negation arms D035
    '🖱': '𓂧',                                    // cursor → hand D046
    '☕': '𓏊',                                    // coffee → jar W022
    '😎': '𓈗',                                    // cool → water N035 (the tagline's sign-off)
    '⏲': '𓇳',                                    // timer → sun disc N005
    '⏭': '𓂻',                                    // skip → walking legs D054
  };
  let wrapped = false;
  function wrapAll() {
    if (wrapped) return;
    wrapped = true;
    // Optional U+FE0F variation selector rides along with the emoji it follows.
    const re = new RegExp('(' + Object.keys(ANCIENT).join('|') + ')️?', 'gu');
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: n => {
        if (n.parentElement.closest('script, style, .lore, .glyph-swap, #sparkle-field, #cursor-sparks')) return NodeFilter.FILTER_REJECT;
        re.lastIndex = 0;
        return re.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const frag = document.createDocumentFragment();
      let last = 0;
      node.nodeValue.replace(re, (match, key, at) => {
        frag.append(node.nodeValue.slice(last, at));
        const swap = document.createElement('span');
        swap.className = 'glyph-swap';
        swap.dataset.ancient = ANCIENT[key];
        const orig = document.createElement('span');
        orig.className = 'glyph-orig';
        orig.textContent = match;
        swap.append(orig);
        frag.append(swap);
        last = at + match.length;
      });
      frag.append(node.nodeValue.slice(last));
      node.replaceWith(frag);
    });
  }
  window.__ensureAncientGlyphs = wrapAll;
  const cl = document.documentElement.classList;
  if (cl.contains('theme-basalt') || cl.contains('theme-parchment')) {
    wrapAll();
  } else {
    // Schedule right after window load so it never blocks first paint/load AND finishes
    // well before a visitor clicks basalt/cream (avoiding synchronous DOM wrap inside the View Transition).
    const idle = window.requestIdleCallback || (fn => setTimeout(fn, 200));
    const schedule = () => idle(wrapAll, { timeout: 350 });
    if (document.readyState === 'complete') schedule(); else addEventListener('load', schedule, { once: true });
  }
})();


/* Agentic Repos video: nothing is loaded from YouTube until the visitor presses play (privacy-enhanced embed). */
(() => {
  document.querySelectorAll('.video-facade[data-yt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.yt;
      if (!/^[\w-]{11}$/.test(id)) return;
      const f = document.createElement('iframe');
      f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
      f.title = btn.getAttribute('aria-label').replace(' (loads YouTube)', '');
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.allowFullscreen = true;
      btn.replaceWith(f);
      f.focus();
    });
  });
})();

/* Service worker: cache-first for versioned assets (bypasses GitHub Pages' 10-min max-age=600),
   stale-while-revalidate for unversioned images, and network-first for HTML pages on HTTPS,
   registered after load for 0 ms first-visit cost. */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.search.includes('sw=1'))) {
  const swUrl = new URL('sw.js', (document.currentScript && document.currentScript.src) || location.href).href;
  const reg = () => navigator.serviceWorker.register(swUrl, { updateViaCache: 'none' }).catch(() => {});
  if (document.readyState === 'complete') reg(); else addEventListener('load', reg, { once: true });
}
