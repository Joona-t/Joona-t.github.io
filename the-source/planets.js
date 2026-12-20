/**
 * Procedural 3D WebGL2 Planet, Moon, Ring & Keplerian Orbit Renderer
 * Renders Our Solar System + neighboring Orion's Spur systems (TRAPPIST-1, Proxima Centauri)
 * directly inside the Milky Way's Orion–Cygnus Spur with GLSL procedural surfaces,
 * atmospheric Rayleigh scattering, clouds, night-side city lights, Jupiter's Great Red Spot,
 * Saturn's translucent Cassini rings, and live tracked Keplerian orbits.
 */

import { SOLAR_SYSTEM, ORION_SPUR_EXO_SYSTEMS } from "./nasa_catalog.js";

const PLANET_VS = `#version 300 es
precision highp float;

in vec3 aPos;
in vec3 aNormal;
in vec2 aUv;

uniform mat4 uViewProj;
uniform vec3 uCenter;
uniform float uRadius;
uniform float uSpin;
uniform float uTilt;

out vec3 vWorldPos;
out vec3 vNormal;
out vec3 vLocalDir;
out vec2 vUv;

void main() {
  // Axial spin around local Y, then axial tilt around Z
  float cs = cos(uSpin), sn = sin(uSpin);
  vec3 p = vec3(aPos.x * cs - aPos.z * sn, aPos.y, aPos.x * sn + aPos.z * cs);
  vec3 n = vec3(aNormal.x * cs - aNormal.z * sn, aNormal.y, aNormal.x * sn + aNormal.z * cs);

  float ct = cos(uTilt), st = sin(uTilt);
  vec3 pt = vec3(p.x * ct - p.y * st, p.x * st + p.y * ct, p.z);
  vec3 nt = vec3(n.x * ct - n.y * st, n.x * st + n.y * ct, n.z);

  vLocalDir = normalize(aPos);
  vNormal = normalize(nt);
  vWorldPos = uCenter + pt * uRadius;
  vUv = aUv;
  gl_Position = uViewProj * vec4(vWorldPos, 1.0);
}`;

const PLANET_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in vec3 vLocalDir;
in vec2 vUv;

uniform vec3 uCamPos;
uniform vec3 uLightPos;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uAtmo;
uniform int uType;
uniform float uTime;
uniform float uAudioEnergy;

out vec4 fragColor;

