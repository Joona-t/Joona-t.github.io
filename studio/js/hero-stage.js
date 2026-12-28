/**
 * LoveSpark Studio 2027 — Procedural Obsidian & Champagne-Gold WebGL Hero Stage
 * Powered by local vendored Three.js (zero external CDN requests).
 * Smooth 60 FPS orbiting architectural monument, volumetric golden light beams,
 * floating dust motes, interactive drag-orbit, and smooth preset camera transitions.
 */
import * as THREE from '../vendor/three.module.min.js';

function makeBeamTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, 'rgba(246, 220, 158, 0.00)');
  grad.addColorStop(0.18, 'rgba(242, 212, 144, 0.24)');
  grad.addColorStop(0.65, 'rgba(216, 182, 115, 0.10)');
  grad.addColorStop(1.0, 'rgba(216, 182, 115, 0.00)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makeFloorGridTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d');
  const cx = 512;
  const cy = 512;
  g.clearRect(0, 0, 1024, 1024);

  const rings = [110, 185, 265, 345, 430, 495];
  rings.forEach((r, idx) => {
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.strokeStyle = idx % 2 === 0 ? 'rgba(216, 182, 115, 0.34)' : 'rgba(216, 182, 115, 0.16)';
    g.lineWidth = idx === 2 ? 2.2 : 1.2;
    g.stroke();
  });

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const inner = i % 2 === 0 ? 110 : 265;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    g.lineTo(cx + Math.cos(a) * 495, cy + Math.sin(a) * 495);
    g.strokeStyle = i % 4 === 0 ? 'rgba(242, 216, 156, 0.28)' : 'rgba(216, 182, 115, 0.12)';
    g.lineWidth = i % 4 === 0 ? 1.5 : 0.8;
    g.stroke();
  }

  const fade = g.createRadialGradient(cx, cy, 240, cx, cy, 512);
  fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  fade.addColorStop(1, 'rgba(0, 0, 0, 1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = fade;
  g.fillRect(0, 0, 1024, 1024);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeMoteTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 242, 205, 1)');
  grad.addColorStop(0.32, 'rgba(232, 198, 128, 0.65)');
  grad.addColorStop(1, 'rgba(216, 182, 115, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function initHeroStage({ canvas, container, onCameraChange }) {
  const state = {
    mode: 'fallback',
    frames: 0,
    paused: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    inView: true,
    targetAz: 0.45,
    targetEl: 0.34,
    targetDist: 9.8,
    az: 0.45,
    el: 0.34,
    dist: 9.8,
    pointerX: 0,
    pointerY: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    targetAccent: new THREE.Color('#d8b673'),
    currentAccent: new THREE.Color('#d8b673'),
  };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (_err) {
    window.__LOVESPARK_HERO_STAGE__ = { mode: 'fallback', frames: 0, paused: true, setPreset: () => {}, setPaused: () => {} };
    return window.__LOVESPARK_HERO_STAGE__;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x07080c, 0.036);

  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 80);

  // Architectural Museum Lighting
  const hemi = new THREE.HemisphereLight(0xf6e3ba, 0x111521, 0.72);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffe4b3, 2.25);
  keyLight.position.set(5.5, 11.0, 5.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x5274a8, 1.15);
  rimLight.position.set(-7.5, 4.2, -5.8);
  scene.add(rimLight);

  const coreLight = new THREE.PointLight(0xd8b673, 4.6, 16, 1.5);
  coreLight.position.set(0, 1.85, 0);
  scene.add(coreLight);

  // Materials
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x10131c,
    roughness: 0.28,
    metalness: 0.58,
  });

  const obsidianDarkMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d14,
    roughness: 0.36,
    metalness: 0.48,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6c37b,
    roughness: 0.22,
    metalness: 0.92,
    emissive: 0x3b2c10,
    emissiveIntensity: 0.35,
  });

  const accentGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf4dc9e,
    roughness: 0.18,
    metalness: 0.88,
    emissive: 0xd8b673,
    emissiveIntensity: 0.78,
  });

  // Shift monument gently right on wide screens so editorial typography on left breathes cleanly
  const monument = new THREE.Group();
  scene.add(monument);

  // 1. Stepped Octagonal Obsidian Ziggurat Plinth + Champagne-Gold Inlays
  const plinthSteps = [
    { rTop: 3.15, rBot: 3.42, h: 0.26, y: -1.72 },
    { rTop: 2.52, rBot: 2.74, h: 0.24, y: -1.47 },
    { rTop: 1.92, rBot: 2.08, h: 0.22, y: -1.24 },
    { rTop: 1.28, rBot: 1.42, h: 0.20, y: -1.03 },
  ];
  for (const s of plinthSteps) {
    const tier = new THREE.Mesh(new THREE.CylinderGeometry(s.rTop, s.rBot, s.h, 8), obsidianMat);
    tier.position.y = s.y;
    tier.rotation.y = Math.PI / 8;
    monument.add(tier);

    const inlay = new THREE.Mesh(new THREE.TorusGeometry(s.rTop * 0.96, 0.022, 10, 8), goldMat);
    inlay.rotation.x = Math.PI / 2;
    inlay.rotation.z = Math.PI / 8;
    inlay.position.y = s.y + s.h * 0.5 + 0.01;
    monument.add(inlay);
  }

  // 2. Six Hexagonal Fluted Obsidian Peristyle Monoliths with Brass Finials
  const colRadius = 2.24;
  const colGeo = new THREE.CylinderGeometry(0.11, 0.16, 3.65, 6);
  const capGeo = new THREE.CylinderGeometry(0.18, 0.12, 0.14, 6);
  const spireGeo = new THREE.ConeGeometry(0.08, 0.42, 6);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const x = Math.cos(angle) * colRadius;
    const z = Math.sin(angle) * colRadius;

    const col = new THREE.Mesh(colGeo, obsidianDarkMat);
    col.position.set(x, 0.52, z);
    monument.add(col);

    const baseBand = new THREE.Mesh(capGeo, goldMat);
    baseBand.position.set(x, -1.22, z);
    monument.add(baseBand);

    const capital = new THREE.Mesh(capGeo, goldMat);
    capital.position.set(x, 2.38, z);
    monument.add(capital);

    const spire = new THREE.Mesh(spireGeo, goldMat);
    spire.position.set(x, 2.66, z);
    monument.add(spire);
  }

  // Upper Architectural Crown Ring uniting the 6 monoliths
  const crownOuter = new THREE.Mesh(new THREE.TorusGeometry(colRadius, 0.055, 14, 6), obsidianMat);
  crownOuter.rotation.x = Math.PI / 2;
  crownOuter.position.y = 2.38;
  monument.add(crownOuter);

  const crownGold = new THREE.Mesh(new THREE.TorusGeometry(colRadius * 0.97, 0.02, 12, 48), goldMat);
  crownGold.rotation.x = Math.PI / 2;
  crownGold.position.y = 2.44;
  monument.add(crownGold);

  // 3. Levitating Astrolabe Gimbal Assembly & Obsidian-Gold Core
  const astrolabe = new THREE.Group();
  astrolabe.position.y = 1.15;
  monument.add(astrolabe);

  const outerGimbal = new THREE.Group();
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.036, 16, 72), goldMat);
  outerGimbal.add(ring1);
  // 12 precision degree ticks on outer gimbal
  const tickGeo = new THREE.BoxGeometry(0.03, 0.14, 0.03);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const t = new THREE.Mesh(tickGeo, goldMat);
    t.position.set(Math.cos(a) * 1.48, Math.sin(a) * 1.48, 0);
    t.rotation.z = a + Math.PI / 2;
    outerGimbal.add(t);
  }
  astrolabe.add(outerGimbal);

  const midGimbal = new THREE.Group();
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.026, 14, 64), goldMat);
  ring2.rotation.x = Math.PI / 2;
  midGimbal.add(ring2);
  const ring2Cross = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.018, 12, 64), obsidianMat);
  ring2Cross.rotation.y = Math.PI / 2;
  midGimbal.add(ring2Cross);
  astrolabe.add(midGimbal);

  // Core Faceted Obsidian + Golden Wireframe Octahedron
  const coreGroup = new THREE.Group();
  const coreSolid = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), obsidianMat);
  coreGroup.add(coreSolid);
  const coreEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.76, 0)),
    new THREE.LineBasicMaterial({ color: 0xf4dc9e, transparent: true, opacity: 0.92 })
  );
  coreGroup.add(coreEdges);
  const coreHeart = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), accentGlowMat);
  coreGroup.add(coreHeart);
  astrolabe.add(coreGroup);

  // 4. Volumetric Golden Oculus Light Beams
  const beamTex = makeBeamTexture();
  const beamMat1 = new THREE.MeshBasicMaterial({
    map: beamTex,
    color: 0xf2d594,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const beam1 = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 2.85, 9.2, 32, 1, true), beamMat1);
  beam1.position.y = 2.6;
  monument.add(beam1);

  const beamMat2 = beamMat1.clone();
  beamMat2.opacity = 0.24;
  const beam2 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 1.55, 8.8, 24, 1, true), beamMat2);
  beam2.position.y = 2.4;
  monument.add(beam2);

  // 5. Architectural Radial Floor Compass Grid
  const floorGrid = new THREE.Mesh(
    new THREE.PlaneGeometry(14.5, 14.5),
    new THREE.MeshBasicMaterial({
      map: makeFloorGridTexture(),
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  floorGrid.rotation.x = -Math.PI / 2;
  floorGrid.position.y = -1.84;
  monument.add(floorGrid);

  // 6. 520 Floating Golden Dust Motes
  const moteCount = 520;
  const motePos = new Float32Array(moteCount * 3);
  const moteSpeed = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const r = 0.8 + Math.random() * 6.5;
    const th = Math.random() * Math.PI * 2;
    motePos[i * 3] = Math.cos(th) * r;
    motePos[i * 3 + 1] = -1.7 + Math.random() * 7.2;
    motePos[i * 3 + 2] = Math.sin(th) * r;
    moteSpeed[i] = 0.12 + Math.random() * 0.28;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    map: makeMoteTexture(),
    size: 0.14,
    color: 0xf4d898,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  monument.add(motes);

  // Sizing helper
  function resize() {
    const rect = container.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width));
    const h = Math.max(360, Math.round(rect.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Offset monument cleanly toward the right on wide desktop viewports
    monument.position.x = w >= 1060 ? 2.15 : 0;
    monument.position.y = w >= 1060 ? -0.1 : 0.35;
  }

  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  // Pointer parallax & drag-to-orbit
  canvas.addEventListener('pointerdown', (e) => {
    state.dragging = true;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
  });
  window.addEventListener('pointerup', () => {
    state.dragging = false;
  });
  window.addEventListener('pointermove', (e) => {
    const rect = container.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      state.pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      state.pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    }
    if (state.dragging) {
      const dx = e.clientX - state.lastX;
      const dy = e.clientY - state.lastY;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      state.targetAz -= dx * 0.0065;
      state.targetEl = Math.max(0.12, Math.min(0.88, state.targetEl + dy * 0.0045));
    }
  });

  // Pause rendering automatically when hero scrolls offscreen
  const io = new IntersectionObserver(
    (entries) => {
      state.inView = entries.some((en) => en.isIntersecting);
    },
    { threshold: 0.02 }
  );
  io.observe(container);

  container.classList.add('is-webgl-live');
  state.mode = 'webgl';

  let lastTs = performance.now();
  let elapsed = 0;
  let lastCoordReport = 0;

  function renderFrame(dt) {
    elapsed += dt;
    if (!state.dragging) {
      state.targetAz += dt * 0.14;
    }

    const smooth = 1 - Math.exp(-dt * 4.5);
    state.az += (state.targetAz - state.az) * smooth;
    state.el += (state.targetEl - state.el) * smooth;
    state.dist += (state.targetDist - state.dist) * smooth;

    state.currentAccent.lerp(state.targetAccent, smooth);
    coreLight.color.copy(state.currentAccent);
    accentGlowMat.emissive.copy(state.currentAccent);
    beamMat1.color.copy(state.currentAccent);

    // Sculptural continuous motion
    outerGimbal.rotation.y = elapsed * 0.34;
    outerGimbal.rotation.x = Math.sin(elapsed * 0.28) * 0.32;
    midGimbal.rotation.z = -elapsed * 0.48;
    midGimbal.rotation.y = elapsed * 0.22;
    coreGroup.rotation.y = -elapsed * 0.55;
    coreGroup.rotation.x = Math.cos(elapsed * 0.36) * 0.25;
    astrolabe.position.y = 1.18 + Math.sin(elapsed * 1.05) * 0.12;
    floorGrid.rotation.z = elapsed * 0.04;

    const posArr = moteGeo.attributes.position.array;
    for (let i = 0; i < moteCount; i++) {
      let y = posArr[i * 3 + 1] + moteSpeed[i] * dt;
      if (y > 5.5) y = -1.7;
      posArr[i * 3 + 1] = y;
    }
    moteGeo.attributes.position.needsUpdate = true;
    motes.rotation.y = elapsed * 0.055;

    const lookX = monument.position.x * 0.62;
    const az = state.az + state.pointerX * 0.09;
    const el = Math.max(0.1, Math.min(0.92, state.el + state.pointerY * 0.05));
    const r = state.dist;

    camera.position.set(
      lookX + Math.cos(el) * Math.sin(az) * r,
      0.85 + Math.sin(el) * r,
      Math.cos(el) * Math.cos(az) * r
    );
    camera.lookAt(lookX, 0.72, 0);

    renderer.render(scene, camera);
    state.frames += 1;

    if (onCameraChange && elapsed - lastCoordReport > 0.25) {
      lastCoordReport = elapsed;
      const degAz = Math.round((((az * 180) / Math.PI) % 360 + 360) % 360);
      const degEl = Math.round((el * 180) / Math.PI);
      onCameraChange(degAz, degEl);
    }
  }

  // Always render at least 1 crisp frame even under reduced motion
  renderFrame(0.016);

  function loop(ts) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    if (state.paused || !state.inView) return;
    renderFrame(dt);
  }
  requestAnimationFrame(loop);

  const api = {
    get mode() { return state.mode; },
    get frames() { return state.frames; },
    get paused() { return state.paused; },
    setPaused(paused) {
      state.paused = Boolean(paused);
      if (!state.paused) {
        lastTs = performance.now();
        renderFrame(0.016);
      }
    },
    setPreset(card) {
      if (!card) return;
      if (card.camera) {
        state.targetAz = card.camera.az;
        state.targetEl = card.camera.el;
        state.targetDist = card.camera.dist;
      }
      if (card.accent) {
        state.targetAccent.set(card.accent);
      }
      if (state.paused) {
        state.az = state.targetAz;
        state.el = state.targetEl;
        state.dist = state.targetDist;
        renderFrame(0.016);
      }
    },
  };

  window.__LOVESPARK_HERO_STAGE__ = api;
  return api;
}
