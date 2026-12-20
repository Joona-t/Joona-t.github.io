/**
 * THE SOURCE — Interactive WebGL2 Cosmic Simulation Engine
 *
 * Represents the origin of all things, from which every galaxy, star, nebula,
 * and supernova emerges and remains connected via the living cosmic web.
 *
 * Single Source of Truth Architecture:
 *   - Era state machine: 'source' | 'bigbang' | 'web' | 'galaxy' | 'supernova'
 *   - 5 distinct named procedural galaxies connected back to The Source (0,0,0)
 *   - 16,500 GPU-rendered interactive matter/star particles with live 3D forces
 *     (Attract gravity well, Swirl vortex, Repel wave, Ignite newborn star/supernova)
 *   - 5,000 deep-field starlight backdrop + glowing curved cosmic web filaments
 *   - Dedicated volumetric Source / Big Bang / Supernova shockwave shader pass
 */

import { CosmicAudio } from "./audio.js";
import { PlanetarySystemsRenderer } from "./planets.js";
import {
  NASA_META,
  NASA_GALAXIES,
  NASA_NEBULAE,
  NASA_BRIGHT_STARS,
  NASA_EXOPLANETS,
  NASA_COSMIC_ERAS,
  ORION_SPUR_CENTER,
  SOLAR_SYSTEM,
  ORION_SPUR_EXO_SYSTEMS,
  skyToWorld,
  kelvinToRgb,
} from "./nasa_catalog.js";

export {
  NASA_META,
  NASA_NEBULAE,
  NASA_BRIGHT_STARS,
  NASA_EXOPLANETS,
  NASA_COSMIC_ERAS,
  ORION_SPUR_CENTER,
  SOLAR_SYSTEM,
  ORION_SPUR_EXO_SYSTEMS,
};

// --- Deterministic seeded PRNG (Mulberry32) ---
function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Galaxy Definitions (Single Source of Truth: Real NASA / Messier / NGC / JWST Catalog) ---
export const GALAXIES = NASA_GALAXIES;

// Cosmic web edges connecting every real galaxy to The Source (Milky Way / Sgr A*) & neighboring groups
const WEB_LINKS = [
  // Radial primary filaments from The Source (0)
  [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6],
  [0, 7], [0, 8], [0, 9], [0, 10], [0, 11],
  // Intergalactic local-group & cluster bridges
  [1, 8],  // Andromeda <-> Triangulum
  [1, 11], // Andromeda <-> Stephan's Quintet
  [2, 9],  // Whirlpool <-> Pinwheel
  [2, 4],  // Whirlpool <-> M87 (Virgo)
  [4, 6],  // M87 <-> Sombrero
  [6, 7],  // Sombrero <-> Centaurus A
  [3, 10], // Cartwheel <-> Magellanic Cloud
  [5, 9],  // Cigar (M82) <-> Pinwheel
  [5, 11], // Cigar (M82) <-> Stephan's Quintet
  [7, 10], // Centaurus A <-> LMC
];

// --- Lightweight Vector/Matrix Math ---
function mat4Perspective(fov, aspect, near, far) {
  const f = 1.0 / Math.tan(fov * 0.5);
  const nf = 1.0 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function mat4LookAt(eye, target, up) {
  let zx = eye[0] - target[0];
  let zy = eye[1] - target[1];
  let zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  return new Float32Array([
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1,
  ]);
}

function mat4Mul(a, b) {
  const out = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    const bi0 = b[i * 4];
    const bi1 = b[i * 4 + 1];
    const bi2 = b[i * 4 + 2];
    const bi3 = b[i * 4 + 3];
    out[i * 4] = a[0] * bi0 + a[4] * bi1 + a[8] * bi2 + a[12] * bi3;
    out[i * 4 + 1] = a[1] * bi0 + a[5] * bi1 + a[9] * bi2 + a[13] * bi3;
    out[i * 4 + 2] = a[2] * bi0 + a[6] * bi1 + a[10] * bi2 + a[14] * bi3;
    out[i * 4 + 3] = a[3] * bi0 + a[7] * bi1 + a[11] * bi2 + a[15] * bi3;
  }
  return out;
}

function rotEuler(x, y, z, rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  let y1 = y * cx - z * sx;
  let z1 = y * sx + z * cx;
  let x2 = x * cy + z1 * sy;
  let z2 = -x * sy + z1 * cy;
  let x3 = x2 * cz - y1 * sz;
  let y3 = x2 * sz + y1 * cz;
  return [x3, y3, z2];
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// --- WebGL Shader Helpers ---
function compileShader(gl, type, source) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`Shader compile error: ${log}`);
  }
  return sh;
}