float hash3(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
        mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
        mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise3(p);
    p = p * 2.04 + vec3(13.1, 7.7, 5.3);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(uLightPos - vWorldPos);
  vec3 P = normalize(vLocalDir);

  float ndl = dot(N, L);
  float diff = max(0.0, ndl);
  float rim = pow(1.0 - max(0.0, dot(N, V)), 3.2);
  float sunRim = rim * smoothstep(-0.35, 0.65, ndl);

  // 0: The Sun | 9: Red Dwarf Star (emissive plasma granulation)
  if (uType == 0 || uType == 9) {
    float gran = fbm3(P * 5.2 + vec3(uTime * 0.12, -uTime * 0.08, uTime * 0.06));
    float flare = fbm3(P * 11.0 - vec3(uTime * 0.22));
    float limb = pow(max(0.0, dot(N, V)), 0.45);
    vec3 surf = mix(uColorB, uColorA, smoothstep(0.25, 0.82, gran * 0.72 + flare * 0.28));
    surf *= (0.72 + 0.48 * limb + uAudioEnergy * 0.18);
    surf += uAtmo * rim * (0.65 + uAudioEnergy * 0.35);
    fragColor = vec4(surf, 1.0);
    return;
  }

  vec3 albedo = uColorA;
  float spec = 0.0;
  vec3 emissive = vec3(0.0);

  if (uType == 1) {
    // Mercury / Moon / Icy Moons: crisp cratered regolith & maria
    float maria = fbm3(P * 2.4);
    float craters = fbm3(P * 9.5);
    float micro = fbm3(P * 22.0);
    float ridge = smoothstep(0.42, 0.72, craters);
    albedo = mix(uColorB, uColorA, smoothstep(0.32, 0.68, maria) * 0.72 + ridge * 0.28);
    albedo *= 0.82 + micro * 0.32;
  } else if (uType == 2) {
    // Venus / Io: dense swirling golden cloud/volcanic bands
    float lat = P.y * 4.5 + fbm3(P * 3.0 + vec3(uTime * 0.04)) * 1.4;
    float bands = 0.5 + 0.5 * sin(lat * 3.2);
    albedo = mix(uColorB, uColorA, bands * 0.65 + fbm3(P * 5.0) * 0.35);
  } else if (uType == 3) {
    // Earth / Habitable-zone Biosphere: continents, sapphire oceans, ice caps, clouds, night city lights
    float cont = fbm3(P * 2.7 + vec3(1.2, 0.4, -0.8));
    float detail = fbm3(P * 7.5);
    float landMask = smoothstep(0.49, 0.535, cont + (detail - 0.5) * 0.12);
    float ice = smoothstep(0.76, 0.88, abs(P.y) + (detail - 0.5) * 0.14);

    vec3 deepOcean = uColorA * (0.68 + 0.42 * detail);
    vec3 land = mix(uColorB, vec3(0.68, 0.58, 0.36), smoothstep(0.54, 0.74, cont));
    land = mix(land, vec3(0.55, 0.52, 0.48), smoothstep(0.72, 0.85, cont));
    albedo = mix(deepOcean, land, landMask);
    albedo = mix(albedo, vec3(0.94, 0.97, 1.0), ice);

    // Specular ocean glint
    vec3 H = normalize(L + V);
    spec = pow(max(0.0, dot(N, H)), 42.0) * (1.0 - landMask) * (1.0 - ice) * 0.55;

    // Drifting white cloud layer
    float clouds = smoothstep(0.53, 0.76, fbm3(P * 4.2 + vec3(uTime * 0.025, 0.0, -uTime * 0.018)));
    albedo = mix(albedo, vec3(0.96, 0.98, 1.0), clouds * 0.72);

    // Subtle warm golden city lights on the night hemisphere (over land)
    float night = smoothstep(0.08, -0.25, ndl);
    float cities = smoothstep(0.64, 0.78, fbm3(P * 18.0)) * landMask * (1.0 - ice) * (1.0 - clouds * 0.7);
    emissive = vec3(1.0, 0.76, 0.38) * cities * night * 0.65;
  } else if (uType == 4) {
    // Mars: iron-oxide plains, canyons & polar ice caps
    float rust = fbm3(P * 3.4);
    float canyons = fbm3(P * 8.0);
    float ice = smoothstep(0.84, 0.93, abs(P.y) + (rust - 0.5) * 0.08);
    albedo = mix(uColorB, uColorA, smoothstep(0.3, 0.72, rust) * 0.75 + canyons * 0.25);
    albedo = mix(albedo, vec3(0.95, 0.94, 0.92), ice);
  } else if (uType == 5) {
    // Jupiter: turbulent zonal belts + iconic Great Red Spot
    float turb = fbm3(P * 4.8 + vec3(uTime * 0.02, 0.0, 0.0));
    float lat = P.y * 9.5 + (turb - 0.5) * 1.35;
    float b1 = 0.5 + 0.5 * sin(lat * 2.1);
    float b2 = 0.5 + 0.5 * cos(lat * 4.7 + turb * 2.4);
    vec3 cream = vec3(0.95, 0.89, 0.78);
    vec3 ochre = vec3(0.82, 0.56, 0.36);
    vec3 rust = vec3(0.64, 0.32, 0.20);
    albedo = mix(ochre, cream, b1);
    albedo = mix(albedo, rust, smoothstep(0.55, 0.92, b2) * 0.62);

    // Great Red Spot at southern tropical latitude
    vec3 spotCenter = normalize(vec3(0.85, -0.34, 0.40));
    vec3 dSpot = P - spotCenter;
    float spotDist = length(vec3(dSpot.x * 1.1, dSpot.y * 2.1, dSpot.z * 1.1));
    float spot = smoothstep(0.24, 0.07, spotDist);
    float swirl = fbm3(P * 14.0 + vec3(spot * 2.0));
    albedo = mix(albedo, mix(vec3(0.86, 0.28, 0.16), vec3(0.98, 0.62, 0.40), swirl), spot * 0.88);
  } else if (uType == 6) {
    // Saturn: silky pale-gold subtle bands
    float turb = fbm3(P * 3.8);
    float lat = P.y * 10.0 + (turb - 0.5) * 0.55;
    float b = 0.5 + 0.5 * sin(lat * 1.8);
    albedo = mix(uColorB, uColorA, 0.35 + b * 0.65);
  } else if (uType == 7) {
    // Uranus: serene icy cyan-aquamarine
    float b = 0.5 + 0.5 * sin(P.y * 6.0 + fbm3(P * 3.0) * 0.6);
    albedo = mix(uColorB, uColorA, 0.5 + 0.5 * b);
  } else if (uType == 8) {
    // Neptune: deep cobalt bands + bright methane cirrus streaks
    float turb = fbm3(P * 5.2 + vec3(uTime * 0.03, 0.0, 0.0));
    float b = 0.5 + 0.5 * sin(P.y * 8.5 + turb * 1.4);
    float cirrus = smoothstep(0.72, 0.86, fbm3(vec3(P.x * 3.0, P.y * 16.0, P.z * 3.0)));
    albedo = mix(uColorB, uColorA, b);
    albedo = mix(albedo, vec3(0.78, 0.92, 1.0), cirrus * 0.55);
  }

  // Lighting: subtle cosmic ambient + crisp directional starlight + atmospheric Fresnel limb
  float ambient = 0.14 + uAudioEnergy * 0.04;
  vec3 lit = albedo * (ambient + diff * 1.08) + vec3(1.0, 0.96, 0.88) * spec * diff;
  lit += uAtmo * sunRim * (uType == 3 ? 0.72 : 0.42);
  lit += emissive;

  // Filmic tone-map so planets stay crisp and velvety
  lit = (lit * (2.51 * lit + 0.03)) / (lit * (2.43 * lit + 0.59) + 0.14);
  fragColor = vec4(lit, 1.0);
}`;

const RING_VS = `#version 300 es
precision highp float;
in vec2 aPos; // unit ring x,z in [-1, 1]
uniform mat4 uViewProj;
uniform vec3 uCenter;
uniform float uInner;
uniform float uOuter;
uniform float uTilt;
out vec2 vRingPos;
void main() {
  float r = length(aPos);
  vec2 dir = aPos / max(0.0001, r);
  float worldR = mix(uInner, uOuter, clamp((r - 0.5) * 2.0, 0.0, 1.0));
  vec3 p = vec3(dir.x * worldR, 0.0, dir.y * worldR);
  float ct = cos(uTilt), st = sin(uTilt);
  vec3 pt = vec3(p.x * ct - p.y * st, p.x * st + p.y * ct, p.z);
  vRingPos = vec2(clamp((r - 0.5) * 2.0, 0.0, 1.0), atan(dir.y, dir.x));
  gl_Position = uViewProj * vec4(uCenter + pt, 1.0);
}`;

const RING_FS = `#version 300 es
precision highp float;
in vec2 vRingPos; // (t 0..1 radial, angle)
uniform vec3 uColorA;
uniform vec3 uColorB;
out vec4 fragColor;
void main() {
  float t = vRingPos.x;
  float edge = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.92, 1.0, t));
  // Cassini Division gap around t = 0.62
  float cassini = 1.0 - 0.85 * exp(-pow((t - 0.62) / 0.032, 2.0));
  float bands = 0.62 + 0.38 * sin(t * 68.0) * cos(t * 23.0);
  vec3 col = mix(uColorB, uColorA, bands);
  float alpha = edge * cassini * (0.34 + 0.34 * bands);
  fragColor = vec4(col, alpha);
}`;

const ORBIT_VS = `#version 300 es
precision highp float;
in vec3 aPos;
uniform mat4 uViewProj;
uniform vec3 uCenter;
uniform float uScale;
void main() {
  gl_Position = uViewProj * vec4(uCenter + aPos * uScale, 1.0);
}`;

const ORBIT_FS = `#version 300 es
precision highp float;
uniform vec3 uColor;
uniform float uAlpha;
out vec4 fragColor;
void main() {
  fragColor = vec4(uColor * uAlpha, uAlpha);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s));
  }
  return s;
}

