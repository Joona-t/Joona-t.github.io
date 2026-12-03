// LoveSpark — bubble gum Y2K script.
// Theme switcher, hero videos, Dyson swarm, smooth scroll, card-close wobble.
'use strict';

// Motion / pointer gates. Reduced motion → no swarm, instant scroll, videos
// paused on their poster.
const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
const mqFine = window.matchMedia('(hover: hover) and (pointer: fine)');

// ══════════════════════════════════════════════════════════════════════════════
// THEME SWITCHER — a dropdown: four Korean themes (Holo Mochi default since
// 2026-12-03 · Seoul Y2K · Gingham Sticker · Neon Usagi), then the classic four
// (basalt · bubblegum (was 'candy') · parchment · kawaii ('pink')).
// The Korean themes reuse the bubblegum glass skin (html.theme-kr) with their own
// tokens (html.theme-kr.theme-kr-*). The FOUC-prevention script in <head> already
// applied the saved theme class (Holo Mochi when nothing is saved; kawaii = no
// class). This wires the dropdown and syncs across tabs via the storage event.
// ══════════════════════════════════════════════════════════════════════════════
(function setupThemeSwitcher() {
  const KEY = 'lovespark-theme';

  function init() {
    const root = document.documentElement;
    const toggle = document.getElementById('theme-toggle');
    const menu = document.getElementById('theme-menu');
    if (!toggle || !menu) {
      console.warn('[lovespark] theme dropdown not found');
      return;
    }
    const options = [...menu.querySelectorAll('.theme-option')];
    const nameEl = toggle.querySelector('.theme-toggle-name');
    const swatchEl = toggle.querySelector('.theme-swatch');

    const CLASSES = {
      'kr-seoul': ['theme-kr', 'theme-kr-seoul'], 'kr-gingham': ['theme-kr', 'theme-kr-gingham'],
      'kr-holo': ['theme-kr', 'theme-kr-holo'], 'kr-neon': ['theme-kr', 'theme-kr-neon'],
      basalt: ['theme-basalt'], bubblegum: ['theme-bubblegum'], parchment: ['theme-parchment'], pink: [],
    };
    const ALL = [...new Set(Object.values(CLASSES).flat())];
    const DEFAULT = 'kr-holo';

    function label(theme) {
      const o = options.find(x => x.dataset.theme === theme);
      return o ? o.childNodes[1].textContent.trim() : theme;
    }
    function sync(theme) {
      options.forEach(o => o.setAttribute('aria-checked', String(o.dataset.theme === theme)));
      nameEl.textContent = label(theme);
      swatchEl.className = `theme-swatch theme-swatch--${theme}`;
      toggle.setAttribute('aria-label', `Site theme: ${label(theme)}`);
    }
    function apply(theme) {
      if (!(theme in CLASSES)) theme = DEFAULT;
      root.classList.remove(...ALL);
      if (CLASSES[theme].length) root.classList.add(...CLASSES[theme]);  // pink (kawaii) = no class
      sync(theme);
      try { localStorage.setItem(KEY, theme); } catch (_) {}
      // Lets other modules (hero videos, swarm) react to a theme change.
      document.dispatchEvent(new CustomEvent('lovespark:theme', { detail: theme }));
    }

    const current = Object.keys(CLASSES).find(t => CLASSES[t].length && CLASSES[t].every(c => root.classList.contains(c)))
      || 'pink';
    sync(current);

    // Theme wipe: a clip-path circle grows from the theme button over a View
    // Transition. Falls back to a plain swap without the API or under reduced
    // motion. Cross-tab sync (storage event below) keeps using plain apply().
    function switchTheme(theme, from) {
      if (!document.startViewTransition || mqReduce.matches || !from) {
        apply(theme);
        return;
      }
      const r = from.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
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
      vt.finished.finally(() => root.classList.remove('is-theme-wipe'));
    }

    // Menu button pattern (WAI-ARIA APG): Enter/Space/ArrowDown open on the
    // checked item, arrows move, Home/End jump, Escape/Tab close.
    function isOpen() { return !menu.hidden; }
    function open(focusLast) {
      menu.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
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
    options.forEach(o => o.addEventListener('click', () => {
      close(true);
      const theme = o.dataset.theme;
      if (o.getAttribute('aria-checked') !== 'true') switchTheme(theme, toggle);
    }));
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
      if (e.key === KEY && e.newValue in CLASSES) apply(e.newValue);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

// ══════════════════════════════════════════════════════════════════════════════
// HERO VISIBILITY — one shared IntersectionObserver on the hero plus the page
// visibilitychange. Continuous hero motion (swarm, videos) subscribes and
// pauses while the hero is off-screen or the tab is hidden.
// ══════════════════════════════════════════════════════════════════════════════
const heroActivity = (function () {
  const subs = [];
  let inView = true;
  const hero = document.querySelector('.hero');
  const active = () => inView && !document.hidden;
  const notify = () => subs.forEach(fn => fn(active()));
  if (hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; notify(); })
      .observe(hero);
  }
  document.addEventListener('visibilitychange', notify);
  return {
    active,
    subscribe(fn) { subs.push(fn); },
  };
})();

const isMotionTheme = () => {
  const c = document.documentElement.classList;
  return !c.contains('theme-basalt') && !c.contains('theme-parchment');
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

  // [radius, inclination deg, node deg, collectors, dust]
  // [radius, inclination deg, node deg, collectors, dust]. Nodes stay within ~30deg of level and inclinations high,
  // so every orbit is a flat ellipse round the heart and clears the wordmark and tagline below it.
  const RINGS = [
    [138, 74, -26, 54, 40],
    [176, 79, 18, 66, 46],
    [214, 71, -8, 78, 52],
    [252, 80, 30, 90, 58],
    [290, 76, -32, 102, 64],
    [328, 82, 6, 114, 70],
    [366, 78, -18, 126, 76],
  ];
  const MAX_R = 366, FPS = 24;                   // the orbits are slow: 24 fps looks the same as 60

  let wrap = null, back = null, front = null, bctx = null, fctx = null;
  let rings = [], scale = 1, dpr = 1, raf = 0, last = 0, t = 0, colors = null;
  let rnd = 7;                                   // seeded: the same swarm on every visit
  const rand = () => ((rnd = (rnd * 16807) % 2147483647) - 1) / 2147483646;

  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n, d) => cs.getPropertyValue(n).trim() || d;
    return { ink: v('--swarm-ink', '#8c3862'), lit: v('--swarm-lit', '#ff4fb3'), path: v('--swarm-path', 'rgba(196,84,138,.2)') };
  }

  // Canvas = the swarm's real extent (sampled over the full sway), not a square: the rings are flat, so a square
  // canvas was mostly empty pixels to clear and composite every frame.
  let sizeW = 0, sizeH = 0;
  function layout() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);         // sub-pixel panels: 1.5x is already sharp
    scale = Math.max(0.42, Math.min(1, innerWidth / 1150));
    let mx = 0, my = 0;
    for (const ring of rings) for (const prec of [-0.12, 0, 0.12]) for (let i = 0; i < 64; i++) {
      const p = project(ring, (i / 64) * Math.PI * 2, 12, 8, prec);
      mx = Math.max(mx, Math.abs(p[0])); my = Math.max(my, Math.abs(p[1]));
    }
    sizeW = Math.ceil((mx + 12) * 2); sizeH = Math.ceil((my + 12) * 2);
    for (const c of [back, front]) {
      c.width = sizeW * dpr; c.height = sizeH * dpr;
      c.style.width = sizeW + 'px'; c.style.height = sizeH + 'px';
    }
  }

  function build() {
    rnd = 7;
    rings = RINGS.map(([r, inc, node, n, dust], k) => ({
      r, inc: inc * Math.PI / 180, node: node * Math.PI / 180,
      w: 0.22 * Math.pow(138 / r, 1.5) * (k % 2 ? -1 : 1),   // Kepler, alternating direction
      sats: Array.from({ length: n }, (_, i) => ({ a: (i / n) * Math.PI * 2 + rand() * 0.12, s: 0.8 + rand() * 0.5 })),
      dust: Array.from({ length: dust }, () => ({ a: rand() * Math.PI * 2, dr: (rand() - 0.5) * 18, dz: (rand() - 0.5) * 12, s: 0.45 + rand() * 0.7, o: 0.2 + rand() * 0.4 })),
    }));
    wrap = document.createElement('div');
    wrap.className = 'dyson-swarm';
    wrap.setAttribute('aria-hidden', 'true');
    back = document.createElement('canvas'); back.className = 'dyson-back';
    front = document.createElement('canvas'); front.className = 'dyson-front';
    wrap.append(back, front);
    host.appendChild(wrap);
    bctx = back.getContext('2d'); fctx = front.getContext('2d');
    colors = readColors();
    layout();
  }

  // 3D point on ring k at angle a, radial offset dr, height dz -> screen [x, y, z]
  function project(ring, a, dr, dz, prec) {
    const R = (ring.r + dr) * scale;
    let x = R * Math.cos(a), y = R * Math.sin(a), z = dz * scale;
    const ci = Math.cos(ring.inc), si = Math.sin(ring.inc);
    const y1 = y * ci - z * si, z1 = y * si + z * ci;            // tilt about x
    const n = ring.node + prec, cn = Math.cos(n), sn = Math.sin(n);
    return [x * cn - y1 * sn, x * sn + y1 * cn, z1];               // spin about the view axis
  }

  // One frame, batched: every primitive is added to a path keyed by layer (back/front), colour and an alpha band,
  // then each path is filled or stroked once. ~15 draw calls a frame instead of ~1,100 (2026-12-03 measurement:
  // the unbatched swarm cost ~110 ms of main thread per second, batched see BUGS_AND_ITERATIONS.md).
  const BANDS = 4;
  function draw() {
    for (const c of [bctx, fctx]) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, sizeW, sizeH); c.translate(sizeW / 2, sizeH / 2); }
    const prec = Math.sin(t * 0.045) * 0.12;                      // a slow sway, never turning an orbit upright
    const paths = [bctx, fctx].map(() => ({ orbit: new Path2D(), dust: [new Path2D(), new Path2D()],
      panel: Array.from({ length: BANDS }, () => new Path2D()), glint: new Path2D() }));
    for (const ring of rings) {
      let p0 = project(ring, 0, 0, 0, prec);
      for (let i = 1; i <= 96; i++) {
        const p1 = project(ring, (i / 96) * Math.PI * 2, 0, 0, prec);
        const o = paths[p0[2] < 0 ? 0 : 1].orbit;
        o.moveTo(p0[0], p0[1]); o.lineTo(p1[0], p1[1]);
        p0 = p1;
      }
      const spin = t * ring.w;
      for (const d of ring.dust) {
        const p = project(ring, d.a + spin * 0.93, d.dr, d.dz, prec);
        paths[p[2] < 0 ? 0 : 1].dust[d.o > 0.4 ? 1 : 0].rect(p[0] - d.s / 2, p[1] - d.s / 2, d.s, d.s);
      }
      for (const s of ring.sats) {
        const a = s.a + spin;
        const p = project(ring, a, 0, 0, prec);
        const depth = 1 + p[2] / (MAX_R * scale * 4);             // gentle perspective
        const hw = 1.9 * s.s * depth * scale + 0.45, hh = 1.15 * s.s * depth * scale + 0.35;
        // panel axes: along the orbit (tangent) and across it (ring normal), both projected from 3D
        const t1 = project(ring, a + 0.0001, 0, 0, prec);
        let tx = t1[0] - p[0], ty = t1[1] - p[1];
        const tl = Math.hypot(tx, ty, t1[2] - p[2]) || 1; tx /= tl; ty /= tl;
        const n1 = project(ring, a, 0, 1, prec);
        let nx = n1[0] - p[0], ny = n1[1] - p[1];
        const nl = Math.hypot(nx, ny, n1[2] - p[2]) || 1; nx /= nl; ny /= nl;
        const behind = p[2] < 0;
        // lit face toward us when behind the star; band = how square-on it is
        const facing = Math.abs(p[2]) / (Math.hypot(p[0], p[1], p[2]) || 1);
        const q = paths[behind ? 0 : 1].panel[behind ? Math.min(BANDS - 1, (facing * BANDS) | 0) : BANDS - 1];
        q.moveTo(p[0] + tx * hw + nx * hh, p[1] + ty * hw + ny * hh);
        q.lineTo(p[0] - tx * hw + nx * hh, p[1] - ty * hw + ny * hh);
        q.lineTo(p[0] - tx * hw - nx * hh, p[1] - ty * hw - ny * hh);
        q.lineTo(p[0] + tx * hw - nx * hh, p[1] + ty * hw - ny * hh);
        q.closePath();
        if (behind && facing > 0.86) paths[0].glint.rect(p[0] - 0.8, p[1] - 0.8, 1.6, 1.6);   // glint when square-on
      }
    }
    [bctx, fctx].forEach((c, k) => {
      const P = paths[k], behind = k === 0;
      c.globalAlpha = 1; c.strokeStyle = colors.path; c.lineWidth = 0.6; c.stroke(P.orbit);
      c.fillStyle = colors.ink;
      c.globalAlpha = behind ? 0.16 : 0.3; c.fill(P.dust[0]);
      c.globalAlpha = behind ? 0.32 : 0.55; c.fill(P.dust[1]);
      c.fillStyle = behind ? colors.lit : colors.ink;
      P.panel.forEach((path, i) => { c.globalAlpha = behind ? 0.4 + 0.45 * (i + 0.5) / BANDS : 0.7; c.fill(path); });
      if (behind) { c.globalAlpha = 0.75; c.fillStyle = '#ffffff'; c.fill(P.glint); }
      c.globalAlpha = 1;
    });
  }

  function frame(now) {
    raf = 0;
    if (!wrap || !heroActivity.active() || mqReduce.matches) return;
    if (now - last >= 1000 / FPS) { t += Math.min(now - last, 100) / 1000; last = now; draw(); }
    raf = requestAnimationFrame(frame);
  }

  function sync() {
    const want = isMotionTheme();
    if (want && !wrap) build();
    if (!want && wrap) { cancelAnimationFrame(raf); raf = 0; wrap.remove(); wrap = null; return; }
    if (!wrap) return;
    colors = readColors();
    draw();                                                          // reduced motion: this still frame only
    if (!raf && heroActivity.active() && !mqReduce.matches) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  sync();
  document.addEventListener('lovespark:theme', sync);
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', sync);
  heroActivity.subscribe(sync);
  let rz = 0;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (wrap) { layout(); draw(); } }, 150); });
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
    ['--mx', '--my', '--rx', '--ry'].forEach(k => card.style.removeProperty(k));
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
    card.style.setProperty('--mx', (e.clientX - bb.left).toFixed(0) + 'px');
    card.style.setProperty('--my', (e.clientY - bb.top).toFixed(0) + 'px');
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
    entries.forEach(en => (en.isIntersecting ? visible.add(en.target) : visible.delete(en.target)));
    // The last section (document order) crossing the band wins.
    const current = order.filter(sec => visible.has(sec)).pop();
    links.forEach((a, sec) => {
      if (sec === current) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }, { rootMargin: '-35% 0px -60% 0px' });
  order.forEach(sec => io.observe(sec));
})();

