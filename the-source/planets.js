/**
 * Ultra-Detailed Procedural 3D WebGL2 Planetary Systems Renderer
 * - 96x64 high-resolution spheres with analytical bump/normal mapping & 3D domain-warped fluid turbulence
 * - Gas Giants (Jupiter, Saturn, Uranus, Neptune): multi-octave Kelvin-Helmholtz swirling belts,
 *   Great Red Spot with eye wall, translucent Mie/Rayleigh volumetric atmosphere shell (no hard plastic limb),
 *   and REAL bidirectional shadows between Saturn and its Cassini rings!
 * - Terrestrial Worlds & Moons:
 *   * Earth: normal-mapped mountains, turquoise coastal bathymetry, swirling cloud deck casting shadows,
 *     two-tone sunset Rayleigh terminator, ocean sun-glint, and clustered golden night-side city lights.
 *   * Moon / Mercury: analytical circular impact craters with raised rims, shadowed bowls, ejecta rays & maria.
 *   * Mars: normal-mapped canyons, basalt highlands, polar ice caps & salmon-peach haze.
 * - Stars (Sun, TRAPPIST-1, Proxima): boiling plasma granulation, magnetic sunspots & volumetric corona shell.
 * - Built-in Camera Sphere Collision Resolver: guarantees NO planet, moon, or star ever passes through the camera!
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
uniform vec3 uCenter;
uniform float uRadius;
uniform float uTilt;
uniform int uHasRings;
uniform float uRingInner;
uniform float uRingOuter;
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

vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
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

float fbm(vec3 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++) {
    v += a * noise3(p);
    p = p * 2.03 + vec3(13.1, 7.7, 5.3);
    a *= 0.5;
  }
  return v;
}

// Analytical multi-scale crater field (Voronoi circular basins with raised rims)
float craterLayer(vec3 p, float scale) {
  vec3 q = p * scale;
  vec3 id = floor(q);
  vec3 f = fract(q);
  float h = 0.0;
  for (int z = -1; z <= 1; z++) {
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec3 nb = vec3(float(x), float(y), float(z));
        vec3 rnd = hash33(id + nb);
        vec3 c = nb + rnd * 0.78 + 0.11;
        float d = length(f - c);
        float rad = 0.18 + rnd.z * 0.34;
        if (d < rad * 1.45) {
          float u = d / rad;
          float bowl = smoothstep(0.0, 0.92, u);
          float rim = exp(-pow((u - 0.96) / 0.18, 2.0)) * 0.34;
          float depression = (1.0 - bowl * bowl) * 0.52;
          h += (rim - depression) * (0.45 + 0.55 * rnd.x);
        }
      }
    }
  }
  return h;
}

// Domain-warped fluid turbulence for gas giants (emulates zonal jet shear & eddies)
vec2 gasTurbulence(vec3 p, float t, float scale) {
  vec3 q = p * scale;
  vec3 w1 = vec3(
    fbm(q + vec3(t * 0.04, 0.0, 0.0)),
    fbm(q + vec3(4.2, -t * 0.03, 1.7)),
    fbm(q + vec3(-2.1, 3.8, t * 0.03))
  );
  vec3 w2 = vec3(
    fbm(q * 1.85 + w1 * 1.65 + vec3(t * 0.06, 0.0, 0.0)),
    fbm(q * 1.85 + w1 * 1.65 + vec3(2.9, 5.1, 0.0)),
    0.0
  );
  return vec2(w1.x, w2.x);
}

// Compute real shadow cast by Saturn/Uranus rings onto the planet's cloud tops
float ringShadowOnPlanet(vec3 worldPos, vec3 L) {
  if (uHasRings == 0) return 1.0;
  float ct = cos(uTilt), st = sin(uTilt);
  // Ring plane normal in world space is tilted Y axis: (-sin(tilt), cos(tilt), 0)
  vec3 rn = vec3(-st, ct, 0.0);
  float denom = dot(L, rn);
  if (abs(denom) < 0.001) return 1.0;
  float t = -dot(worldPos - uCenter, rn) / denom;
  if (t <= 0.0) return 1.0;
  vec3 hit = (worldPos + L * t) - uCenter;
  float r = length(hit) / max(0.001, uRadius);
  if (r < uRingInner || r > uRingOuter) return 1.0;
  float u = (r - uRingInner) / max(0.001, uRingOuter - uRingInner);
  float cassini = 1.0 - 0.85 * exp(-pow((u - 0.62) / 0.032, 2.0));
  float density = (0.45 + 0.35 * sin(u * 68.0)) * cassini;
  return clamp(1.0 - density * 0.72, 0.25, 1.0);
}

// Screen-space derivative normal perturbation for crisp micro-relief (craters, mountains, clouds)
vec3 bumpNormal(vec3 N, vec3 pos, float height, float strength) {
  vec3 dpdx = dFdx(pos);
  vec3 dpdy = dFdy(pos);
  float dhdx = dFdx(height);
  float dhdy = dFdy(height);
  vec3 r1 = cross(dpdy, N);
  vec3 r2 = cross(N, dpdx);
  float det = dot(dpdx, r1);
  if (abs(det) < 1e-8) return N;
  vec3 grad = sign(det) * (dhdx * r1 + dhdy * r2) / max(1e-6, abs(det));
  return normalize(N - grad * strength);
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(uLightPos - vWorldPos);
  vec3 P = normalize(vLocalDir);

  float ndv = max(0.0, dot(N, V));
  float ndlRaw = dot(N, L);
  float rim = pow(1.0 - ndv, 3.0);

  // 0: The Sun | 9: Red Dwarf Star (high-detail convection granulation + magnetic sunspots)
  if (uType == 0 || uType == 9) {
    vec2 gt = gasTurbulence(P, uTime * 2.2, 4.2);
    float gran = fbm(P * 14.0 + vec3(gt.x * 1.4, uTime * 0.25, gt.y * 1.4));
    float spots = smoothstep(0.74, 0.84, fbm(P * 5.2 + vec3(uTime * 0.05)));
    float limbDark = pow(ndv, 0.52);
    vec3 hotCore = uColorA * 1.25;
    vec3 midPlasma = mix(uColorB, uColorA, smoothstep(0.22, 0.84, gran * 0.65 + gt.y * 0.35));
    vec3 surf = mix(midPlasma, hotCore, smoothstep(0.68, 0.92, gran));
    surf *= (1.0 - spots * 0.58);
    surf *= (0.58 + 0.60 * limbDark + uAudioEnergy * 0.14);
    surf += uAtmo * pow(1.0 - ndv, 2.2) * (0.75 + uAudioEnergy * 0.30);
    fragColor = vec4(surf, 1.0);
    return;
  }

  vec3 albedo = uColorA;
  vec3 surfN = N;
  float spec = 0.0;
  vec3 emissive = vec3(0.0);
  float isGas = 0.0;
  float terminatorWarmth = 0.0;

  if (uType == 1) {
    // Moon / Mercury / Icy Moons: multi-scale craters + maria + micro-regolith bump
    float maria = fbm(P * 2.3 + vec3(0.4, -0.2, 0.7));
    float c1 = craterLayer(P, 3.8);
    float c2 = craterLayer(P, 9.5) * 0.55;
    float c3 = craterLayer(P, 20.0) * 0.25;
    float micro = fbm(P * 28.0);
    float h = c1 + c2 + c3 + (micro - 0.5) * 0.16;
    surfN = bumpNormal(N, vWorldPos, h, 0.42);
    float ejecta = smoothstep(0.14, 0.36, c1 + c2);
    albedo = mix(uColorB, uColorA, smoothstep(0.35, 0.68, maria) * 0.72 + ejecta * 0.35);
    albedo *= 0.82 + micro * 0.30 + clamp(h * 0.45, -0.18, 0.24);
  } else if (uType == 2) {
    // Venus / Io: thick swirling golden sulfuric bands + faint cloud bump
    isGas = 0.65;
    vec2 gt = gasTurbulence(P, uTime * 0.45, 2.6);
    float lat = P.y * 5.2 + gt.x * 2.1 + gt.y * 1.1;
    float bands = 0.5 + 0.5 * sin(lat * 2.8);
    albedo = mix(uColorB, uColorA, bands * 0.55 + gt.y * 0.45);
    surfN = bumpNormal(N, vWorldPos, gt.y, 0.08);
    terminatorWarmth = 0.35;
  } else if (uType == 3) {
    // Earth / Habitable Biosphere: normal-mapped continents, bathymetry, cloud shadows, sunset Rayleigh, city lights
    float cont = fbm(P * 2.65 + vec3(1.15, 0.35, -0.75));
    float ridge = fbm(P * 9.5 + vec3(cont * 1.4));
    float micro = fbm(P * 24.0);
    float elev = cont + (ridge - 0.5) * 0.15 + (micro - 0.5) * 0.05;
    float landMask = smoothstep(0.492, 0.518, elev);
    float coast = smoothstep(0.44, 0.495, elev) * (1.0 - landMask);
    float ice = smoothstep(0.77, 0.87, abs(P.y) + (ridge - 0.5) * 0.13);

    // Rich ocean bathymetry + turquoise continental shelves
    vec3 deepSea = uColorA * (0.58 + 0.36 * ridge);
    vec3 shelf = vec3(0.08, 0.52, 0.72);
    vec3 ocean = mix(deepSea, shelf, coast * 0.78);

    // Detailed biome coloring: rainforest emerald -> savanna ochre -> alpine rock -> snow peaks
    vec3 lush = mix(vec3(0.11, 0.38, 0.18), uColorB, 0.55);
    vec3 desert = vec3(0.72, 0.60, 0.38);
    vec3 alpine = vec3(0.48, 0.46, 0.44);
    float aridity = smoothstep(0.10, 0.45, 1.0 - abs(P.y) * 1.8) * smoothstep(0.50, 0.72, fbm(P * 4.5 + vec3(3.1)));
    vec3 land = mix(lush, desert, aridity * 0.75);
    land = mix(land, alpine, smoothstep(0.66, 0.78, elev));
    land = mix(land, vec3(0.95, 0.97, 1.0), smoothstep(0.77, 0.85, elev));

    albedo = mix(ocean, land, landMask);
    albedo = mix(albedo, vec3(0.93, 0.96, 1.0), ice);

    // Normal-mapped mountain relief on land only
    surfN = bumpNormal(N, vWorldPos, elev * landMask, 0.38);

    // Crisp sun specular reflection on liquid oceans
    vec3 H = normalize(L + V);
    spec = pow(max(0.0, dot(N, H)), 58.0) * (1.0 - landMask) * (1.0 - ice) * 0.72;

    // Multi-layer drifting trade-wind / cyclone clouds + subtle cloud shadows on surface below
    vec3 cloudP = P + vec3(uTime * 0.014, 0.0, -uTime * 0.010);
    vec2 swirl = gasTurbulence(cloudP, uTime * 0.25, 2.8);
    float cloudRaw = fbm(cloudP * 4.6 + vec3(swirl.x * 1.1, 0.0, swirl.y * 1.1));
    float clouds = smoothstep(0.51, 0.75, cloudRaw);
    float cloudShadow = smoothstep(0.52, 0.74, fbm((cloudP + L * 0.025) * 4.6 + vec3(swirl.x * 1.1, 0.0, swirl.y * 1.1)));
    albedo *= (1.0 - cloudShadow * 0.22 * (1.0 - clouds));
    albedo = mix(albedo, vec3(0.96, 0.98, 1.0), clouds * 0.82);
    spec *= (1.0 - clouds * 0.85);

    // Clustered warm golden city lights on night side (coastal & lowland bias)
    float night = smoothstep(0.06, -0.22, ndlRaw);
    float cityCluster = smoothstep(0.62, 0.78, fbm(P * 14.0)) * smoothstep(0.55, 0.82, fbm(P * 38.0));
    emissive = vec3(1.0, 0.76, 0.36) * cityCluster * landMask * (1.0 - ice) * (1.0 - clouds * 0.75) * night * 1.05;
    terminatorWarmth = 0.55;
  } else if (uType == 4) {
    // Mars: normal-mapped canyons, dark basalt plains & crisp polar ice caps
    float rust = fbm(P * 3.2);
    float canyons = fbm(P * 11.0 + vec3(rust * 1.2));
    float c1 = craterLayer(P, 5.5) * 0.35;
    float h = rust * 0.5 + canyons * 0.35 + c1;
    surfN = bumpNormal(N, vWorldPos, h, 0.36);
    float ice = smoothstep(0.83, 0.92, abs(P.y) + (rust - 0.5) * 0.09);
    albedo = mix(uColorB, uColorA, smoothstep(0.28, 0.74, rust) * 0.72 + canyons * 0.28);
    albedo = mix(albedo, vec3(0.95, 0.94, 0.93), ice);
    terminatorWarmth = 0.35;
  } else if (uType == 5) {
    // Jupiter: ultra-detailed fluid Kelvin-Helmholtz zonal belts, festoons, white ovals & Great Red Spot
    isGas = 1.0;
    vec2 gt = gasTurbulence(P, uTime * 0.38, 3.6);
    float jetShear = sin(P.y * 19.0) * 0.09;
    float lat = P.y * 12.5 + (gt.x - 0.5) * 1.45 + (gt.y - 0.5) * 0.75 + jetShear;
    float z1 = 0.5 + 0.5 * sin(lat * 2.0);
    float z2 = 0.5 + 0.5 * cos(lat * 4.6 + gt.y * 2.8);
    float festoons = smoothstep(0.64, 0.85, fbm(vec3(P.x * 12.0 + gt.x * 2.5, P.y * 22.0, P.z * 12.0)));

    vec3 cream = vec3(0.96, 0.91, 0.81);
    vec3 butter = vec3(0.88, 0.72, 0.50);
    vec3 sienna = vec3(0.74, 0.42, 0.24);
    vec3 slate = vec3(0.46, 0.52, 0.62);
    albedo = mix(butter, cream, smoothstep(0.2, 0.8, z1));
    albedo = mix(albedo, sienna, smoothstep(0.52, 0.90, z2) * 0.68);
    albedo = mix(albedo, slate, festoons * 0.28 * (1.0 - abs(P.y)));

    // Subtle swirling Great Red Spot with eye-wall & wake turbulence
    vec3 spotCenter = normalize(vec3(0.84, -0.34, 0.42));
    vec3 dSpot = P - spotCenter;
    float sRad = length(vec3(dSpot.x * 1.05, dSpot.y * 2.05, dSpot.z * 1.05));
    float spot = smoothstep(0.24, 0.06, sRad);
    float spotAngle = atan(dSpot.y * 2.0, dSpot.x) + (1.0 - sRad * 3.5) * 3.2 - uTime * 0.15;
    float spotSwirl = 0.5 + 0.5 * sin(spotAngle * 3.0 + fbm(P * 16.0) * 3.5);
    vec3 spotCol = mix(vec3(0.80, 0.25, 0.14), vec3(0.98, 0.64, 0.42), spotSwirl * 0.75);
    albedo = mix(albedo, spotCol, spot * 0.92);

    // Soft gaseous cloud-deck depth bump (velvety gas, not rocky!)
    surfN = bumpNormal(N, vWorldPos, gt.y * 0.6 + z2 * 0.4, 0.025);
    // Faint electric polar aurorae on dark limb
    float pole = smoothstep(0.86, 0.96, abs(P.y));
    emissive = vec3(0.32, 0.78, 1.0) * pole * smoothstep(0.15, -0.3, ndlRaw) * 0.24;
  } else if (uType == 6) {
    // Saturn: silky pale-gold laminar bands + delicate polar vortex
    isGas = 1.0;
    vec2 gt = gasTurbulence(P, uTime * 0.22, 3.2);
    float lat = P.y * 14.0 + (gt.x - 0.5) * 0.55;
    float b1 = 0.5 + 0.5 * sin(lat * 1.9);
    float b2 = 0.5 + 0.5 * sin(lat * 5.2 + gt.y * 1.4);
    albedo = mix(uColorB, uColorA, 0.30 + b1 * 0.52 + b2 * 0.18);
    // Subtle polar teal-slate tint (Saturn's north-polar hexagon region)
    albedo = mix(albedo, vec3(0.58, 0.66, 0.64), smoothstep(0.82, 0.96, abs(P.y)) * 0.45);
    surfN = bumpNormal(N, vWorldPos, b2, 0.015);
  } else if (uType == 7) {
    // Uranus: serene hazy cyan-aquamarine ice giant with subtle methane cloud veil
    isGas = 1.0;
    vec2 gt = gasTurbulence(P, uTime * 0.18, 2.5);
    float b = 0.5 + 0.5 * sin(P.y * 7.0 + gt.x * 0.8);
    albedo = mix(uColorB, uColorA, 0.42 + b * 0.58);
  } else if (uType == 8) {
    // Neptune: turbulent cobalt methane bands + bright high-altitude white cirrus streaks
    isGas = 1.0;
    vec2 gt = gasTurbulence(P, uTime * 0.45, 4.2);
    float b = 0.5 + 0.5 * sin(P.y * 10.5 + gt.x * 1.65);
    float cirrus = smoothstep(0.68, 0.85, fbm(vec3(P.x * 4.0 + gt.y * 1.5, P.y * 18.0, P.z * 4.0)));
    albedo = mix(uColorB, uColorA, 0.25 + b * 0.75);
    albedo = mix(albedo, vec3(0.84, 0.94, 1.0), cirrus * 0.68);
  }

  // Real ring shadow onto Saturn / Uranus cloud tops
  float rShadow = ringShadowOnPlanet(vWorldPos, L);

  // Soft wrap-diffuse for gas giants (light penetrates deep clouds) vs crisp Lambertian for rocky worlds
  float wrap = isGas * 0.22;
  float diff = max(0.0, (dot(surfN, L) + wrap) / (1.0 + wrap)) * rShadow;

  // Sunset Rayleigh orange-amber glow along day-night terminator for atmospheric worlds
  float terminator = exp(-pow((ndlRaw - 0.04) / 0.18, 2.0)) * rShadow;
  vec3 sunsetTint = vec3(1.0, 0.48, 0.22) * terminator * terminatorWarmth * 0.28;

  // Atmospheric Fresnel limb scattering (thicker, softer volumetric veil for gas giants & Earth)
  float sunRim = rim * smoothstep(-0.28, 0.55, ndlRaw) * rShadow;
  float ambient = 0.11 + isGas * 0.04 + uAudioEnergy * 0.03;

  vec3 lit = albedo * (ambient + diff * 1.12) + vec3(1.0, 0.96, 0.90) * spec * diff * rShadow;
  lit += sunsetTint;
  lit += uAtmo * sunRim * (uType == 3 ? 0.82 : (isGas > 0.5 ? 0.62 : 0.34));
  // Subtle gaseous limb softening so gas giants blend seamlessly into their outer atmosphere shell
  if (isGas > 0.5) {
    lit = mix(lit, uAtmo * (0.25 + diff * 0.75), pow(1.0 - ndv, 4.2) * 0.48);
  }
  lit += emissive;

  // Filmic ACES tone mapping
  lit = (lit * (2.51 * lit + 0.03)) / (lit * (2.43 * lit + 0.59) + 0.14);
  fragColor = vec4(lit, 1.0);
}`;

// Volumetric Outer Atmosphere / Corona Shell Shader (drawn slightly inflated around Stars, Gas Giants & Earth)
const ATMO_VS = `#version 300 es
precision highp float;
in vec3 aPos;
in vec3 aNormal;
uniform mat4 uViewProj;
uniform vec3 uCenter;
uniform float uRadius;
out vec3 vWorldPos;
out vec3 vNormal;
void main() {
  vWorldPos = uCenter + aPos * uRadius;
  vNormal = normalize(aNormal);
  gl_Position = uViewProj * vec4(vWorldPos, 1.0);
}`;

const ATMO_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNormal;
uniform vec3 uCamPos;
uniform vec3 uLightPos;
uniform vec3 uColor;
uniform float uIntensity;
uniform int uIsStar;
out vec4 fragColor;
void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  // Peaks hugging the planet/star horizon and feathers smoothly to 0 at the outer shell edge (zero bubble rim!)
  float ndv = abs(dot(N, V));
  float outerFeather = smoothstep(0.0, uIsStar == 1 ? 0.48 : 0.40, ndv);
  float innerGlow = pow(clamp(1.0 - ndv, 0.0, 1.0), uIsStar == 1 ? 1.8 : 2.6);
  float shell = outerFeather * innerGlow;
  float lit = 1.0;
  if (uIsStar == 0) {
    vec3 L = normalize(uLightPos - vWorldPos);
    lit = smoothstep(-0.30, 0.55, dot(N, L));
  }
  float alpha = shell * uIntensity * lit;
  fragColor = vec4(uColor * alpha, alpha);
}`;

const RING_VS = `#version 300 es
precision highp float;
in vec2 aPos;
uniform mat4 uViewProj;
uniform vec3 uCenter;
uniform float uInner;
uniform float uOuter;
uniform float uTilt;
out vec2 vRingPos;
out vec3 vWorldPos;
void main() {
  float r = length(aPos);
  vec2 dir = aPos / max(0.0001, r);
  float u = clamp((r - 0.5) * 2.0, 0.0, 1.0);
  float worldR = mix(uInner, uOuter, u);
  vec3 p = vec3(dir.x * worldR, 0.0, dir.y * worldR);
  float ct = cos(uTilt), st = sin(uTilt);
  vec3 pt = vec3(p.x * ct - p.y * st, p.x * st + p.y * ct, p.z);
  vRingPos = vec2(u, atan(dir.y, dir.x));
  vWorldPos = uCenter + pt;
  gl_Position = uViewProj * vec4(vWorldPos, 1.0);
}`;

const RING_FS = `#version 300 es
precision highp float;
in vec2 vRingPos;
in vec3 vWorldPos;
uniform vec3 uCenter;
uniform float uPlanetRadius;
uniform vec3 uLightPos;
uniform vec3 uColorA;
uniform vec3 uColorB;
out vec4 fragColor;
void main() {
  float t = vRingPos.x;
  float edge = smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.93, 1.0, t));
  // Cassini Division + Encke Gap + fine icy ringlets
  float cassini = 1.0 - 0.90 * exp(-pow((t - 0.62) / 0.030, 2.0));
  float encke = 1.0 - 0.65 * exp(-pow((t - 0.85) / 0.010, 2.0));
  float bands = 0.55 + 0.25 * sin(t * 90.0) + 0.20 * cos(t * 34.0);
  vec3 col = mix(uColorB, uColorA, clamp(bands, 0.0, 1.0));

  // Real ray-sphere shadow cast by Saturn onto its own rings!
  vec3 L = normalize(uLightPos - vWorldPos);
  vec3 oc = vWorldPos - uCenter;
  float proj = dot(oc, L);
  float shadow = 1.0;
  if (proj < 0.0) {
    float perp2 = dot(oc, oc) - proj * proj;
    float r2 = uPlanetRadius * uPlanetRadius;
    shadow = smoothstep(r2 * 0.94, r2 * 1.06, perp2);
    shadow = mix(0.14, 1.0, shadow);
  }

  float alpha = edge * cassini * encke * (0.28 + 0.44 * clamp(bands, 0.0, 1.0));
  fragColor = vec4(col * shadow, alpha);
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
    this.bodyPos = new Map();
    this.bodyMeta = new Map();

    this.planetProg = makeProgram(gl, PLANET_VS, PLANET_FS);
    this.atmoProg = makeProgram(gl, ATMO_VS, ATMO_FS);
    this.ringProg = makeProgram(gl, RING_VS, RING_FS);
    this.orbitProg = makeProgram(gl, ORBIT_VS, ORBIT_FS);

    // High-resolution 96x64 sphere for razor-smooth close-ups
    this._buildSphere(96, 64);
    this._buildRing(128);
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
      return buf;
    };
    const posBuf = bindAttr(pos, "aPos", 3);
    const normBuf = bindAttr(norm, "aNormal", 3);
    bindAttr(uv, "aUv", 2);

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    this.sphereVao = vao;
    this.sphereCount = idx.length;

    // Shared VAO for outer volumetric atmosphere/corona shell
    const avao = gl.createVertexArray();
    gl.bindVertexArray(avao);
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    const aP = gl.getAttribLocation(this.atmoProg, "aPos");
    if (aP >= 0) { gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 0, 0); }
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    const aN = gl.getAttribLocation(this.atmoProg, "aNormal");
    if (aN >= 0) { gl.enableVertexAttribArray(aN); gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, 0, 0); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    this.atmoVao = avao;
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
        const pPos = [sc[0] + Math.cos(ang) * r, sc[1], sc[2] + Math.sin(ang) * r];
        this.bodyPos.set(p.id, pPos);
        this.bodyMeta.set(p.id, { body: p, system: sys, starPos: sc });

        if (p.moons) {
          for (const m of p.moons) {
            const mang = (m.phase || 0) + time * (m.orbitSpeed || 1.2);
            const mr = m.orbitR * expansion;
            const mPos = [
              pPos[0] + Math.cos(mang) * mr,
              pPos[1] + Math.sin(mang * 0.5) * mr * 0.08,
              pPos[2] + Math.sin(mang) * mr,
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

  /**
   * Camera Sphere Collision Resolver:
   * Prevents ANY star, planet, moon, or ring plane from ever passing through the camera lens!
   */
  resolveCameraCollision(eye, expansion) {
    if (expansion < 0.48) return eye;
    const planetScale = Math.min(1.0, (expansion - 0.48) / 0.40);
    const out = [eye[0], eye[1], eye[2]];
    for (let pass = 0; pass < 2; pass++) {
      for (const [id, pos] of this.bodyPos.entries()) {
        const meta = this.bodyMeta.get(id);
        if (!meta) continue;
        const rad = meta.body.radius * planetScale;
        // Ringed planets & gas giants get extra generous clearance bubble
        const safeR = rad * (meta.body.hasRings ? 2.15 : 1.58) + 0.16;
        const dx = out[0] - pos[0];
        const dy = out[1] - pos[1];
        const dz = out[2] - pos[2];
        const d = Math.hypot(dx, dy, dz);
        if (d < safeR) {
          const inv = 1.0 / Math.max(0.0001, d);
          // Push smoothly outward + slight upward glide over limb
          const nx = d > 0.0001 ? dx * inv : 0;
          const ny = d > 0.0001 ? dy * inv : 1;
          const nz = d > 0.0001 ? dz * inv : 0;
          out[0] = pos[0] + nx * safeR;
          out[1] = pos[1] + ny * safeR + (safeR - d) * 0.22;
          out[2] = pos[2] + nz * safeR;
        }
      }
    }
    return out;
  }

  render(vp, camPos, time, expansion, audioEnergy) {
    // Planets & stars only condense into Orion's Spur AFTER the Big Bang expands galaxies into place!
    if (expansion < 0.48) return;
    const planetScale = Math.min(1.0, (expansion - 0.48) / 0.40);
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
        gl.uniform1f(uOrbAlp, (p.id === "earth" ? 0.30 : 0.14) * vis);
        gl.drawArrays(gl.LINE_STRIP, 0, this.orbitCount);

        if (p.moons && distToCam < 38) {
          const pPos = this.bodyPos.get(p.id);
          for (const m of p.moons) {
            gl.uniform3fv(uOrbC, pPos);
            gl.uniform1f(uOrbS, m.orbitR * expansion);
            gl.uniform3fv(uOrbCol, [0.72, 0.82, 0.96]);
            gl.uniform1f(uOrbAlp, 0.22 * vis);
            gl.drawArrays(gl.LINE_STRIP, 0, this.orbitCount);
          }
        }
      }
    }

    // 2. Solid Depth-Tested Ultra-Detailed 96x64 Procedural Spheres
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);

    gl.useProgram(this.planetProg);
    gl.bindVertexArray(this.sphereVao);
    const loc = (n) => gl.getUniformLocation(this.planetProg, n);
    gl.uniformMatrix4fv(loc("uViewProj"), false, vp);
    gl.uniform3fv(loc("uCamPos"), camPos);
    gl.uniform1f(loc("uTime"), time);
    gl.uniform1f(loc("uAudioEnergy"), audioEnergy);

    const ringed = [];
    const atmoList = [];

    const drawSphere = (body, pos, starPos) => {
      const r = body.radius * planetScale;
      const tilt = ((body.tiltDeg || 0) * Math.PI) / 180;
      gl.uniform3fv(loc("uCenter"), pos);
      gl.uniform1f(loc("uRadius"), r);
      gl.uniform1f(loc("uSpin"), time * (body.spinSpeed || 0.3));
      gl.uniform1f(loc("uTilt"), tilt);
      gl.uniform1i(loc("uHasRings"), body.hasRings ? 1 : 0);
      gl.uniform1f(loc("uRingInner"), body.ringInner || 1.3);
      gl.uniform1f(loc("uRingOuter"), body.ringOuter || 2.3);
      gl.uniform3fv(loc("uLightPos"), starPos);
      gl.uniform3fv(loc("uColorA"), body.colorA);
      gl.uniform3fv(loc("uColorB"), body.colorB);
      gl.uniform3fv(loc("uAtmo"), body.atmo || body.colorA);
      gl.uniform1i(loc("uType"), body.shaderType ?? 1);
      gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);

      // Queue soft volumetric outer atmosphere / corona halo for stars, Earth & gas giants
      const t = body.shaderType ?? 1;
      if (t === 0 || t === 9 || t === 3 || t === 5 || t === 6 || t === 7 || t === 8) {
        atmoList.push({ body, pos, starPos, r, isStar: t === 0 || t === 9 });
      }
    };

    for (const sys of this.systems) {
      const sc = this.bodyPos.get(sys.star.id);
      drawSphere(sys.star, sc, sc);
      for (const p of sys.planets) {
        const pPos = this.bodyPos.get(p.id);
        drawSphere(p, pPos, sc);
        if (p.hasRings) ringed.push({ p, pPos, starPos: sc });
        if (p.moons) {
          for (const m of p.moons) {
            drawSphere(m, this.bodyPos.get(m.id), sc);
          }
        }
      }
    }

    // 3. Translucent Planetary Rings with REAL Planet-on-Ring Eclipse Shadow!
    if (ringed.length > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(this.ringProg);
      gl.bindVertexArray(this.ringVao);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.ringProg, "uViewProj"), false, vp);
      for (const { p, pPos, starPos } of ringed) {
        const r = p.radius * planetScale;
        gl.uniform3fv(gl.getUniformLocation(this.ringProg, "uCenter"), pPos);
        gl.uniform1f(gl.getUniformLocation(this.ringProg, "uPlanetRadius"), r);
        gl.uniform3fv(gl.getUniformLocation(this.ringProg, "uLightPos"), starPos);
        gl.uniform1f(gl.getUniformLocation(this.ringProg, "uInner"), r * p.ringInner);
        gl.uniform1f(gl.getUniformLocation(this.ringProg, "uOuter"), r * p.ringOuter);
        gl.uniform1f(gl.getUniformLocation(this.ringProg, "uTilt"), ((p.tiltDeg || 26) * Math.PI) / 180);
        gl.uniform3fv(gl.getUniformLocation(this.ringProg, "uColorA"), p.colorA);
        gl.uniform3fv(gl.getUniformLocation(this.ringProg, "uColorB"), p.colorB);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.ringCount);
      }
      gl.depthMask(true);
    }

    // 4. Additive Volumetric Atmosphere & Star Corona Shells (gives gas giants & stars soft gaseous aura!)
    if (atmoList.length > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthMask(false);
      gl.useProgram(this.atmoProg);
      gl.bindVertexArray(this.atmoVao);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.atmoProg, "uViewProj"), false, vp);
      gl.uniform3fv(gl.getUniformLocation(this.atmoProg, "uCamPos"), camPos);
      for (const item of atmoList) {
        const shellScale = item.isStar ? 1.32 : (item.body.shaderType === 3 ? 1.08 : 1.12);
        const intensity = item.isStar ? 1.35 + audioEnergy * 0.45 : (item.body.shaderType === 3 ? 1.45 : 0.95);
        gl.uniform3fv(gl.getUniformLocation(this.atmoProg, "uCenter"), item.pos);
        gl.uniform1f(gl.getUniformLocation(this.atmoProg, "uRadius"), item.r * shellScale);
        gl.uniform3fv(gl.getUniformLocation(this.atmoProg, "uLightPos"), item.starPos);
        gl.uniform3fv(gl.getUniformLocation(this.atmoProg, "uColor"), item.body.atmo || item.body.colorA);
        gl.uniform1f(gl.getUniformLocation(this.atmoProg, "uIntensity"), intensity);
        gl.uniform1i(gl.getUniformLocation(this.atmoProg, "uIsStar"), item.isStar ? 1 : 0);
        gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);
      }
      gl.depthMask(true);
    }

    gl.disable(gl.DEPTH_TEST);
  }
}