function makeProgram(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p));
  }
  return p;
}

export class PlanetarySystemsRenderer {
  constructor(gl) {
    this.gl = gl;
    this.systems = [SOLAR_SYSTEM, ...ORION_SPUR_EXO_SYSTEMS];
    this.bodyPos = new Map(); // id -> [x,y,z]
    this.bodyMeta = new Map(); // id -> { body, system }

    this.planetProg = makeProgram(gl, PLANET_VS, PLANET_FS);
    this.ringProg = makeProgram(gl, RING_VS, RING_FS);
    this.orbitProg = makeProgram(gl, ORBIT_VS, ORBIT_FS);

    this._buildSphere(48, 32);
    this._buildRing(96);
    this._buildOrbitCircle(128);
    this.update(0, 1.0);
  }

  _buildSphere(lonSegs, latSegs) {
    const gl = this.gl;
    const pos = [];
    const norm = [];
    const uv = [];
    const idx = [];
    for (let y = 0; y <= latSegs; y++) {
      const v = y / latSegs;
      const phi = v * Math.PI;
      for (let x = 0; x <= lonSegs; x++) {
        const u = x / lonSegs;
        const theta = u * Math.PI * 2;
        const nx = Math.sin(phi) * Math.cos(theta);
        const ny = Math.cos(phi);
        const nz = Math.sin(phi) * Math.sin(theta);
        pos.push(nx, ny, nz);
        norm.push(nx, ny, nz);
        uv.push(u, v);
      }
    }
    for (let y = 0; y < latSegs; y++) {
      for (let x = 0; x < lonSegs; x++) {
        const a = y * (lonSegs + 1) + x;
        const b = a + lonSegs + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const bindAttr = (data, name, size) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(this.planetProg, name);
      if (loc >= 0) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      }
    };
    bindAttr(pos, "aPos", 3);
    bindAttr(norm, "aNormal", 3);
    bindAttr(uv, "aUv", 2);

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);