// ══════════════════════════════════════════════════════════════════════════════
// HERO VIDEOS — the markup ships `data-src` + poster only, so nothing downloads
// until this runs. A video only gets a src in the theme that shows it (and
// loses it again on a switch away): basalt shows only its charcoal-glyph
// wordmark (.hero-mark--basalt), parchment only its own, kawaii/bubblegum the rest.
// Reduced motion: src stays, playback stops and the poster frame shows.
// Without JS: poster only.
// ══════════════════════════════════════════════════════════════════════════════
(function gateVideos() {
  const videos = document.querySelectorAll('video.heart-mark, video.hero-mark');
  if (!videos.length) return;
  const root = document.documentElement;

  function themeShowsVideo(v) {
    const own = v.classList.contains('hero-mark--basalt') ? 'theme-basalt'
      : v.classList.contains('hero-mark--parchment') ? 'theme-parchment' : null;
    const active = ['theme-basalt', 'theme-parchment'].find(c => root.classList.contains(c));
    return own ? own === active : !active;
  }

  function sync() {
    videos.forEach(v => {
      if (!themeShowsVideo(v)) {
        if (v.getAttribute('src')) {
          v.pause();
          v.removeAttribute('src');
          v.load(); // drop the buffered media
        }
        return;
      }
      if (!v.getAttribute('src') && v.dataset.src) v.setAttribute('src', v.dataset.src);
      if (mqReduce.matches) {
        v.autoplay = false;
        if (!v.paused || v.currentTime > 0) { v.pause(); v.load(); } // back to the poster frame
      } else if (!heroActivity.active()) {
        v.autoplay = false;
        if (!v.paused) v.pause(); // off-screen or tab hidden: hold the current frame
      } else if (v.paused) {
        v.autoplay = true;
        const p = v.play();
        if (p && p.catch) p.catch(() => {});
      }
    });
  }

  sync();
  document.addEventListener('lovespark:theme', sync);
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', sync);
  heroActivity.subscribe(sync);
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
  // Optional U+FE0F variation selector rides along with the emoji it follows.
  const re = new RegExp('(' + Object.keys(ANCIENT).join('|') + ')️?', 'gu');
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: n => n.parentElement.closest('script, style, .lore, .glyph-swap') ? NodeFilter.FILTER_REJECT
      : (re.lastIndex = 0, re.test(n.nodeValue)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP,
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
