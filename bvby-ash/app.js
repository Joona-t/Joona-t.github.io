// Bvby Ash page: theme + font pickers, click-to-load YouTube players, Holo Mochi glyph grid background.
(() => {
  const root = document.documentElement;
  const store = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };

  // theme
  const pills = document.querySelectorAll("[data-set-theme]");
  const showTheme = () => pills.forEach((b) => { b.setAttribute("aria-pressed", String(b.dataset.setTheme === root.dataset.theme)); });
  for (const b of pills) b.addEventListener("click", () => {
    root.dataset.theme = b.dataset.setTheme; store("bvby-theme", b.dataset.setTheme); showTheme(); rain.recolor();
  });
  showTheme();

  // font
  const pick = document.getElementById("fontPick");
  pick.value = root.dataset.font || "";
  pick.addEventListener("change", () => {
    if (pick.value) root.dataset.font = pick.value; else delete root.dataset.font;
    store("bvby-font", pick.value || null);
  });

  // a scheduled song's card appears once YouTube has published it
  document.querySelectorAll("[data-live][hidden]").forEach((card) => { if (Date.now() >= Date.parse(card.dataset.live)) card.hidden = false; });

  // YouTube loads only when the visitor presses play (privacy-enhanced domain)
  document.querySelectorAll(".facade[data-yt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const f = document.createElement("iframe");
      f.src = `https://www.youtube-nocookie.com/embed/${btn.dataset.yt}?autoplay=1&rel=0`;
      f.title = btn.getAttribute("aria-label").replace(" (loads YouTube)", "");
      f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      f.allowFullscreen = true;
      btn.replaceWith(f);
    }, { once: true });
  });

  // conga line: enough Claudios to fill two screen widths, so the loop never shows an empty end at any width
  // (2026-11-22: a fixed 14 only covered ~1100 px; at 1920 px the right 795 px of the bar were empty)
  const track = document.querySelector(".conga-track");
  const SPEED = 40; // px per second
  function fillConga() {
    const one = track.firstElementChild; if (!one) return;
    const step = one.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 0);
    const perHalf = Math.ceil(track.parentElement.clientWidth / step) + 1;
    if (track.children.length !== perHalf * 2) {
      const tpl = one.cloneNode(true);
      track.replaceChildren(...Array.from({ length: perHalf * 2 }, () => tpl.cloneNode(true)));
    }
    track.style.setProperty("--conga-dur", `${(perHalf * step) / SPEED}s`);
  }
  if (track) { fillConga(); new ResizeObserver(fillConga).observe(track.parentElement); }

  // Holo Mochi glyph grid (Joona, 2026-11-30): the page background as a fixed character grid. Two drifting noise fields: one,
  // through a 4x4 Bayer threshold, picks how dense each cell's glyph is; the other picks its colour along the Holo Mochi
  // sweep, so light slides over the grid like holographic foil. Real words run through it on the grid: 音楽 music, 夢 dream,
  // 愛 love, 光 light, オーラ aura, 踊れ dance, 六七 six-seven, 電波 signal. Sprites come from an atlas and only changed cells are
  // repainted; about 12 fps, paused when hidden, one still frame under prefers-reduced-motion.
  const WORDS = ["音楽", "夢", "愛", "光", "オーラ", "踊れ", "六七", "電波", "バビーアッシュ"];
  const RAMP = [" ", "·", "˚", "+", "✧", "♡", "✦", "♥"];
  const KANA = [...new Set(WORDS.join(""))];
  const GLYPHS = [...RAMP, ...KANA];
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const TINTS = 18, CW = 20, CH = 22, FPS = 12;
  const canvas = document.getElementById("glyphRain");
  const ctx = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let dpr = 1, W = 0, H = 0, cols = 0, rows = 0, atlas = null, prev = null, drops = [], running = false, last = 0, t0 = performance.now();

  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const vnoise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

  function buildAtlas() {
    const cs = getComputedStyle(root);
    const stops = cs.getPropertyValue("--holo").trim().split(/\s+/).map(rgb);
    const alpha = parseFloat(cs.getPropertyValue("--holo-alpha")) || 0.3;
    const w = Math.ceil(CW * dpr), h = Math.ceil(CH * dpr);
    atlas = document.createElement("canvas"); atlas.width = w * GLYPHS.length; atlas.height = h * TINTS;
    const a = atlas.getContext("2d");
    a.textAlign = "center"; a.textBaseline = "middle";
    for (let k = 0; k < TINTS; k++) {
      const f = (k / TINTS) * stops.length, i = Math.floor(f), m = f - i, p = stops[i], q = stops[(i + 1) % stops.length];
      a.fillStyle = `rgb(${p.map((v, j) => Math.round(v + (q[j] - v) * m)).join(",")})`;
      GLYPHS.forEach((g, n) => {
        if (n === 0) return;
        const word = n >= RAMP.length;
        a.globalAlpha = word ? alpha : alpha * (0.35 + 0.5 * n / (RAMP.length - 1));
        a.font = `${(word ? 15 : 12) * dpr}px "Yusei Magic", "Hiragino Maru Gothic ProN", sans-serif`;
        a.fillText(g, n * w + w / 2, k * h + h / 2);
      });
    }
  }
  // words fall only in the side margins: one once ran under the kana line of the title (2026-11-30). Phones have no margin, so no words.
  const margin = () => Math.floor((W - Math.min(1360, parseFloat(getComputedStyle(root).getPropertyValue("--page-w")) || 1180)) / 2 / CW) - 1;
  function newDrop(first) {
    const m = margin(), c = (Math.random() * m) | 0;
    return { c: Math.random() < 0.5 ? c : cols - 1 - c, y: first ? Math.random() * rows : -8, v: 0.8 + Math.random() * 1.6, word: [...WORDS[(Math.random() * WORDS.length) | 0]] };
  }
  function paint(t) {
    const w = Math.ceil(CW * dpr), h = Math.ceil(CH * dpr), words = new Map();
    for (const d of drops) d.word.forEach((ch, j) => { words.set(d.c + cols * (Math.floor(d.y) + j), RAMP.length + KANA.indexOf(ch)); });
    const mid = cols / 2, half = Math.min(590, W / 2 - 16) / CW;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = x + cols * y;
      let g = words.get(i);
      const calm = 0.62 + 0.38 * smooth(half * 0.92, half * 1.12, Math.abs(x + 0.5 - mid));   // quieter behind the text column
      if (g === undefined) {
        const s = 0.65 * vnoise(x * 0.085 + t * 0.10, y * 0.085 - t * 0.07) + 0.35 * vnoise(x * 0.23 - t * 0.06, y * 0.23 + t * 0.08);
        const v = smooth(0.30, 0.82, s) * calm * (RAMP.length - 1) + (BAYER[(x & 3) + 4 * (y & 3)] / 16 - 0.5) * 1.1;
        g = Math.max(0, Math.min(RAMP.length - 1, Math.round(v)));
      }
      const sweep = vnoise(x * 0.035 - t * 0.05, y * 0.045 + t * 0.03) * 1.7 + (x + y) * 0.006 + t * 0.03;
      const tint = Math.floor((sweep - Math.floor(sweep)) * TINTS), code = g ? g * TINTS + tint : 0;
      if (prev[i] === code) continue;
      prev[i] = code;
      ctx.clearRect(x * w, y * h, w, h);
      if (g) ctx.drawImage(atlas, g * w, tint * h, w, h, x * w, y * h, w, h);
    }
  }
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight;
    canvas.width = Math.ceil(W * dpr); canvas.height = Math.ceil(H * dpr);
    const c2 = Math.ceil(canvas.width / Math.ceil(CW * dpr)), r2 = Math.ceil(canvas.height / Math.ceil(CH * dpr));
    cols = c2; rows = r2; prev = new Int32Array(cols * rows).fill(-1);
    drops = margin() > 0 ? Array.from({ length: Math.ceil(margin() * 0.9) }, () => newDrop(true)) : [];
    buildAtlas(); paint((performance.now() - t0) / 1000);
  }
  const rain = { recolor() { buildAtlas(); prev.fill(-1); paint((performance.now() - t0) / 1000); } };
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    if (now - last < 1000 / FPS) return;
    const dt = Math.min(0.25, (now - last) / 1000); last = now;
    drops.forEach((d, i) => { d.y += d.v * dt; if (d.y > rows) drops[i] = newDrop(false); });
    paint((now - t0) / 1000);
  }
  function setRunning() {
    const go = !still.matches && !document.hidden;
    if (go && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    if (!go) running = false;
  }
  addEventListener("resize", resize);
  document.addEventListener("visibilitychange", setRunning);
  still.addEventListener("change", setRunning);
  resize(); setRunning();
  document.fonts && document.fonts.ready.then(rain.recolor);
})();