    this.sphereVao = vao;
    this.sphereCount = idx.length;
  }

  _buildRing(segs) {
    const gl = this.gl;
    const verts = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      verts.push(c * 0.5, s * 0.5, c * 1.0, s * 1.0);
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(this.ringProg, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.ringVao = vao;
    this.ringCount = (segs + 1) * 2;
  }

  _buildOrbitCircle(segs) {
    const gl = this.gl;
    const verts = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      verts.push(Math.cos(a), 0, Math.sin(a));
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(this.orbitProg, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
    this.orbitVao = vao;
    this.orbitCount = segs + 1;
  }

  /** Advance Keplerian orbital positions for all planets & moons */
  update(time, expansion) {
    for (const sys of this.systems) {
      const sc = [
        sys.center[0] * expansion,
        sys.center[1] * expansion,
        sys.center[2] * expansion,
      ];
      this.bodyPos.set(sys.star.id, sc);
      this.bodyMeta.set(sys.star.id, { body: sys.star, system: sys, starPos: sc });

      for (const p of sys.planets) {
        const ang = (p.phase || 0) + time * (p.orbitSpeed || 0.2);
        const r = p.orbitR * expansion;
        const px = sc[0] + Math.cos(ang) * r;
        const py = sc[1];
        const pz = sc[2] + Math.sin(ang) * r;
        const pPos = [px, py, pz];
        this.bodyPos.set(p.id, pPos);
        this.bodyMeta.set(p.id, { body: p, system: sys, starPos: sc });

        if (p.moons) {
          for (const m of p.moons) {
            const mang = (m.phase || 0) + time * (m.orbitSpeed || 1.2);
            const mr = m.orbitR * expansion;
            const mPos = [
              px + Math.cos(mang) * mr,
              py + Math.sin(mang * 0.5) * mr * 0.08,
              pz + Math.sin(mang) * mr,
            ];
            this.bodyPos.set(m.id, mPos);
            this.bodyMeta.set(m.id, { body: m, system: sys, starPos: sc, parentPos: pPos });
          }
        }
      }
    }
  }

  getBody(id) {
    const pos = this.bodyPos.get(id);
    const meta = this.bodyMeta.get(id);
    return pos && meta ? { pos, ...meta } : null;
  }

  render(vp, camPos, time, expansion, audioEnergy) {
    if (expansion < 0.25) return;
    const gl = this.gl;

    // 1. Subtle glowing Keplerian orbital paths (additive)
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.useProgram(this.orbitProg);
    gl.bindVertexArray(this.orbitVao);
    const uOrbVP = gl.getUniformLocation(this.orbitProg, "uViewProj");
    const uOrbC = gl.getUniformLocation(this.orbitProg, "uCenter");
    const uOrbS = gl.getUniformLocation(this.orbitProg, "uScale");
    const uOrbCol = gl.getUniformLocation(this.orbitProg, "uColor");
    const uOrbAlp = gl.getUniformLocation(this.orbitProg, "uAlpha");
    gl.uniformMatrix4fv(uOrbVP, false, vp);

    for (const sys of this.systems) {
      const sc = this.bodyPos.get(sys.star.id);
      const distToCam = Math.hypot(camPos[0] - sc[0], camPos[1] - sc[1], camPos[2] - sc[2]);
      const vis = Math.max(0, Math.min(1, 1.35 - distToCam / 110.0));
      if (vis <= 0.01) continue;

      for (const p of sys.planets) {
        gl.uniform3fv(uOrbC, sc);
        gl.uniform1f(uOrbS, p.orbitR * expansion);
        gl.uniform3fv(uOrbCol, p.atmo || [0.45, 0.78, 1.0]);
        gl.uniform1f(uOrbAlp, (p.id === "earth" ? 0.34 : 0.18) * vis);
        gl.drawArrays(gl.LINE_STRIP, 0, this.orbitCount);

        if (p.moons && distToCam < 38) {
          const pPos = this.bodyPos.get(p.id);
          for (const m of p.moons) {
            gl.uniform3fv(uOrbC, pPos);
            gl.uniform1f(uOrbS, m.orbitR * expansion);
            gl.uniform3fv(uOrbCol, [0.72, 0.82, 0.96]);
            gl.uniform1f(uOrbAlp, 0.24 * vis);
            gl.drawArrays(gl.LINE_STRIP, 0, this.orbitCount);
          }
        }
      }
    }

    // 2. Solid Depth-Tested 3D Procedural Spheres (Stars, Planets, Moons)
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);

    gl.useProgram(this.planetProg);
    gl.bindVertexArray(this.sphereVao);
    const uVP = gl.getUniformLocation(this.planetProg, "uViewProj");
    const uCenter = gl.getUniformLocation(this.planetProg, "uCenter");
    const uRadius = gl.getUniformLocation(this.planetProg, "uRadius");
    const uSpin = gl.getUniformLocation(this.planetProg, "uSpin");
    const uTilt = gl.getUniformLocation(this.planetProg, "uTilt");
    const uCamPos = gl.getUniformLocation(this.planetProg, "uCamPos");
    const uLightPos = gl.getUniformLocation(this.planetProg, "uLightPos");
    const uColA = gl.getUniformLocation(this.planetProg, "uColorA");
    const uColB = gl.getUniformLocation(this.planetProg, "uColorB");
    const uAtmo = gl.getUniformLocation(this.planetProg, "uAtmo");
    const uType = gl.getUniformLocation(this.planetProg, "uType");
    const uTime = gl.getUniformLocation(this.planetProg, "uTime");
    const uAudio = gl.getUniformLocation(this.planetProg, "uAudioEnergy");

    gl.uniformMatrix4fv(uVP, false, vp);
    gl.uniform3fv(uCamPos, camPos);
    gl.uniform1f(uTime, time);
    gl.uniform1f(uAudio, audioEnergy);

    const drawSphere = (body, pos, starPos) => {
      gl.uniform3fv(uCenter, pos);
      gl.uniform1f(uRadius, body.radius * expansion);
      gl.uniform1f(uSpin, time * (body.spinSpeed || 0.3));
      gl.uniform1f(uTilt, ((body.tiltDeg || 0) * Math.PI) / 180);
      gl.uniform3fv(uLightPos, starPos);
      gl.uniform3fv(uColA, body.colorA);
      gl.uniform3fv(uColB, body.colorB);
      gl.uniform3fv(uAtmo, body.atmo || body.colorA);
      gl.uniform1i(uType, body.shaderType || 1);
      gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
    };

    const ringed = [];
    for (const sys of this.systems) {
      const sc = this.bodyPos.get(sys.star.id);
      drawSphere(sys.star, sc, sc);
      for (const p of sys.planets) {
        const pPos = this.bodyPos.get(p.id);
        drawSphere(p, pPos, sc);
        if (p.hasRings) ringed.push({ p, pPos });
        if (p.moons) {
          for (const m of p.moons) {
            drawSphere(m, this.bodyPos.get(m.id), sc);
          }
        }
      }
    }

    // 3. Translucent Planetary Rings (Saturn & Uranus) with depth-read
    if (ringed.length > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(this.ringProg);
      gl.bindVertexArray(this.ringVao);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.ringProg, "uViewProj"), false, vp);
      for (const { p, pPos } of ringed) {
        gl.uniform3fv(gl.getUniformLocation(this.ringProg, "uCenter"), pPos);
        gl.uniform1f(gl.getUniformLocation(this.ringProg, "uInner"), p.radius * p.ringInner * expansion);
        gl.uniform1f(gl.getUniformLocation(this.ringProg, "uOuter"), p.radius * p.ringOuter * expansion);
        gl.uniform1f(gl.getUniformLocation(this.ringProg, "uTilt"), ((p.tiltDeg || 26) * Math.PI) / 180);
        gl.uniform3fv(gl.getUniformLocation(this.ringProg, "uColorA"), p.colorA);
        gl.uniform3fv(gl.getUniformLocation(this.ringProg, "uColorB"), p.colorB);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.ringCount);
      }
      gl.depthMask(true);
    }

    gl.disable(gl.DEPTH_TEST);
  }
}
