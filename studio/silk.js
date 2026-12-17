/* LoveSpark Studio silk: one square of cloth, drawn with WebGL from the Fabric Lab's recorded folds
 * (assets/silk/folds.bin: 192 poses of a 41 x 41 grid). The cloth can be pulled with a pointer.
 * New here: it holds two prints and dyes from the old one to the new one, the colour bleeding in from one side with
 * an irregular wet edge. A dye that is interrupted is first baked into a texture, so the next one starts from exactly
 * what is on screen and nothing flashes.
 *
 *   const poses = await LoveSparkSilk.load(url)          // Float32Array, throws on a bad file
 *   const silk = LoveSparkSilk.create(canvas, poses)      // throws without WebGL
 *   silk.dye(image, instant)  silk.swap(image)  silk.frame(dt, moving)  silk.busy()  silk.reset()  silk.onwake = fn
 */
(() => {
  'use strict';
  const SIDE = 41, COUNT = 192, LENGTH = SIDE * SIDE * 3, DYE_SECONDS = 1.1;

  function unpack(raw) {
    const bytes = new Int8Array(raw), poses = new Float32Array(COUNT * LENGTH);
    let offset = 0;
    for (let i = 0; i < poses.length; i++) {
      const d = bytes[offset++];
      poses[i] = d === -128
        ? ((bytes[offset++] & 255) + bytes[offset++] * 256) / 2048
        : (i < LENGTH ? 0 : poses[i - LENGTH]) + d / 2048;
    }
    if (offset !== bytes.length) throw Error('folds: bad length');
    return poses;
  }

  async function load(url) {
    const res = await fetch(url, {priority: 'low'});
    if (!res.ok) throw Error(`folds: ${res.status}`);
    return unpack(await res.arrayBuffer());
  }

  // The dye front, shared by the cloth shader and the bake pass so a baked frame matches the screen exactly.
  const DYE = `
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
    }
    // distance of this point from the dyed side (0 at the left edge, 1 at the right), with a ragged wet edge
    float front(vec2 uv){
      float n=noise(uv*vec2(3.,5.))*.55+noise(uv*vec2(9.,13.))*.3+noise(uv*31.)*.15;
      return uv.x*.86+(1.-uv.y)*.14+(n-.5)*.24;
    }
    float reach(float t){return mix(-.16,1.16,1.-(1.-t)*(1.-t));}
    float dyed(vec2 uv,float t){float s=reach(t);return smoothstep(s+.012,s-.012,front(uv));}
  `;

  function create(view, poses) {
    const g = view.getContext('webgl', {alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false});
    if (!g) throw Error('no webgl');
    function program(vs, fs) {
      const p = g.createProgram();
      for (const [type, src] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) {
        const sh = g.createShader(type);
        g.shaderSource(sh, src);
        g.compileShader(sh);
        if (!g.getShaderParameter(sh, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(sh));
        g.attachShader(p, sh);
        g.deleteShader(sh);
      }
      g.linkProgram(p);
      if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p));
      return p;
    }
    const cloth = program(`
      attribute vec3 position, normal;
      attribute vec2 st;
      uniform vec2 span;
      varying vec3 n, pos;
      varying vec2 uv;
      void main(){
        gl_Position=vec4(position.xy*span,-position.z*.62,1.-position.z*.205);
        n=normal; uv=st; pos=position;
      }`, `
      precision highp float;
      varying vec3 n, pos;
      varying vec2 uv;
      uniform sampler2D inkA, inkB;
      uniform float t;
      ${DYE}
      float sq(float v){return v*v;}
      void main(){
        vec3 N=normalize(n), V=normalize(vec3(0.,0.,4.88)-pos);
        N=dot(N,V)<0.?-N:N;
        vec3 l=normalize(vec3(-.69,.81,.97));
        vec3 h=normalize(l+V), R=reflect(-V,N);
        float k=dyed(uv,t);
        vec3 ink=mix(texture2D(inkA,uv).rgb,texture2D(inkB,uv).rgb,k);
        // the wet front: a little darker just behind the edge, drying as it moves on
        float s=reach(t), d=s-front(uv);
        float wet=smoothstep(-.01,.03,d)*exp(-max(d,0.)/.09)*(1.-smoothstep(.72,1.,t));
        ink*=1.-.13*wet;
        // How pale this print is, from its average colour (the 1 x 1 mip), so only pale prints are touched and a
        // dark print like Jardin de Nuit keeps the original light exactly.
        const vec3 Y=vec3(.299,.587,.114);
        vec3 mean=mix(texture2D(inkA,vec2(.5),12.).rgb,texture2D(inkB,vec2(.5),12.).rgb,k);
        float pale=smoothstep(.62,.9,dot(mean,Y));
        float pearl=smoothstep(.86,.94,dot(mean,Y));
        float lit=max(0.,dot(N,l));
        float fill=.48+.51*lit+.07*max(0.,N.y);
        // Pale silk is lit from inside too: light bounces through the cloth, so its folds go deeper and MORE
        // saturated in its own colour (rose for sakura, warm shell with a touch of lilac for pearl), never grey.
        vec3 deep=pow(ink,vec3(2.3));
        deep=mix(vec3(dot(deep,Y)),deep,1.7);
        deep=mix(deep,deep*vec3(.985,.97,1.025),pearl);
        float shade=smoothstep(.0,.5,1.-fill);
        vec3 body=mix(ink,deep,shade)*(.88+.2*lit);
        vec3 base=mix(ink*fill,body,pale);
        float rim=pow(clamp(1.-dot(V,N),0.,1.),3.);
        float soft=exp(-sq((R.x+.59)*4.7)-sq((R.y-.39)*2.1));
        float thread=exp(-sq((dot(h,N)-.982)*20.));
        float reflex=(.23*soft+.09*thread+.085*rim)*(1.-.5*pale);
        vec2 bound=min(uv,1.-uv);
        float stitch=1.-smoothstep(.00045,.0034,min(bound.x,bound.y));
        vec3 c=base+ink*stitch*.075+reflex*mix(ink,vec3(1.,.98,.93),.51);
        // pearl highlights stop short of white, so the weave and the hem still show where the light is
        // a soft shoulder, not a hard limit: light above .84 rolls off toward the cap, so the gentle folds and the
        // sheen keep their gradation across the whole cloth instead of clipping to one flat white
        vec3 cap=vec3(.975,.958,.958), kn=vec3(.84);
        vec3 over=max(c-kn,0.);
        vec3 roll=min(c,kn)+(cap-kn)*(1.-exp(-over/(cap-kn)));
        c=mix(c,roll,pearl);
        gl_FragColor=vec4(c,1.);
      }`);
    const bake = program(`
      attribute vec2 corner;
      varying vec2 uv;
      void main(){uv=corner*.5+.5;gl_Position=vec4(corner,0.,1.);}`, `
      precision highp float;
      varying vec2 uv;
      uniform sampler2D inkA, inkB;
      uniform float t;
      ${DYE}
      void main(){gl_FragColor=vec4(mix(texture2D(inkA,uv).rgb,texture2D(inkB,uv).rgb,dyed(uv,t)),1.);}`);

    // three textures: A (dyed from), B (dyed to) and a spare the bake pass writes into
    const TEX = 1024;
    const tex = () => {
      const x = g.createTexture();
      g.bindTexture(g.TEXTURE_2D, x);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, TEX, TEX, 0, g.RGBA, g.UNSIGNED_BYTE, null);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
      return x;
    };
    let A = tex(), B = tex(), spare = tex(), t = 1, ready = false;
    const fbo = g.createFramebuffer();
    const corners = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, corners);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);

    function upload(x, img) {
      g.bindTexture(g.TEXTURE_2D, x);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img);
      mip(x, img.naturalWidth === img.naturalHeight && (img.naturalWidth & (img.naturalWidth - 1)) === 0);
    }
    function mip(x, pot) {
      g.bindTexture(g.TEXTURE_2D, x);
      if (pot) g.generateMipmap(g.TEXTURE_2D);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, pot ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR);
    }
    function bindInks(p) {
      g.useProgram(p);
      g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, A);
      g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, B);
      g.uniform1i(g.getUniformLocation(p, 'inkA'), 0);
      g.uniform1i(g.getUniformLocation(p, 'inkB'), 1);
      g.uniform1f(g.getUniformLocation(p, 't'), t);
    }
    // what is on screen now (A dyed toward B by t) -> the spare texture, which becomes A
    function bakeNow() {
      g.bindFramebuffer(g.FRAMEBUFFER, fbo);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, spare, 0);
      g.viewport(0, 0, TEX, TEX);
      g.disable(g.DEPTH_TEST);
      bindInks(bake);
      g.bindBuffer(g.ARRAY_BUFFER, corners);
      const at = g.getAttribLocation(bake, 'corner');
      for (let i = 0; i < 8; i++) g.disableVertexAttribArray(i);
      g.enableVertexAttribArray(at);
      g.vertexAttribPointer(at, 2, g.FLOAT, false, 0, 0);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      g.bindFramebuffer(g.FRAMEBUFFER, null);
      g.activeTexture(g.TEXTURE0);
      mip(spare, true);
      [A, spare] = [spare, A];
    }
    // dye(img): start colouring toward img. instant: no bleed (reduced motion, paused, first print)
    function dye(img, instant) {
      if (!img.complete || !img.naturalWidth) return;
      g.activeTexture(g.TEXTURE0);
      if (!ready || instant) {
        upload(B, img);
        if (!ready) upload(A, img);
        t = 1; ready = true;
        return;
      }
      if (t < 1) bakeNow();            // mid-dye: freeze what shows into A
      else [A, B] = [B, A];            // settled: what shows is B; it becomes the old print
      upload(B, img);
      t = 0;
    }

    // ---- the cloth mesh: the 41 x 41 pose grid, subdivided to 81 x 81 with a 4-point curve for smooth folds
    const div = SIDE * 2 - 1;
    const table = new Float32Array(div * div * 8), tri = new Uint16Array((div - 1) * (div - 1) * 6);
    for (let i = 0, k = 0; i < div * div; i++) {
      const x = i % div, y = Math.floor(i / div);
      table[8 * i + 6] = x / (div - 1); table[8 * i + 7] = y / (div - 1);
      if (x + 1 < div && y + 1 < div) { tri.set([i, i + div, i + 1, i + 1, i + div, i + div + 1], k); k += 6; }
    }
    const index = g.createBuffer(), verts = g.createBuffer();
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, index);
    g.bufferData(g.ELEMENT_ARRAY_BUFFER, tri, g.STATIC_DRAW);
    const attrs = [['position', 3, 0], ['normal', 3, 12], ['st', 2, 24]].map(([key, n, off]) => [g.getAttribLocation(cloth, key), n, off]);
    const span = g.getUniformLocation(cloth, 'span');

    const shape = new Float32Array(LENGTH), delta = new Float32Array(3), speed = new Float32Array(3);
    let tick = 0, hold = null, unit = 1, fade = 0, pivot = 0, fit = 0;

    function render() {
      const a = table;
      for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
        const i = (y * SIDE + x) * 3, k = (y * 2 * div + x * 2) * 8;
        a[k] = shape[i]; a[k + 1] = shape[i + 1]; a[k + 2] = shape[i + 2];
      }
      for (let y = 0; y < div; y += 2) for (let x = 1; x < div; x += 2) {
        const k = (y * div + x) * 8;
        for (let l = k; l < k + 3; l++) a[l] = (a[l - 8] + a[l + 8]) * .5625 - (a[x < 2 ? l - 8 : l - 24] + a[x + 2 >= div ? l + 8 : l + 24]) * .0625;
      }
      const d = div * 8;
      for (let y = 1; y < div; y += 2) for (let x = 0; x < div; x++) {
        const k = (y * div + x) * 8;
        for (let l = k; l < k + 3; l++) a[l] = (a[l - d] + a[l + d]) * .5625 - (a[y < 2 ? l - d : l - d * 3] + a[y + 2 >= div ? l + d : l + d * 3]) * .0625;
      }
      for (let i = 0; i < div * div; i++) {
        const j = i * 8, l = i % div === 0 ? j : j - 8, r = i % div === div - 1 ? j : j + 8, tp = i < div ? j : j - d, b = i >= div * (div - 1) ? j : j + d;
        const x = a[r] - a[l], y = a[r + 1] - a[l + 1], z = a[r + 2] - a[l + 2];
        const u = a[tp] - a[b], v = a[tp + 1] - a[b + 1], w = a[tp + 2] - a[b + 2];
        const X = y * w - z * v, Y = z * u - x * w, Z = x * v - y * u;
        const s = 1 / Math.max(1e-7, Math.sqrt(X * X + Y * Y + Z * Z));
        a[j + 3] = X * s; a[j + 4] = Y * s; a[j + 5] = Z * s;
      }
      const w = view.clientWidth, h = view.clientHeight;
      if (!w || !h) return;
      const p = Math.min(2, Math.max(1.37, devicePixelRatio || 1), 1536 / w, 1536 / h);
      const width = Math.round(w * p), height = Math.round(h * p);
      if (view.width !== width || view.height !== height) { view.width = width; view.height = height; }
      // the cloth's size follows the box only (no breakpoints), so a still captured at one size matches any other
      const base = Math.min(w, h) * .85;
      let need = 1;
      for (let j = 0; j < a.length; j += 8) {
        const z = 1 - a[j + 2] * .205;
        need = Math.max(need, Math.abs(a[j]) * base / (z * w * .475), Math.abs(a[j + 1]) * base / (z * h * .47));
      }
      fit = Math.max(need, fit + (need - fit) * .075);
      unit = base / fit;
      g.bindFramebuffer(g.FRAMEBUFFER, null);
      g.viewport(0, 0, width, height);
      g.enable(g.DEPTH_TEST);
      g.clearColor(0, 0, 0, 0);
      g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
      bindInks(cloth);
      g.uniform2f(span, unit * 2 / w, unit * 2 / h);
      g.bindBuffer(g.ARRAY_BUFFER, verts);
      g.bufferData(g.ARRAY_BUFFER, table, g.DYNAMIC_DRAW);
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, index);
      for (let i = 0; i < 8; i++) g.disableVertexAttribArray(i);
      for (const [at, n, off] of attrs) { g.enableVertexAttribArray(at); g.vertexAttribPointer(at, n, g.FLOAT, false, 32, off); }
      g.drawElements(g.TRIANGLES, tri.length, g.UNSIGNED_SHORT, 0);
    }

    // ---- pulling: grab the nearest point of the cloth and drag it on a spring
    function pointer(e) {
      const r = view.getBoundingClientRect(), s = hold?.scale || unit;
      const width = s * r.width / view.clientWidth, height = s * r.height / view.clientHeight;
      return [(e.clientX - r.left - r.width * .5) / width, (r.top + r.height * .5 - e.clientY) / height];
    }
    const on = (type, fn) => view.addEventListener(type, fn);
    let woke = () => {};
    on('pointerdown', e => {
      if (hold || e.button !== 0) return;
      const [x, y] = pointer(e);
      let pick = -1, dist = .0046;
      for (let i = 0; i < LENGTH; i += 3) {
        const z = 1 - shape[i + 2] * .205;
        const score = (shape[i] / z - x) ** 2 + (shape[i + 1] / z - y) ** 2 - shape[i + 2] * .002;
        if (score < dist) { dist = score; pick = i; }
      }
      if (pick === -1) return;
      pivot = pick;
      hold = {id: e.pointerId, x, y, scale: unit, goal: [0, 0, 0]};
      view.setPointerCapture(e.pointerId);
      woke();
    });
    on('pointermove', e => {
      if (e.pointerId !== hold?.id) return;
      const [x, y] = pointer(e);
      const dx = x - hold.x, dy = y - hold.y, d = Math.hypot(dx, dy), k = Math.min(1, .38 / Math.max(1e-4, d));
      hold.goal = [dx * k, dy * k, Math.min(.235, d * .63)];
      woke();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      on(type, e => { if (hold?.id === e.pointerId) { hold = null; fade = 1.6; woke(); } });
    }

    function frame(dt, moving) {
      if (t < 1) t = Math.min(1, t + dt / DYE_SECONDS);
      tick = (tick + (moving && !hold ? dt * 24 : 0)) % COUNT;
      const a = Math.floor(tick), q = tick - a, first = LENGTH * a, second = LENGTH * ((a + 1) % COUNT);
      fade = Math.max(0, fade - dt);
      if (hold || fade > 0) {
        const steps = Math.max(1, Math.ceil(dt * 120)), h = dt / steps;
        for (let j = 0; j < steps; j++) for (let u = 0; u < 3; u++) {
          const force = ((hold?.goal[u] || 0) - delta[u]) * (hold ? 464 : 118);
          speed[u] = (speed[u] + h * force) * Math.exp(-(hold ? 30 : 10) * h);
          delta[u] += speed[u] * h;
        }
      } else { delta.fill(0); speed.fill(0); }
      for (let i = 0; i < LENGTH; i++) shape[i] = (1 - q) * poses[first + i] + q * poses[second + i];
      if (hold || fade > 0) {
        const m = Math.hypot(...delta), r = .145 + .68 * m;
        const x = shape[pivot], y = shape[pivot + 1], z = shape[pivot + 2], k = -.5 / (r * r);
        for (let i = 0; i < LENGTH; i += 3) {
          const w = Math.exp(k * ((shape[i] - x) ** 2 + (shape[i + 1] - y) ** 2 + (shape[i + 2] - z) ** 2));
          shape[i] += w * delta[0]; shape[i + 1] += w * delta[1]; shape[i + 2] += w * delta[2];
        }
      }
      render();
    }

    // swap(img): the same print at full size replaces the tile picture it was dyed with; no new dye, no flash
    function swap(img) {
      if (!ready || !img.complete || !img.naturalWidth) return;
      g.activeTexture(g.TEXTURE0);
      upload(B, img);
    }

    return {
      swap,
      dye, frame,
      busy: () => hold !== null || fade > 0 || t < 1,
      reset() { tick = fade = 0; fit = 0; hold = null; delta.fill(0); speed.fill(0); t = 1; },
      set onwake(fn) { woke = fn; }
    };
  }

  window.LoveSparkSilk = {load, create, unpack};
})();