function createProgram(gl, vsSrc, fsSrc) {
  const prog = gl.createProgram();
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Program link error: ${log}`);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return prog;
}

// --- Shaders ---

// 1. Background luminous nebula / deep cosmic field
const BG_VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const BG_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform float uTime;
uniform vec2 uRes;
uniform float uPulse;
uniform float uFlash;
uniform vec2 uSourceScreen;
uniform float uSourceVis;
uniform float uSourceScale;
uniform vec2 uNovaScreen;
uniform float uNovaAge;
uniform float uNovaActive;
uniform float uNovaScale;
uniform float uDarkMatter;
uniform float uExpansion;
uniform float uCharge;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 aspect = vec2(uRes.x / max(1.0, uRes.y), 1.0);
  vec2 uv = (vUv - 0.5) * aspect;

  // Crisp deep-space obsidian sky with restrained subtle nebula depth (cleaner visual read)
  float t = uTime * 0.025;
  float n1 = fbm(uv * 1.45 + vec2(t, -t * 0.6));
  float n2 = fbm(uv * 2.6 - vec2(t * 0.7, t * 0.4) + n1 * 0.85);
  float n3 = fbm(uv * 4.2 + vec2(0.0, t));

  // Before the Big Bang (uExpansion ~ 0), space is pure pitch-black void — ONLY the condensed ball of light exists!
  float skyVis = smoothstep(0.06, 0.52, uExpansion);
  vec3 col = mix(vec3(0.001, 0.001, 0.003), vec3(0.004, 0.006, 0.016), skyVis);
  col += vec3(0.038, 0.028, 0.095) * pow(n1, 2.2) * 0.46 * skyVis;
  col += vec3(0.016, 0.062, 0.115) * pow(n2, 2.5) * 0.36 * skyVis;
  col += vec3(0.072, 0.030, 0.078) * smoothstep(0.54, 0.96, n2 * n3 * 1.75) * 0.28 * skyVis;

  // Optional Dark Matter NFW Halo & Gravitational Lensing Field overlay
  if (uDarkMatter > 0.01) {
    vec2 dmDiff = (vUv - uSourceScreen) * aspect;
    float dmR = length(dmDiff);
    float nfw = 1.0 / (1.0 + pow(dmR * 4.2, 1.6));
    float webField = pow(n1 * n2 * 1.85, 1.6);
    float lensRing = exp(-pow((dmR - 0.24 - 0.02 * sin(uTime * 0.8)) / 0.035, 2.0)) * 0.26;
    col += vec3(0.18, 0.12, 0.48) * (nfw * 0.36 + webField * 0.34 + lensRing) * uDarkMatter;
  }

  // Soft radiant halo around The Source (0,0,0) — intensifies dramatically when charging into the Big Bang!
  vec2 sDiff = (vUv - uSourceScreen) * aspect;
  float sDist = length(sDiff);
  float sAng = atan(sDiff.y, sDiff.x);
  float charge = clamp(uCharge, 0.0, 1.5);
  float tremble = 1.0 + charge * 0.06 * sin(uTime * 24.0);
  float breathe = (0.94 + 0.06 * sin(uTime * 1.25)) * tremble;
  float coreSize = max(0.028, uSourceScale * breathe * (1.0 + charge * 0.65));
  float sGlow = exp(-sDist * sDist / (coreSize * coreSize * (0.20 + charge * 0.12)));
  float sHalo = exp(-sDist / (coreSize * (1.35 + charge * 1.1))) * (0.42 + charge * 0.85);
  // Delicate 4-point celestial diffraction glint (blazes bright right before the Bang!)
  float crossFlare = (exp(-abs(sDiff.y) / (0.0036 + charge * 0.003)) + exp(-abs(sDiff.x) / (0.0036 + charge * 0.003)))
                   * exp(-sDist / (coreSize * (2.4 + charge * 2.6))) * (0.14 + charge * 0.85);

  // Delicate breathing concentric halo rings (appear as universe expands, contract inward during pre-bang charge)
  float ringTurb = fbm(vec2(cos(sAng) * 2.8 + uTime * 0.14, sin(sAng) * 2.8 - uTime * 0.09));
  float cRing1 = exp(-pow((sDist - coreSize * 1.18) / 0.0040, 2.0)) * 0.15 * skyVis;
  float cRing2 = exp(-pow((sDist - coreSize * 1.82) / 0.0050, 2.0)) * 0.09 * skyVis;
  float pulseR = coreSize * 0.85 + uPulse * 0.58;
  float sRing = exp(-pow((sDist - pulseR + (ringTurb - 0.5) * 0.022) / 0.009, 2.0)) * (uPulse * 0.50) * skyVis;

  vec3 sourceCol = mix(vec3(0.96, 0.62, 0.24), vec3(1.0, 0.98, 0.92), clamp(sGlow + charge * 0.45, 0.0, 1.0));
  col += sourceCol * (sGlow * (0.48 + charge * 2.2) + sHalo * (0.22 + charge * 0.65) + crossFlare) * uSourceVis;
  col += mix(vec3(0.42, 0.84, 1.0), vec3(1.0, 0.88, 0.54), 0.62) * (cRing1 + cRing2) * uSourceVis;
  col += mix(vec3(0.42, 0.86, 1.0), vec3(1.0, 0.88, 0.52), ringTurb) * sRing * uSourceVis;

  // Expanding 3D-perspective-locked Supernova centered on its blazing Progenitor Star / Pulsar Core
  if (uNovaActive > 0.001) {
    vec2 nDiff = (vUv - uNovaScreen) * aspect;
    float nDist = length(nDiff);
    float nAng = atan(nDiff.y, nDiff.x);
    float age = uNovaAge;
    float sc = max(0.16, uNovaScale);

    vec2 radialUv = vec2(cos(nAng), sin(nAng));
    float turbA = fbm(radialUv * 3.4 + vec2(age * 0.16, -age * 0.11));
    float turbB = fbm(radialUv * 8.2 + (nDist / sc) * 5.6 - vec2(age * 0.20));
    float turbC = fbm(radialUv * 12.0 - vec2(age * 0.12, age * 0.14));
    float rays = pow(max(0.0, turbA * 0.52 + turbB * 0.32 + turbC * 0.16), 1.45);

    // Incandescent progenitor star / newborn neutron-star pulsar locked at exact dead center (nDist = 0)
    float starCore = exp(-nDist * nDist / max(0.000018, 0.00012 * sc * sc));
    float starHalo = exp(-nDist / max(0.006, 0.024 * sc)) * 0.55;
    float starFlare = (exp(-abs(nDiff.y) / (0.0022 * sc)) + exp(-abs(nDiff.x) / (0.0022 * sc)))
                    * exp(-nDist / (0.14 * sc)) * 0.48;

    float flash = exp(-age * 2.6) * exp(-nDist * nDist / max(0.001, 0.042 * sc * sc));
    float shellR = (0.032 + age * 0.118 + (turbA - 0.5) * 0.036) * sc;
    float shellBand = exp(-pow((nDist - shellR) / max(0.004, (0.012 + age * 0.015) * sc), 2.0));
    float shell = shellBand * (0.45 + 1.30 * rays) * exp(-age * 0.32);
    float midBand = exp(-pow((nDist - shellR * 0.72) / max(0.008, (0.028 + age * 0.020) * sc), 2.0)) * (0.28 + 0.95 * rays) * exp(-age * 0.40);
    float coreEmber = exp(-nDist * nDist / max(0.0015, shellR * shellR * 0.26)) * (0.35 + 0.65 * turbB) * exp(-age * 0.36);

    vec3 ionEdge = mix(vec3(0.24, 0.88, 1.0), vec3(0.76, 0.38, 1.0), turbB);
    vec3 plasmaMid = mix(vec3(1.0, 0.46, 0.18), vec3(1.0, 0.26, 0.64), turbA);
    vec3 copperCore = mix(vec3(1.0, 0.66, 0.28), vec3(0.96, 0.99, 1.0), exp(-nDist / max(0.01, 0.03 * sc)));

    col += vec3(0.84, 0.95, 1.0) * (starCore * 1.4 + starHalo + starFlare) * exp(-age * 0.16) * uNovaActive;
    col += vec3(0.92, 0.97, 1.0) * flash * 0.88 * uNovaActive;
    col += ionEdge * shell * 0.86 * uNovaActive;
    col += plasmaMid * midBand * 0.64 * uNovaActive;
    col += copperCore * coreEmber * 0.44 * uNovaActive;
  }

  // Localized radial Source / Big Bang flash (keeps deep space crisp obsidian — never washes whole screen grey!)
  col += vec3(1.0, 0.93, 0.78) * uFlash * exp(-sDist * 4.2) * 0.85;

  // Gentle filmic tone curve
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  fragColor = vec4(col, 1.0);
}`;

// 2. Glowing Star & Matter Particle Shader
const PARTICLE_VS = `#version 300 es
precision highp float;

in vec3 aPos;
in vec3 aColor;
in float aSize;
in float aAlpha;

uniform mat4 uViewProj;
uniform float uPixelRatio;
uniform float uGlowScale;
uniform float uExpansion;
uniform float uPulse;
uniform float uPulseRadius;

out vec3 vColor;
out float vAlpha;

void main() {
  vec4 clip = uViewProj * vec4(aPos, 1.0);
  gl_Position = clip;
  float dist = max(1.0, clip.w);

  // Source harmonic pulse gently brightens & enlarges particles as wave passes
  float dOrigin = length(aPos);
  float wave = exp(-pow((dOrigin - uPulseRadius) / 16.0, 2.0)) * uPulse;

  // Keep stars razor-sharp & velvety even when tightly gathered at The Source
  float expSize = mix(0.46, 1.0, smoothstep(0.05, 0.85, uExpansion));
  float size = aSize * (225.0 / dist) * uPixelRatio * uGlowScale * expSize * (1.0 + wave * 0.65);
  gl_PointSize = clamp(size, 1.1, 32.0);

  vec3 warmPulse = mix(aColor, vec3(1.0, 0.92, 0.68), wave * 0.55);
  vColor = warmPulse * (0.85 + wave * 0.75);
  float densityAtten = mix(0.34, 0.76, smoothstep(0.06, 0.85, uExpansion));
  // Further soften dense galactic core overlap
  float coreSoft = mix(0.62, 1.0, smoothstep(0.0, 14.0, dOrigin));
  vAlpha = aAlpha * densityAtten * coreSoft * clamp(1.0 - dist * 0.0010, 0.25, 1.0) * (1.0 + wave * 0.45);
}`;

const PARTICLE_FS = `#version 300 es
precision highp float;

in vec3 vColor;
in float vAlpha;
out vec4 fragColor;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float r = length(uv) * 2.0;
  if (r > 1.0) discard;

  // Crisp hot star core + velvety exponential halo
  float core = exp(-r * r * 14.0);
  float halo = pow(1.0 - r, 3.0) * 0.42;
  float intensity = core + halo;

  vec3 col = mix(vColor, vec3(1.0, 0.97, 0.90), core * 0.38);
  fragColor = vec4(col * intensity, intensity * vAlpha);
}`;

// 3. Cosmic Web Filament Shader ("Everything is connected")
const LINE_VS = `#version 300 es
precision highp float;

in vec3 aPos;
in float aProgress;
in vec3 aColor;

uniform mat4 uViewProj;
uniform float uTime;
uniform float uPulse;
uniform float uPulseRadius;
uniform float uOpacity;

out vec3 vColor;
out float vAlpha;

void main() {
  gl_Position = uViewProj * vec4(aPos, 1.0);

  // Traveling energy currents flowing bidirectionally along every cosmic filament
  float flowA = 0.5 + 0.5 * sin(aProgress * 18.0 - uTime * 1.45);
  float flowB = 0.5 + 0.5 * sin(aProgress * 11.0 + uTime * 0.92);
  float shimmer = pow(flowA, 3.0) * 0.65 + pow(flowB, 2.0) * 0.35;

  float dOrigin = length(aPos);
  float wave = exp(-pow((dOrigin - uPulseRadius) / 22.0, 2.0)) * uPulse;

  vColor = mix(aColor, vec3(1.0, 0.92, 0.66), shimmer * 0.45 + wave * 0.75);
  vAlpha = uOpacity * (0.28 + shimmer * 0.58 + wave * 1.35);
}`;

const LINE_FS = `#version 300 es
precision highp float;
in vec3 vColor;
in float vAlpha;
out vec4 fragColor;
void main() {
  fragColor = vec4(vColor * vAlpha, vAlpha);
}`;

// --- Main Simulation Controller ---
export class CosmosApp {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ui = ui;
    this.audio = new CosmicAudio();

    const gl = canvas.getContext("webgl2", {
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    if (!gl) {
      document.getElementById("fallback").style.display = "flex";
      throw new Error("WebGL2 unavailable");
    }
    this.gl = gl;

    // Compile shader programs
    this.bgProg = createProgram(gl, BG_VS, BG_FS);
    this.ptProg = createProgram(gl, PARTICLE_VS, PARTICLE_FS);
    this.lnProg = createProgram(gl, LINE_VS, LINE_FS);

    // State machine: starts as ONE pure condensed ball of light in black void, charges ever brighter, then ERUPTS in the Big Bang!
    this.era = "singularity";
    this.activeTool = "orbit";
    this.activeGalaxyIdx = 0;
    this.time = 0;
    this.lastFrame = performance.now();
    this.autoOrbit = true;
    this.timeScale = 1.0;
    this.glowScale = 0.92;
    this.showFilaments = true;
    this.trackedBodyId = null;
    this.darkMatterMode = 0;
    this.audioBands = { sub: 0, bass: 0, mid: 0, high: 0, energy: 0, beat: 0, spectrum: new Float32Array(32) };
    this._beatCooldown = 0;

    // Pre-Bang Singularity: ALL stars, galaxies, nebulae & planets start collapsed inside (0,0,0)!
    this.expansion = 0.001;
    this.targetExpansion = 0.001;
    this.singularityCharge = 0.12;
    this.autoBigBangTimer = 3.8; // Auto-erupts into the Big Bang after charging ever brighter!
    this.sourcePulse = 0.0;
    this.sourcePulseRadius = 0.0;
    this.flash = 0.0;
    this.warpStrength = 0.0;

    // Supernova starts OFF until the Big Bang erupts (or user triggers one)
    this.nova = {
      active: false,
      age: 0.0,
      origin: [0, 0, 0],
      autoLoop: false,
    };

    // Intimate opening framing on the single condensed ball of light in pitch-black void
    this.camTarget = [0, 0, 0];
    this.camTargetGoal = [0, 0, 0];
    this.camYaw = 0.24;
    this.camPitch = 0.34;
    this.camDist = 48;
    this.camYawGoal = 0.24;
    this.camPitchGoal = 0.34;
    this.camDistGoal = 48;

    // Pointer interaction
    this.pointerDown = false;
    this.pointerBtn = 0;
    this.pointerLast = [0, 0];
    this.pointerNDC = [0, 0];
    this.worldCursor = [0, 0, 0];
    this.lastViewProj = new Float32Array(16);

    // Build scene buffers & 3D procedural planetary systems
    this._buildFullscreenQuad();
    this._buildParticles();
    this._buildCosmicWeb();
    this.planets = new PlanetarySystemsRenderer(gl);
    this._resize();
    this._bindEvents();

    // Open in full interconnected Cosmic Sanctuary with active foreground supernova
    this.evolving = false;
    this.evolveTime = 0.0;
    this.activeNebulaIdx = -1;
    this.activeEraIdx = NASA_COSMIC_ERAS.length - 1;
    this._syncUI();
    this._setWhisper(
      "The Source · Primordial Singularity",
      "Before space, before time — one condensed point of infinite light preparing to erupt into the cosmos."
    );

    requestAnimationFrame((t) => this._loop(t));
  }

  _buildFullscreenQuad() {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const loc = gl.getAttribLocation(this.bgProg, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.bgVao = vao;
  }

  _buildParticles() {
    const rng = createRng(137035999);
    const gl = this.gl;

    // Allocate counts:
    //   - ~21,000 galaxy stars across 12 real NASA/Messier/NGC/JWST galaxies
    //   - 1,700 nebula cloud & newborn star particles across 5 Hubble/JWST nebulae
    //   - 660 relativistic polar jet particles (M87, Centaurus A, Cigar M82)
    //   - 22 brightest real stars + 174 live NASA Exoplanet Archive host beacons
    //   - 2,100 intergalactic filament & nebula wisps
    //   - 1,400 Source core / supernova ejecta pool
    //   - 4,500 deep-field background stars
    const galaxyTotal = GALAXIES.reduce((s, g) => s + g.count, 0);
    const nebulaPerCount = 340;
    const nebulaTotal = NASA_NEBULAE.length * nebulaPerCount;
    const jetGalaxies = GALAXIES.map((g, gi) => ({ g, gi })).filter((x) => x.g.jet);
    const jetPerCount = 220;
    const jetTotal = jetGalaxies.length * jetPerCount;
    const brightTotal = NASA_BRIGHT_STARS.length;
    const exoTotal = NASA_EXOPLANETS.length;
    const filamentCount = 2100;
    const sourceCount = 1400;
    const bgStarCount = 4500;
    const N =
      galaxyTotal +
      nebulaTotal +
      jetTotal +
      brightTotal +
      exoTotal +
      filamentCount +
      sourceCount +
      bgStarCount;

    this.particleCount = N;
    this.nebulaStart = galaxyTotal;
    this.jetStart = this.nebulaStart + nebulaTotal;
    this.brightStart = this.jetStart + jetTotal;
    this.exoStart = this.brightStart + brightTotal;
    this.filamentStart = this.exoStart + exoTotal;
    this.sourceStart = this.filamentStart + filamentCount;
    this.sourceEnd = this.sourceStart + sourceCount;
    this.bgStart = this.sourceEnd;

    this.pos = new Float32Array(N * 3);
    this.vel = new Float32Array(N * 3);
    this.home = new Float32Array(N * 3);
    this.color = new Float32Array(N * 3);
    this.size = new Float32Array(N);
    this.alpha = new Float32Array(N);
    this.galaxyId = new Int16Array(N); // >=0 galaxy, -4 nebula, -5 jet, -6 bright/exo, -1 filament, -2 source, -3 bg
    this.jetMeta = []; // stores [origin, dir, speed, phase] per jet particle

    let idx = 0;

    // 1. Procedural galaxies
    GALAXIES.forEach((g, gIdx) => {
      const [cx, cy, cz] = g.center;
      const [rx, ry, rz] = g.tilt;
      for (let i = 0; i < g.count; i++, idx++) {
        let lx = 0, ly = 0, lz = 0;
        let tRad = 0;
        let colMix = rng();

        if (g.elliptical) {
          const u = Math.pow(rng(), 0.72);
          tRad = u;
          const r = u * g.radius;
          const theta = rng() * Math.PI * 2;
          const phi = Math.acos(2 * rng() - 1);
          lx = r * Math.sin(phi) * Math.cos(theta) * 1.15;
          ly = r * Math.sin(phi) * Math.sin(theta) * 0.68;
          lz = r * Math.cos(phi) * 0.92;
        } else if (g.ring) {
          if (i < g.count * 0.24) {
            const r = Math.pow(rng(), 1.4) * g.radius * 0.28;
            const ang = rng() * Math.PI * 2;
            lx = Math.cos(ang) * r;
            lz = Math.sin(ang) * r;
            ly = (rng() - 0.5) * 2.2;
            tRad = r / g.radius;
          } else {
            const r = g.radius * (0.72 + (rng() - 0.5) * 0.26);
            const ang = rng() * Math.PI * 2;
            lx = Math.cos(ang) * r;
            lz = Math.sin(ang) * r;
            ly = (rng() - 0.5) * (1.8 + rng() * 1.4);
            tRad = 0.85;
          }
        } else {
          // Grand spiral / barred spiral / starburst
          const arm = i % g.arms;
          const rNorm = Math.pow(rng(), 0.78);
          tRad = rNorm;
          const r = rNorm * g.radius;
          const spread = (rng() - 0.5) * (0.48 + 0.58 * rNorm);
          const baseAng =
            (arm / g.arms) * Math.PI * 2 + rNorm * g.twist * Math.PI + spread;

          if (g.bar && rNorm < g.bar) {
            lx = (rng() - 0.5) * g.radius * 0.55;
            lz = (rng() - 0.5) * g.radius * 0.14;
            ly = (rng() - 0.5) * 1.8;
          } else {
            lx = Math.cos(baseAng) * r;
            lz = Math.sin(baseAng) * r;
            const thickness = (1.0 - rNorm * 0.65) * 3.1 + 0.6;
            ly = (rng() - 0.5) * thickness * (rng() < 0.15 ? 2.2 : 1.0);
          }
        }

        const [ox, oy, oz] = rotEuler(lx, ly, lz, rx, ry, rz);
        const hx = cx + ox;
        const hy = cy + oy;
        const hz = cz + oz;

        this.home[idx * 3] = hx;
        this.home[idx * 3 + 1] = hy;
        this.home[idx * 3 + 2] = hz;
        // Start tightly gathered at The Source (0,0,0)
        this.pos[idx * 3] = hx * this.expansion;
        this.pos[idx * 3 + 1] = hy * this.expansion;
        this.pos[idx * 3 + 2] = hz * this.expansion;

        const armC = colMix < 0.62 ? g.armColorA : g.armColorB;
        const coreW = Math.exp(-tRad * 3.2);
        this.color[idx * 3] = lerp(armC[0], g.coreColor[0], coreW);
        this.color[idx * 3 + 1] = lerp(armC[1], g.coreColor[1], coreW);
        this.color[idx * 3 + 2] = lerp(armC[2], g.coreColor[2], coreW);

        // Mix crisp small stars with rich billowing volumetric nebula gas clouds
        const isNebula = rng() < 0.145;
        this.size[idx] = isNebula
          ? 5.2 + rng() * 6.8
          : 0.58 + Math.pow(rng(), 2.1) * 2.15 + coreW * 0.95;
        this.alpha[idx] = isNebula ? 0.065 + rng() * 0.085 : 0.62 + rng() * 0.36;
        this.galaxyId[idx] = gIdx;
      }
    });

    // 1b. Iconic Hubble / JWST / Chandra Nebulae & Supernova Remnants
    NASA_NEBULAE.forEach((neb) => {
      const [cx, cy, cz] = neb.pos;
      for (let i = 0; i < nebulaPerCount; i++, idx++) {
        const u = Math.pow(rng(), 0.72);
        const r = u * neb.radius;
        const theta = rng() * Math.PI * 2;
        const phi = Math.acos(2 * rng() - 1);
        const lobe = 0.78 + 0.36 * Math.sin(theta * 3.0) * Math.cos(phi * 2.0);
        const hx = cx + r * lobe * Math.sin(phi) * Math.cos(theta);
        const hy = cy + r * lobe * Math.cos(phi) * 0.85;
        const hz = cz + r * lobe * Math.sin(phi) * Math.sin(theta);

        this.home[idx * 3] = hx;
        this.home[idx * 3 + 1] = hy;
        this.home[idx * 3 + 2] = hz;
        this.pos[idx * 3] = hx * this.expansion;
        this.pos[idx * 3 + 1] = hy * this.expansion;
        this.pos[idx * 3 + 2] = hz * this.expansion;

        const m = rng();
        this.color[idx * 3] = lerp(neb.colorA[0], neb.colorB[0], m);
        this.color[idx * 3 + 1] = lerp(neb.colorA[1], neb.colorB[1], m);
        this.color[idx * 3 + 2] = lerp(neb.colorA[2], neb.colorB[2], m);

        const isCloud = rng() < 0.42;
        this.size[idx] = isCloud ? 7.0 + rng() * 9.5 : 0.85 + rng() * 2.2;
        this.alpha[idx] = isCloud ? 0.08 + rng() * 0.11 : 0.72 + rng() * 0.28;
        this.galaxyId[idx] = -4;
      }
    });

    // 1c. Relativistic Polar Plasma Jets (M87, Centaurus A, Cigar M82 superwind)
    jetGalaxies.forEach(({ g }) => {
      const [cx, cy, cz] = g.center;
      const [rx, ry, rz] = g.tilt;
      const [jx, jy, jz] = rotEuler(0, 1, 0, rx, ry, rz);
      for (let i = 0; i < jetPerCount; i++, idx++) {
        const sign = i % 2 === 0 ? 1 : -1;
        const phase = rng();
        const spread = (rng() - 0.5) * 1.4;
        const dist = phase * g.radius * 2.4;
        const hx = cx + jx * dist * sign + spread;
        const hy = cy + jy * dist * sign + spread * 0.4;
        const hz = cz + jz * dist * sign + spread;

        this.home[idx * 3] = hx;
        this.home[idx * 3 + 1] = hy;
        this.home[idx * 3 + 2] = hz;
        this.pos[idx * 3] = hx * this.expansion;
        this.pos[idx * 3 + 1] = hy * this.expansion;
        this.pos[idx * 3 + 2] = hz * this.expansion;

        const jc = g.jet;
        this.color[idx * 3] = lerp(1.0, jc[0], phase);
        this.color[idx * 3 + 1] = lerp(0.96, jc[1], phase);
        this.color[idx * 3 + 2] = lerp(1.0, jc[2], phase);
        this.size[idx] = 1.6 + (1.0 - phase) * 2.6 + (rng() < 0.25 ? 2.5 : 0);
        this.alpha[idx] = (1.0 - phase * 0.85) * 0.55;
        this.galaxyId[idx] = -5;
        this.jetMeta.push([cx, cy, cz, jx * sign, jy * sign, jz * sign, g.radius * 2.5, phase, 0.22 + rng() * 0.18]);
      }
    });

    // 1d. 22 Brightest Real Stars (J2000 RA/Dec + blackbody Teff color)
    NASA_BRIGHT_STARS.forEach(([, ra, dec, distLy, teff]) => {
      const rScaled = 30 + Math.log10(Math.max(4, distLy) + 1) * 14.5;
      const [hx, hy, hz] = skyToWorld(ra, dec, rScaled);
      const [cr, cg, cb] = kelvinToRgb(teff);
      this.home[idx * 3] = hx;
      this.home[idx * 3 + 1] = hy;
      this.home[idx * 3 + 2] = hz;
      this.pos[idx * 3] = hx * this.expansion;
      this.pos[idx * 3 + 1] = hy * this.expansion;
      this.pos[idx * 3 + 2] = hz * this.expansion;
      this.color[idx * 3] = cr;
      this.color[idx * 3 + 1] = cg;
      this.color[idx * 3 + 2] = cb;
      this.size[idx] = 3.8;
      this.alpha[idx] = 0.95;
      this.galaxyId[idx] = -6;
      idx++;
    });

    // 1e. 174 Live-Fetched NASA Exoplanet Archive Host Stars (IPAC/Caltech pscomppars)
    NASA_EXOPLANETS.forEach((row) => {
      const distPc = row[2];
      const teff = row[3];
      const ra = row[4];
      const dec = row[5];
      const rScaled = 24 + Math.log10(Math.max(1.2, distPc) + 1) * 26.0;
      const [hx, hy, hz] = skyToWorld(ra, dec, rScaled);
      const [cr, cg, cb] = kelvinToRgb(teff);
      this.home[idx * 3] = hx;
      this.home[idx * 3 + 1] = hy;
      this.home[idx * 3 + 2] = hz;
      this.pos[idx * 3] = hx * this.expansion;
      this.pos[idx * 3 + 1] = hy * this.expansion;
      this.pos[idx * 3 + 2] = hz * this.expansion;
      this.color[idx * 3] = cr;
      this.color[idx * 3 + 1] = cg;
      this.color[idx * 3 + 2] = cb;
      this.size[idx] = 2.4 + (row[6] && row[6] < 2.2 ? 0.9 : 0.0); // highlight Earth-sized worlds slightly brighter
      this.alpha[idx] = 0.85;
      this.galaxyId[idx] = -6;
      idx++;
    });

    // 2. Intergalactic cosmic-web dust & bridge stars
    for (let i = 0; i < filamentCount; i++, idx++) {
      const link = WEB_LINKS[i % WEB_LINKS.length];
      const a = GALAXIES[link[0]].center;
      const b = GALAXIES[link[1]].center;
      const t = rng();
      const arc = Math.sin(t * Math.PI) * 14.0;
      const jitter = 2.6 + rng() * 6.5;
      const hx = lerp(a[0], b[0], t) + (rng() - 0.5) * jitter;
      const hy = lerp(a[1], b[1], t) + arc * 0.45 + (rng() - 0.5) * jitter;
      const hz = lerp(a[2], b[2], t) + (rng() - 0.5) * jitter;

      this.home[idx * 3] = hx;
      this.home[idx * 3 + 1] = hy;
      this.home[idx * 3 + 2] = hz;
      this.pos[idx * 3] = hx * this.expansion;
      this.pos[idx * 3 + 1] = hy * this.expansion;
      this.pos[idx * 3 + 2] = hz * this.expansion;

      this.color[idx * 3] = lerp(0.55, 1.0, rng());
      this.color[idx * 3 + 1] = lerp(0.72, 0.92, rng());
      this.color[idx * 3 + 2] = lerp(1.0, 0.72, rng());
      this.size[idx] = 0.6 + rng() * 2.0;
      this.alpha[idx] = 0.25 + rng() * 0.45;
      this.galaxyId[idx] = -1;
    }

    // 3. Primordial Source / Sacred Luminous Torus-Seed (becomes radiant core of all)
    for (let i = 0; i < sourceCount; i++, idx++) {
      const golden = i * 2.399963229728653;
      const u = i / sourceCount;
      // Sacred harmonic shell + subtle torus flow around origin
      const theta = golden;
      const phi = Math.acos(1 - 2 * u);
      const r = 1.8 + Math.pow(rng(), 0.7) * 8.5;
      const hx = Math.sin(phi) * Math.cos(theta) * r;
      const hy = Math.cos(phi) * r * (0.68 + 0.32 * Math.sin(theta * 2.0));
      const hz = Math.sin(phi) * Math.sin(theta) * r;

      this.home[idx * 3] = hx;
      this.home[idx * 3 + 1] = hy;
      this.home[idx * 3 + 2] = hz;
      // Start tightly condensed inside the singular ball of light at (0,0,0)
      this.pos[idx * 3] = hx * 0.14;
      this.pos[idx * 3 + 1] = hy * 0.14;
      this.pos[idx * 3 + 2] = hz * 0.14;

      const warm = rng();
      this.color[idx * 3] = 1.0;
      this.color[idx * 3 + 1] = lerp(0.74, 0.97, warm);
      this.color[idx * 3 + 2] = lerp(0.42, 0.88, warm);
      this.size[idx] = 1.0 + rng() * 2.8;
      this.alpha[idx] = 0.45 + rng() * 0.5;
      this.galaxyId[idx] = -2;
    }

    // 4. Deep-field distant universe backdrop (always gently visible)
    for (let i = 0; i < bgStarCount; i++, idx++) {
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      const r = 240 + rng() * 260;
      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = r * Math.sin(phi) * Math.sin(theta);
      const z = r * Math.cos(phi);
      this.home[idx * 3] = x;
      this.home[idx * 3 + 1] = y;
      this.home[idx * 3 + 2] = z;
      // Deep-field stars also emerge OUT of the Big Bang — ZERO stars sit outside beforehand!
      this.pos[idx * 3] = x * this.expansion;
      this.pos[idx * 3 + 1] = y * this.expansion;
      this.pos[idx * 3 + 2] = z * this.expansion;

      const temp = rng();
      this.color[idx * 3] = lerp(0.66, 1.0, temp);
      this.color[idx * 3 + 1] = lerp(0.78, 0.95, 1.0 - Math.abs(temp - 0.5));
      this.color[idx * 3 + 2] = lerp(1.0, 0.72, temp);
      this.size[idx] = 0.65 + Math.pow(rng(), 3.0) * 2.1;
      this.alpha[idx] = 0.25 + rng() * 0.58;
      this.galaxyId[idx] = -3;
    }

    // Upload to WebGL2 VAO
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    this.posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.pos, gl.DYNAMIC_DRAW);
    const aPos = gl.getAttribLocation(this.ptProg, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

    this.colBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.colBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.color, gl.DYNAMIC_DRAW);
    const aCol = gl.getAttribLocation(this.ptProg, "aColor");
    gl.enableVertexAttribArray(aCol);
    gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 0, 0);

    this.sizeBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sizeBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.size, gl.DYNAMIC_DRAW);
    const aSize = gl.getAttribLocation(this.ptProg, "aSize");
    gl.enableVertexAttribArray(aSize);
    gl.vertexAttribPointer(aSize, 1, gl.FLOAT, false, 0, 0);

    const alphaBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, alphaBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.alpha, gl.STATIC_DRAW);
    const aAlpha = gl.getAttribLocation(this.ptProg, "aAlpha");
    gl.enableVertexAttribArray(aAlpha);
    gl.vertexAttribPointer(aAlpha, 1, gl.FLOAT, false, 0, 0);

    this.ptVao = vao;
  }

  _buildCosmicWeb() {
    const gl = this.gl;
    const rng = createRng(9917321);
    const segs = 40;
    const verts = [];
    const prog = [];
    const cols = [];

    // Gold, cyan, and violet mycelial neural palette
    const MYC_COLS = [
      [1.0, 0.84, 0.48], // warm gold
      [0.34, 0.88, 1.0], // luminous cyan
      [0.76, 0.48, 1.0], // electric violet
    ];

    // 1. Braided 3D mycelial filaments connecting every galaxy to The Source & neighbors
    WEB_LINKS.forEach(([ia, ib], linkIdx) => {
      const a = GALAXIES[ia].center;
      const b = GALAXIES[ib].center;
      // 3 interwoven organic strands per link (gold, cyan, violet)
      for (let strand = 0; strand < 3; strand++) {
        const c = MYC_COLS[(linkIdx + strand) % MYC_COLS.length];
        const phase = (strand / 3) * Math.PI * 2 + linkIdx * 0.7;
        const amp = 4.2 + strand * 1.9;
        for (let s = 0; s < segs; s++) {
          const t0 = s / segs;
          const t1 = (s + 1) / segs;
          for (const t of [t0, t1]) {
            const env = Math.sin(t * Math.PI);
            const twist = t * Math.PI * 2.5 + phase;
            const ox = Math.cos(twist) * amp * env;
            const oy = env * 13.5 + Math.sin(twist) * amp * env;
            const oz = Math.sin(twist * 0.7) * (amp * 0.55) * env;
            verts.push(lerp(a[0], b[0], t) + ox, lerp(a[1], b[1], t) + oy, lerp(a[2], b[2], t) + oz);
            prog.push(t);
            cols.push(c[0], c[1], c[2]);
          }
        }
      }
    });

    // 2. Delicate outer mycelial tendrils fanning outward into the infinite cosmic sanctuary
    for (let bIdx = 0; bIdx < 14; bIdx++) {
      const g = GALAXIES[bIdx % GALAXIES.length];
      const base = g.center;
      const dirTheta = rng() * Math.PI * 2;
      const dirPhi = Math.acos(2 * rng() - 1);
      const len = 34 + rng() * 38;
      const c = MYC_COLS[bIdx % MYC_COLS.length];
      const dx = Math.sin(dirPhi) * Math.cos(dirTheta);
      const dy = Math.sin(dirPhi) * Math.sin(dirTheta);
      const dz = Math.cos(dirPhi);
      for (let s = 0; s < 18; s++) {
        for (const t of [s / 18, (s + 1) / 18]) {
          const bend = Math.sin(t * Math.PI * 1.4) * 10.0;
          verts.push(
            base[0] + dx * len * t + Math.cos(bIdx + t * 4) * bend * 0.5,
            base[1] + dy * len * t + Math.sin(bIdx + t * 3) * bend * 0.5,
            base[2] + dz * len * t
          );
          prog.push(t);
          cols.push(c[0], c[1], c[2]);
        }
      }
    }

    // 3. Delicate concentric sacred orbital rings radiating around The Source
    const ringSegs = 96;
    const rings = [
      { r: 10.0, rx: 0.42, rz: 0.2, c: [1.0, 0.85, 0.52] },
      { r: 15.5, rx: -0.35, rz: 0.55, c: [0.38, 0.88, 1.0] },
      { r: 22.0, rx: 0.85, rz: -0.3, c: [0.82, 0.56, 1.0] },
      { r: 30.0, rx: 0.12, rz: -0.45, c: [1.0, 0.78, 0.44] },
      { r: 42.0, rx: -0.22, rz: 0.28, c: [0.45, 0.86, 1.0] },
    ];
    rings.forEach((rg) => {
      for (let i = 0; i < ringSegs; i++) {
        for (const j of [i, i + 1]) {
          const ang = (j / ringSegs) * Math.PI * 2;
          const [x, y, z] = rotEuler(Math.cos(ang) * rg.r, 0, Math.sin(ang) * rg.r, rg.rx, 0, rg.rz);
          verts.push(x, y, z);
          prog.push(j / ringSegs);
          cols.push(rg.c[0], rg.c[1], rg.c[2]);
        }
      }
    });

    this.webBaseVerts = new Float32Array(verts);
    this.webVerts = new Float32Array(verts);
    this.webVertCount = verts.length / 3;

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    this.webPosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.webPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.webVerts, gl.DYNAMIC_DRAW);
    const aPos = gl.getAttribLocation(this.lnProg, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

    const pBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, pBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(prog), gl.STATIC_DRAW);
    const aProg = gl.getAttribLocation(this.lnProg, "aProgress");
    gl.enableVertexAttribArray(aProg);
    gl.vertexAttribPointer(aProg, 1, gl.FLOAT, false, 0, 0);

    const cBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cols), gl.STATIC_DRAW);
    const aCol = gl.getAttribLocation(this.lnProg, "aColor");
    gl.enableVertexAttribArray(aCol);
    gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 0, 0);

    this.lnVao = vao;
  }

  // --- Public Era & Interaction Actions ---

  goToSource() {
    this.era = "singularity";
    this.trackedBodyId = null;
    this.autoBigBangTimer = -1; // Stay peacefully condensed until user clicks Big Bang
    this.targetExpansion = 0.001;
    this.singularityCharge = 0.45;
    this.nova.active = false;
    this.camTargetGoal = [0, 0, 0];
    this.camDistGoal = 42;
    this.camPitchGoal = 0.34;
    this.warpStrength = 0.85;
    this.audio.playWarp();
    this._setWhisper(
      "The Source · Primordial Singularity",
      "Every galaxy, star, and world condensed into one blazing point of light. Click Big Bang to erupt."
    );
    this._syncUI();
  }

  triggerBigBang() {
    this.era = "bigbang";
    this.trackedBodyId = null;
    this.autoBigBangTimer = -1;
    // Start strictly from condensed singularity -> erupt outward like a colossal cosmic supernova!
    this.expansion = 0.002;
    this.targetExpansion = 1.0;
    this.singularityCharge = 1.15;
    this.flash = 0.85;
    this.sourcePulse = 1.0;
    this.sourcePulseRadius = 0.0;
    // Fire a colossal supernova-style plasma shockwave centered dead at (0,0,0)!
    this.nova.active = true;
    this.nova.autoLoop = false;
    this.nova.age = 0.0;
    this.nova.origin = [0, 0, 0];
    this.camTargetGoal = [0, 0, 0];
    this.camDistGoal = 215;
    this.camPitchGoal = 0.44;
    this.warpStrength = 1.0;
    this.audio.playSupernova();

    // Blast EVERY star & galaxy particle radially outward from (0,0,0)
    for (let i = 0; i < this.particleCount; i++) {
      const i3 = i * 3;
      this.pos[i3] = this.home[i3] * 0.002;
      this.pos[i3 + 1] = this.home[i3 + 1] * 0.002;
      this.pos[i3 + 2] = this.home[i3 + 2] * 0.002;
      if (i < this.bgStart) {
        const hx = this.home[i3];
        const hy = this.home[i3 + 1];
        const hz = this.home[i3 + 2];
        const d = Math.hypot(hx, hy, hz) || 1;
        const kick = 0.65 + Math.random() * 1.25;
        this.vel[i3] = (hx / d) * kick;
        this.vel[i3 + 1] = (hy / d) * kick;
        this.vel[i3 + 2] = (hz / d) * kick;
      }
    }

    this._setWhisper(
      "The Big Bang · Birth of Space, Time & Stars",
      "From one blazing singularity erupts the entire cosmos — galaxies, stars, nebulae, and worlds."
    );
    this._syncUI();
  }

  viewCosmicWeb() {
    this.era = "web";
    this.trackedBodyId = null;
    this.targetExpansion = 1.0;
    this.camTargetGoal = [0, 0, 0];
    this.camDistGoal = 295;
    this.camPitchGoal = 0.52;
    this.warpStrength = 0.85;
    this.audio.playWarp();
    this._setWhisper(
      "The Cosmic Web · Everything Is Connected",
      `12 NASA galaxies, Orion's Spur planetary systems & ${NASA_EXOPLANETS.length} exoplanet hosts woven as one.`
    );
    this._syncUI();
  }

  warpToGalaxy(index) {
    const g = GALAXIES[index];
    if (!g) return;
    this.era = "galaxy";
    this.trackedBodyId = null;
    this.activeGalaxyIdx = index;
    this.activeNebulaIdx = -1;
    this.targetExpansion = 1.0;
    this.camTargetGoal = [...g.center];
    this.camDistGoal = g.radius * 2.18;
    this.camPitchGoal = g.ring ? 0.92 : 0.72;
    this.warpStrength = 0.95;
    this.audio.playWarp();
    this._setWhisper(`${g.name} (${g.catalog}) · ${g.distance}`, `${g.type} — ${g.desc}`);
    this._syncUI();
  }

  warpToOrionSpur() {
    this.era = "orion";
    this.trackedBodyId = null;
    this.targetExpansion = 1.0;
    this.camTargetGoal = [...ORION_SPUR_CENTER];
    this.camDistGoal = 32;
    this.camPitchGoal = 0.58;
    this.warpStrength = 0.95;
    this.audio.playWarp();
    this._setWhisper(
      "Orion–Cygnus Spur · Milky Way Local Arm",
      "26,000 ly from Sgr A* — hosting our Solar System, Proxima Centauri (4.24 ly) & TRAPPIST-1 (40.7 ly)."
    );
    this._syncUI();
  }

  warpToSolarSystem() {
    this.era = "solar";
    this.trackedBodyId = "sun";
    this.targetExpansion = 1.0;
    this.camTargetGoal = [...ORION_SPUR_CENTER];
    this.camDistGoal = 22.5;
    this.camPitchGoal = 0.62;
    this.warpStrength = 0.92;
    this.audio.playWarp();
    this._setWhisper(
      "Our Solar System · NASA JPL Fact Sheet",
      "8 planets + Earth's Moon + Jupiter's Galilean moons orbiting our G2V Sun in real time."
    );
    this._syncUI();
  }

  warpToPlanet(bodyId) {
    const info = this.planets.getBody(bodyId);
    if (!info) return;
    this.era = "planet";
    this.trackedBodyId = bodyId;
    this.targetExpansion = 1.0;
    this.camTargetGoal = [...info.pos];
    const r = info.body.radius;
    // Frame Earth & Moon together when visiting Earth, or Galilean moons when visiting Jupiter
    this.camDistGoal =
      bodyId === "earth" ? 2.45 :
      bodyId === "moon" ? 0.72 :
      bodyId === "jupiter" ? 4.4 :
      bodyId === "saturn" ? 4.2 :
      Math.max(1.2, r * 3.6);
    this.camPitchGoal = bodyId === "saturn" ? 0.34 : 0.24;
    this.warpStrength = 0.9;
    this.audio.playWarp();
    this._setWhisper(
      `${info.body.name} · ${info.body.type}`,
      `${info.system.catalog} — ${info.body.desc}`
    );
    this._syncUI();
  }

  warpToNebula(index) {
    const n = NASA_NEBULAE[index];
    if (!n) return;
    this.era = "nebula";
    this.activeNebulaIdx = index;
    this.targetExpansion = 1.0;
    this.camTargetGoal = [...n.pos];
    this.camDistGoal = n.radius * 2.8;
    this.camPitchGoal = 0.42;
    this.warpStrength = 0.92;
    this.audio.playWarp();
    this._setWhisper(`${n.name} (${n.catalog}) · ${n.distance}`, `${n.type} — ${n.desc}`);
    this._syncUI();
  }

  setCosmicEra(idx) {
    const e = NASA_COSMIC_ERAS[idx];
    if (!e) return;
    this.activeEraIdx = idx;
    this.targetExpansion = e.exp;
    this.sourcePulse = 0.9;
    this.sourcePulseRadius = 0.0;
    this.camTargetGoal = [0, 0, 0];
    this.camDistGoal = lerp(38, 290, e.exp);
    this.camPitchGoal = lerp(0.32, 0.52, e.exp);
    this._setWhisper(`${e.label} · ${e.age}`, e.desc);
    this._syncUI();
  }

  toggleEvolution() {
    this.evolving = !this.evolving;
    if (this.evolving) {
      this.evolveTime = 0;
      this.setCosmicEra(0);
    }
    return this.evolving;
  }

  /** Cycle Dark Matter scientific simulation mode: Optical -> NFW Halo Visible -> No Dark Matter (Keplerian Fly-Apart) */
  cycleDarkMatter() {
    this.darkMatterMode = (this.darkMatterMode + 1) % 3;
    if (this.darkMatterMode === 1) {
      this._setWhisper(
        "Dark Matter Halo · NFW Gravitational Scaffolding",
        "~85% of cosmic matter is invisible — forming the NFW halos & filaments that hold galaxies together (flat rotation curves)."
      );
    } else if (this.darkMatterMode === 2) {
      this._setWhisper(
        "Dark Matter Removed · Keplerian Instability Test",
        "Without dark matter halos, outer spiral stars drop to v ∝ 1/√r and drift outward — galaxies lose cohesion."
      );
    } else {
      this._setWhisper(
        "Optical Spectrum · Dark Matter Gravity Restored",
        "Standard visible starlight with realistic flat galactic rotation curves."
      );
    }
    return this.darkMatterMode;
  }

  triggerSupernova(originOverride = null) {
    // Anchor supernova to real red supergiant Betelgeuse (RA 88.79, Dec +7.41) or explicit star coords
    let origin = originOverride;
    if (!origin) {
      origin = skyToWorld(88.793, 7.407, 68);
    }
    this.trackedBodyId = null;
    this.targetExpansion = 1.0;
    if (!originOverride) {
      this.expansion = Math.max(this.expansion, 0.95);
      this.camTargetGoal = [...origin];
      this.camDistGoal = 58;
      this.camPitchGoal = 0.26;
    }
    this.era = "supernova";
    this.nova.active = true;
    this.nova.autoLoop = false;
    this.nova.age = 0.0;
    this.nova.origin = origin;
    this.flash = 0.52;
    this.sourcePulse = 0.9;
    this.sourcePulseRadius = Math.hypot(origin[0], origin[1], origin[2]);
    this.audio.playSupernova();

    // Blast nearby matter outward in a multi-color elemental shockwave & enrich star colors
    let hitCount = 0;
    const palette = [
      [1.0, 0.92, 0.62], // gold
      [0.38, 0.88, 1.0], // cyan
      [1.0, 0.48, 0.72], // rose
      [0.72, 0.55, 1.0], // violet
    ];
    for (let i = 0; i < this.bgStart; i++) {
      const i3 = i * 3;
      const dx = this.pos[i3] - origin[0];
      const dy = this.pos[i3 + 1] - origin[1];
      const dz = this.pos[i3 + 2] - origin[2];
      const d = Math.hypot(dx, dy, dz) || 0.001;
      if (d < 42.0) {
        const fall = Math.pow(1.0 - d / 42.0, 1.45);
        const speed = (1.6 + Math.random() * 2.1) * fall;
        this.vel[i3] += (dx / d) * speed;
        this.vel[i3 + 1] += (dy / d) * speed;
        this.vel[i3 + 2] += (dz / d) * speed;

        const c = palette[i % palette.length];
        this.color[i3] = lerp(this.color[i3], c[0], fall * 0.75);
        this.color[i3 + 1] = lerp(this.color[i3 + 1], c[1], fall * 0.75);
        this.color[i3 + 2] = lerp(this.color[i3 + 2], c[2], fall * 0.75);
        this.size[i] = Math.min(5.2, this.size[i] + fall * 1.15);
        hitCount++;
      }
    }
    this._uploadColorAndSize();
    this._setWhisper(
      `Supernova · Elemental Rebirth (${hitCount.toLocaleString()} stars enriched)`,
      "A dying star scatters gold, carbon, and light — condensing into the next generation of worlds."
    );
    this._syncUI();
  }

  triggerSourcePulse() {
    this.sourcePulse = 1.0;
    this.sourcePulseRadius = 0.0;
    this.flash = Math.max(this.flash, 0.16);
    this.audio.playSourcePulse();
    this._setWhisper(
      "Harmonic Pulse · Everything Is One",
      "A single wave travels from The Source through every filament linking all galaxies together."
    );
  }

  setTool(tool) {
    this.activeTool = tool;
    this.canvas.classList.toggle("tool-active", tool !== "orbit");
    this._syncUI();
  }

  _uploadColorAndSize() {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.colBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.color);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sizeBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.size);
  }

  _setWhisper(title, body) {
    clearTimeout(this._whisperTimer);
    this.ui.whisperTitle.textContent = title;
    this.ui.whisperBody.textContent = body;
    this.ui.whisper.classList.remove("hidden");
    this._whisperTimer = setTimeout(() => {
      this.ui.whisper.classList.add("hidden");
    }, 6200);
  }

  _syncUI() {
    this.ui.eraLabel.textContent = {
      source: "The Source · Origin",
      bigbang: "Creation · Big Bang",
      web: "Cosmic Web · All Connected",
      galaxy: `${GALAXIES[this.activeGalaxyIdx].name} · ${GALAXIES[this.activeGalaxyIdx].type}`,
      supernova: "Supernova · Rebirth of Matter",
    }[this.era];

    document.querySelectorAll("[data-tool]").forEach((el) => {
      el.classList.toggle("active", el.dataset.tool === this.activeTool);
    });
    document.querySelectorAll("[data-galaxy]").forEach((el) => {
      el.classList.toggle(
        "active",
        this.era === "galaxy" && Number(el.dataset.galaxy) === this.activeGalaxyIdx
      );
    });
    document.querySelectorAll("[data-era]").forEach((el) => {
      el.classList.toggle("active", el.dataset.era === this.era);
    });
  }

  // --- Events ---
  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    this.canvas.width = w;
    this.canvas.height = h;
    this.dpr = dpr;
    this.gl.viewport(0, 0, w, h);
  }

  _screenToWorldOnTargetPlane(clientX, clientY) {
    const nx = (clientX / window.innerWidth) * 2 - 1;
    const ny = -(clientY / window.innerHeight) * 2 + 1;
    // Project camera forward ray to distance camDist from camera eye
    const eye = this._getCameraEye();
    const tgt = this.camTarget;
    const fx = tgt[0] - eye[0];
    const fy = tgt[1] - eye[1];
    const fz = tgt[2] - eye[2];
    const fLen = Math.hypot(fx, fy, fz) || 1;
    const fwd = [fx / fLen, fy / fLen, fz / fLen];

    // Right = normalize(cross(fwd, up))
    const rx0 = fwd[1] * 0 - fwd[2] * 1;
    const ry0 = fwd[2] * 0 - fwd[0] * 0;
    const rz0 = fwd[0] * 1 - fwd[1] * 0;
    const rLen = Math.hypot(rx0, ry0, rz0) || 1;
    const right = [rx0 / rLen, ry0 / rLen, rz0 / rLen];

    // True up = cross(right, fwd)
    const up = [
      right[1] * fwd[2] - right[2] * fwd[1],
      right[2] * fwd[0] - right[0] * fwd[2],
      right[0] * fwd[1] - right[1] * fwd[0],
    ];

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const tanHalf = Math.tan((52 * Math.PI) / 360);
    const spanY = this.camDist * tanHalf;
    const spanX = spanY * aspect;

    return [
      tgt[0] + right[0] * nx * spanX + up[0] * ny * spanY,
      tgt[1] + right[1] * nx * spanX + up[1] * ny * spanY,
      tgt[2] + right[2] * nx * spanX + up[2] * ny * spanY,
    ];
  }

  _getCameraEye() {
    const cp = Math.cos(this.camPitch);
    return [
      this.camTarget[0] + Math.sin(this.camYaw) * cp * this.camDist,
      this.camTarget[1] + Math.sin(this.camPitch) * this.camDist,
      this.camTarget[2] + Math.cos(this.camYaw) * cp * this.camDist,
    ];
  }

  _projectPointToScreen(p, vp) {
    const cx = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12];
    const cy = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13];
    const cw = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
    if (cw <= 0.1) return [-2, -2, -1];
    return [(cx / cw) * 0.5 + 0.5, (cy / cw) * 0.5 + 0.5, cw];
  }

  _bindEvents() {
    window.addEventListener("resize", () => this._resize());

    this.canvas.addEventListener("pointerdown", (e) => {
      this.pointerDown = true;
      this.pointerBtn = e.button;
      this.pointerLast = [e.clientX, e.clientY];
      this.worldCursor = this._screenToWorldOnTargetPlane(e.clientX, e.clientY);
      this.canvas.setPointerCapture(e.pointerId);

      if (this.activeTool === "ignite" && e.button === 0) {
        this.triggerSupernova([...this.worldCursor]);
      }
    });

    this.canvas.addEventListener("pointermove", (e) => {
      const dx = e.clientX - this.pointerLast[0];
      const dy = e.clientY - this.pointerLast[1];
      this.pointerLast = [e.clientX, e.clientY];
      this.worldCursor = this._screenToWorldOnTargetPlane(e.clientX, e.clientY);

      if (!this.pointerDown) return;
      if (this.activeTool === "orbit" || this.pointerBtn === 2 || e.shiftKey) {
        this.camYawGoal -= dx * 0.0055;
        this.camPitchGoal = Math.max(
          -1.25,
          Math.min(1.25, this.camPitchGoal + dy * 0.005)
        );
      }
    });

    const endPtr = () => {
      this.pointerDown = false;
    };
    this.canvas.addEventListener("pointerup", endPtr);
    this.canvas.addEventListener("pointercancel", endPtr);
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    this.canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const factor = Math.exp(e.deltaY * 0.0011);
        this.camDistGoal = Math.max(0.55, Math.min(380, this.camDistGoal * factor));
      },
      { passive: false }
    );

    // Keyboard shortcuts
    window.addEventListener("keydown", (e) => {
      if (e.target.tagName === "INPUT") return;
      const k = e.key.toLowerCase();
      if (k === " ") {
        e.preventDefault();
        this.triggerSourcePulse();
      } else if (k === "s") {
        this.triggerSupernova();
      } else if (k === "b") {
        this.triggerBigBang();
      } else if (k === "w") {
        this.viewCosmicWeb();
      } else if (k === "o") {
        this.goToSource();
      } else if (k === "g") {
        this.warpToGalaxy((this.activeGalaxyIdx + 1) % GALAXIES.length);
      } else if (k === "1") {
        this.setTool("orbit");
      } else if (k === "2") {
        this.setTool("attract");
      } else if (k === "3") {
        this.setTool("swirl");
      } else if (k === "4") {
        this.setTool("repel");
      } else if (k === "5") {
        this.setTool("ignite");
      } else if (k === "m") {
        this.ui.toggleAudio();
      }
    });
  }

  // --- Per-Frame Physics & Rendering ---
  _step(dt) {
    const sdt = dt * this.timeScale;
    this.time += sdt;

    // Pre-Bang Singularity charging sequence: radiates ever brighter, then auto-erupts in the Big Bang!
    if (this.era === "singularity") {
      if (this.autoBigBangTimer > 0) {
        this.autoBigBangTimer -= dt;
        const prog = Math.max(0, Math.min(1, 1.0 - this.autoBigBangTimer / 3.8));
        this.singularityCharge = 0.12 + Math.pow(prog, 1.65) * 1.15;
        if (this.autoBigBangTimer <= 0) {
          this.triggerBigBang();
        }
      } else {
        this.singularityCharge = lerp(this.singularityCharge, 0.55 + 0.15 * Math.sin(this.time * 2.4), Math.min(1, dt * 2.5));
      }
    } else {
      this.singularityCharge *= Math.exp(-dt * 1.85);
    }

    // Smooth camera & expansion transitions (slightly slower organic expansion bloom right after the Bang)
    const expSpeed = this.era === "bigbang" && this.expansion < 0.75 ? 0.52 : 1.45;
    this.expansion = lerp(this.expansion, this.targetExpansion, Math.min(1, dt * expSpeed));
    this.flash *= Math.exp(-dt * 2.1);
    this.warpStrength *= Math.exp(-dt * 1.6);

    if (this.sourcePulse > 0.002) {
      this.sourcePulseRadius += dt * 78.0;
      this.sourcePulse *= Math.exp(-dt * 0.46);
    } else {
      // Gentle rhythmic Source heartbeat pulse sweeping continuously through the web
      this.sourcePulse = 0.72;
      this.sourcePulseRadius = 0.0;
    }

    if (this.nova.active) {
      this.nova.age += dt * (this.nova.autoLoop ? 0.55 : 1.0);
      if (this.nova.age > (this.nova.autoLoop ? 9.5 : 7.0)) {
        if (this.nova.autoLoop) {
          this.nova.age = 0.0;
        } else {
          this.nova.active = false;
          // Return smoothly to slow foreground supernova sanctuary cycle
          this.nova.autoLoop = true;
          this.nova.origin = [-32, 16, 28];
          this.nova.age = 0.0;
          this.nova.active = true;
        }
      }
    }

    if (this.autoOrbit && !(this.pointerDown && this.activeTool === "orbit")) {
      this.camYawGoal += dt * 0.065;
    }

    const camEase = Math.min(1, dt * 3.8);
    this.camYaw = lerp(this.camYaw, this.camYawGoal, camEase);
    this.camPitch = lerp(this.camPitch, this.camPitchGoal, camEase);
    this.camDist = lerp(this.camDist, this.camDistGoal, camEase);
    this.camTarget[0] = lerp(this.camTarget[0], this.camTargetGoal[0], camEase);
    this.camTarget[1] = lerp(this.camTarget[1], this.camTargetGoal[1], camEase);
    this.camTarget[2] = lerp(this.camTarget[2], this.camTargetGoal[2], camEase);

    // Update interactive matter physics
    const manipulating =
      this.pointerDown &&
      this.activeTool !== "orbit" &&
      this.activeTool !== "ignite";
    const wx = this.worldCursor[0];
    const wy = this.worldCursor[1];
    const wz = this.worldCursor[2];
    const exp = this.expansion;
    const damp = Math.exp(-dt * 1.85);
    const springK = dt * (manipulating ? 0.55 : 1.05);
    const t = this.time;

    // Living cosmological evolution mode (optional continuous sweep across NASA/Planck eras)
    if (this.evolving) {
      this.evolveTime += sdt;
      const eraDur = 9.0;
      const nextIdx = Math.floor(this.evolveTime / eraDur) % NASA_COSMIC_ERAS.length;
      if (nextIdx !== this.activeEraIdx) {
        this.setCosmicEra(nextIdx);
      }
    }

    // Gentle living galactic rotation & harmonic fluid drift
    const rotRate = this.time * 0.048;
    let jetCursor = 0;
    for (let i = 0; i < this.bgStart; i++) {
      const i3 = i * 3;
      const gid = this.galaxyId[i];

      let tx = this.home[i3] * exp;
      let ty = this.home[i3 + 1] * exp;
      let tz = this.home[i3 + 2] * exp;

      // Differential orbital swirl around each galaxy's own center (or The Source)
      // Mode 2 (No Dark Matter): outer arms drop off Keplerian (1/sqrt(r)) & drift outward!
      if (gid >= 0) {
        const g = GALAXIES[gid];
        const gc = g.center;
        const dx = this.home[i3] - gc[0];
        const dz = this.home[i3 + 2] - gc[2];
        const r = Math.hypot(dx, dz) + 1.0;
        const noDM = this.darkMatterMode === 2;
        const velCurve = noDM ? (10.0 / Math.pow(r + 4.0, 1.45)) : (16.0 / (r + 12.0));
        const radialDrift = noDM ? (1.0 + Math.min(0.42, (r / Math.max(1, g.radius)) * 0.38)) : 1.0;
        const spin = rotRate * velCurve * (gid % 2 === 0 ? 1 : -1);
        const cs = Math.cos(spin);
        const sn = Math.sin(spin);
        const wave = Math.sin(t * 0.65 + r * 0.14 + gid * 1.1) * 0.9;
        tx = (gc[0] + (dx * cs - dz * sn) * radialDrift) * exp;
        ty = (this.home[i3 + 1] + wave) * exp;
        tz = (gc[2] + (dx * sn + dz * cs) * radialDrift) * exp;
      } else if (gid === -4) {
        // Real Hubble/JWST Nebulae gently billow in 3D curl-like flow
        const p = i * 0.07;
        tx += Math.sin(t * 0.42 + p) * 1.8 * exp;
        ty += Math.cos(t * 0.36 + p * 1.3) * 1.5 * exp;
        tz += Math.sin(t * 0.31 - p * 0.8) * 1.8 * exp;
      } else if (gid === -5) {
        // Animated relativistic polar jets shooting continuously outward (M87, Cen A, M82)
        const jm = this.jetMeta[jetCursor++];
        if (jm) {
          const prog = (jm[7] + t * jm[8]) % 1.0;
          const dist = prog * jm[6] * exp;
          const jitter = Math.sin(t * 2.1 + i * 0.3) * (0.4 + prog * 1.6);
          tx = jm[0] * exp + jm[3] * dist + jitter;
          ty = jm[1] * exp + jm[4] * dist;
          tz = jm[2] * exp + jm[5] * dist + jitter * 0.6;
        }
      } else if (gid === -1) {
        // Intergalactic cosmic-web dust flows gently along curved currents
        const p = i * 0.031;
        tx += Math.sin(t * 0.35 + p) * 2.2 * exp;
        ty += Math.cos(t * 0.28 + p * 1.2) * 1.8 * exp;
        tz += Math.sin(t * 0.32 - p * 0.7) * 2.2 * exp;
      } else if (gid === -2) {
        // Sacred Source particles stay tightly condensed inside the singularity when exp ~ 0!
        const sAng = t * 0.28;
        const cs = Math.cos(sAng);
        const sn = Math.sin(sAng);
        const condense = lerp(0.14, 1.0, smoothstep(0.02, 0.35, exp));
        const breathe = (0.85 + 0.18 * Math.sin(t * 1.35 + i * 0.03)) * condense;
        tx = (this.home[i3] * cs - this.home[i3 + 2] * sn) * breathe;
        ty = this.home[i3 + 1] * breathe;
        tz = (this.home[i3] * sn + this.home[i3 + 2] * cs) * breathe;
      }

      // Direct matter manipulation forces (Attract / Swirl / Repel)
      if (manipulating) {
        const mdx = wx - this.pos[i3];
        const mdy = wy - this.pos[i3 + 1];
        const mdz = wz - this.pos[i3 + 2];
        const d2 = mdx * mdx + mdy * mdy + mdz * mdz;
        if (d2 < 3025.0) {
          const d = Math.sqrt(d2) + 1.8;
          const fall = Math.max(0, 1.0 - d / 55.0);
          const f = fall * fall * 38.0 * dt;
          if (this.activeTool === "attract") {
            this.vel[i3] += (mdx / d) * f;
            this.vel[i3 + 1] += (mdy / d) * f;
            this.vel[i3 + 2] += (mdz / d) * f;
          } else if (this.activeTool === "repel") {
            this.vel[i3] -= (mdx / d) * f * 1.35;
            this.vel[i3 + 1] -= (mdy / d) * f * 1.35;
            this.vel[i3 + 2] -= (mdz / d) * f * 1.35;
          } else if (this.activeTool === "swirl") {
            // Tangential vortex around Y + slight inward pull to sculpt spirals
            this.vel[i3] += (-mdz / d) * f * 1.5 + (mdx / d) * f * 0.25;
            this.vel[i3 + 1] += (mdy / d) * f * 0.22;
            this.vel[i3 + 2] += (mdx / d) * f * 1.5 + (mdz / d) * f * 0.25;
          }
        }
      }

      // Soft harmonic return to living cosmic structure + velocity damping
      this.vel[i3] = (this.vel[i3] + (tx - this.pos[i3]) * springK) * damp;
      this.vel[i3 + 1] = (this.vel[i3 + 1] + (ty - this.pos[i3 + 1]) * springK) * damp;
      this.vel[i3 + 2] = (this.vel[i3 + 2] + (tz - this.pos[i3 + 2]) * springK) * damp;

      this.pos[i3] += this.vel[i3] * (dt * 24.0);
      this.pos[i3 + 1] += this.vel[i3 + 1] * (dt * 24.0);
      this.pos[i3 + 2] += this.vel[i3 + 2] * (dt * 24.0);
    }

    // Expand deep-field background stars radially OUT of the Big Bang (ZERO stars sit outside before the Bang!)
    const bgExp = smoothstep(0.02, 0.88, exp);
    for (let i = this.bgStart; i < this.particleCount; i++) {
      const i3 = i * 3;
      this.pos[i3] = this.home[i3] * bgExp;
      this.pos[i3 + 1] = this.home[i3 + 1] * bgExp;
      this.pos[i3 + 2] = this.home[i3 + 2] * bgExp;
    }

    // Scale & gently undulate living cosmic web filaments cleanly from 0 -> 1 with expansion
    const expScale = smoothstep(0.05, 1.0, exp);
    for (let i = 0; i < this.webBaseVerts.length; i += 3) {
      const bx = this.webBaseVerts[i];
      const by = this.webBaseVerts[i + 1];
      const bz = this.webBaseVerts[i + 2];
      const ripple = Math.sin(t * 0.55 + bx * 0.045 + bz * 0.045) * 1.35 * expScale;
      this.webVerts[i] = bx * expScale + ripple * 0.45;
      this.webVerts[i + 1] = by * expScale + ripple;
      this.webVerts[i + 2] = bz * expScale - ripple * 0.35;
    }

    // Sample real-time FFT audio bands (live soundtrack AnalyserNode or external spectrum)
    const b = this.audio.sampleBands();
    this.audioBands = b;
    this._beatCooldown = Math.max(0, this._beatCooldown - dt);
    if (b.beat > 0.52 && this._beatCooldown <= 0) {
      this.sourcePulse = Math.max(this.sourcePulse, 0.55 + b.bass * 0.45);
      this.sourcePulseRadius = 0.0;
      this._beatCooldown = 1.45;
    }
    if (this.ui && this.ui.onSpectrum) this.ui.onSpectrum(b);

    // Advance 3D Keplerian planetary orbits & keep tracked planet centered smoothly
    if (this.planets) {
      this.planets.update(this.time, this.expansion);
      if (this.trackedBodyId) {
        const info = this.planets.getBody(this.trackedBodyId);
        if (info) {
          this.camTargetGoal[0] = info.pos[0];
          this.camTargetGoal[1] = info.pos[1];
          this.camTargetGoal[2] = info.pos[2];
        }
      }
    }

    // Update soundscape modulation
    const energy = Math.min(
      1,
      b.energy + this.sourcePulse * 0.5 + (this.nova.active ? Math.exp(-this.nova.age * 0.5) : 0) + (manipulating ? 0.35 : 0)
    );
    this.audio.update(energy, this.warpStrength, this.era);
  }

  _render() {
    const gl = this.gl;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const aspect = w / Math.max(1, h);

    const rawEye = this._getCameraEye();
    const eye = this.planets
      ? this.planets.resolveCameraCollision(rawEye, this.expansion)
      : rawEye;
    const view = mat4LookAt(eye, this.camTarget, [0, 1, 0]);
    const proj = mat4Perspective((52 * Math.PI) / 180, aspect, 0.06, 1200);
    const vp = mat4Mul(proj, view);
    this.lastViewProj = vp;

    const b = this.audioBands;
    const srcScr = this._projectPointToScreen([0, 0, 0], vp);
    const srcScale = Math.min(0.32, (6.2 / Math.max(10, srcScr[2])) * (1.0 + b.sub * 0.32));
    // Soften The Source screen-space flare when zoomed closely into a planetary system
    const planetDim = this.trackedBodyId ? Math.min(1.0, Math.max(0.06, (this.camDist - 3.0) / 18.0)) : 1.0;
    const srcVis =
      (srcScr[2] > 0 ? smoothstep(-0.3, 0.1, 1.0 - Math.hypot(srcScr[0] - 0.5, srcScr[1] - 0.5) * 0.55) : 0.0) *
      planetDim;

    const novaScr = this.nova.active
      ? this._projectPointToScreen(this.nova.origin, vp)
      : [0.5, 0.5, -1];
    // Perspective-locked 3D scale for supernova shell so it stays locked to its progenitor star!
    const novaScale = novaScr[2] > 1.0 ? Math.min(1.5, Math.max(0.18, 52.0 / novaScr[2])) : 0.5;

    // 1. Background nebula + Source volumetric glow + Perspective-locked Supernova + Dark Matter Halo
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.bgProg);
    gl.bindVertexArray(this.bgVao);
    gl.uniform1f(gl.getUniformLocation(this.bgProg, "uTime"), this.time);
    gl.uniform2f(gl.getUniformLocation(this.bgProg, "uRes"), w, h);
    gl.uniform1f(gl.getUniformLocation(this.bgProg, "uPulse"), Math.min(1.15, this.sourcePulse + b.bass * 0.35));
    gl.uniform1f(gl.getUniformLocation(this.bgProg, "uFlash"), this.flash);
    gl.uniform2f(gl.getUniformLocation(this.bgProg, "uSourceScreen"), srcScr[0], srcScr[1]);
    gl.uniform1f(gl.getUniformLocation(this.bgProg, "uSourceVis"), srcVis);
    gl.uniform1f(gl.getUniformLocation(this.bgProg, "uSourceScale"), srcScale);
    gl.uniform2f(gl.getUniformLocation(this.bgProg, "uNovaScreen"), novaScr[0], novaScr[1]);
    gl.uniform1f(gl.getUniformLocation(this.bgProg, "uNovaAge"), this.nova.age);
    gl.uniform1f(gl.getUniformLocation(this.bgProg, "uNovaScale"), novaScale);
    gl.uniform1f(gl.getUniformLocation(this.bgProg, "uDarkMatter"), this.darkMatterMode === 1 ? 1.0 : 0.0);
    gl.uniform1f(gl.getUniformLocation(this.bgProg, "uExpansion"), this.expansion);
    gl.uniform1f(gl.getUniformLocation(this.bgProg, "uCharge"), this.singularityCharge || 0.0);
    gl.uniform1f(
      gl.getUniformLocation(this.bgProg, "uNovaActive"),
      this.nova.active && novaScr[2] > 0 ? 1.0 : 0.0
    );
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Enable additive luminous blending for filaments & starlight
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

    // 2. Cosmic Web Filaments ("Everything is connected" — emerge cleanly after Big Bang!)
    const filVis = smoothstep(0.08, 0.42, this.expansion);
    if (this.showFilaments && filVis > 0.01) {
      gl.useProgram(this.lnProg);
      gl.bindVertexArray(this.lnVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.webPosBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.webVerts);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.lnProg, "uViewProj"), false, vp);
      gl.uniform1f(gl.getUniformLocation(this.lnProg, "uTime"), this.time);
      gl.uniform1f(gl.getUniformLocation(this.lnProg, "uPulse"), Math.min(1.2, this.sourcePulse + b.mid * 0.45));
      gl.uniform1f(gl.getUniformLocation(this.lnProg, "uPulseRadius"), this.sourcePulseRadius);
      gl.uniform1f(gl.getUniformLocation(this.lnProg, "uOpacity"), lerp(0.52, 0.40, this.expansion) * filVis * (0.45 + 0.55 * planetDim));
      gl.drawArrays(gl.LINES, 0, this.webVertCount);
    }

    // 3. Stars, Galaxies, Nebulae, Jets & NASA Exoplanet Beacons
    gl.useProgram(this.ptProg);
    gl.bindVertexArray(this.ptVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pos);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.ptProg, "uViewProj"), false, vp);
    gl.uniform1f(gl.getUniformLocation(this.ptProg, "uPixelRatio"), this.dpr);
    gl.uniform1f(gl.getUniformLocation(this.ptProg, "uGlowScale"), this.glowScale * (1.0 + b.high * 0.24));
    gl.uniform1f(gl.getUniformLocation(this.ptProg, "uExpansion"), this.expansion);
    gl.uniform1f(gl.getUniformLocation(this.ptProg, "uPulse"), Math.min(1.1, this.sourcePulse + b.bass * 0.28));
    gl.uniform1f(gl.getUniformLocation(this.ptProg, "uPulseRadius"), this.sourcePulseRadius);
    gl.drawArrays(gl.POINTS, 0, this.particleCount);

    // 4. Procedural 3D Planets, Moons, Saturn/Uranus Rings & Keplerian Orbits (Orion's Spur)
    if (this.planets) {
      this.planets.render(vp, eye, this.time, this.expansion, b.energy);
    }
  }

  _loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    this._step(dt);
    this._render();
    requestAnimationFrame((t) => this._loop(t));
  }
}
