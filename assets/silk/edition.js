(() => {
  'use strict';
  const panel = document.getElementById('silk');
  if (!panel) return;
  const $ = id => panel.querySelector('#silk-' + id);
  const picks = Array.from(panel.querySelectorAll('[data-square]'));
  const still = $('still'), view = $('view'), play = $('play');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const base = new URL('./', document.currentScript.src);
  const url = file => new URL(file, base).href;
  const label = i => picks[i].getAttribute('aria-label');
  const code = i => picks[i].dataset.square;
  const wrap = i => (i + picks.length) % picks.length;
  const hint = $('hint'), controls = panel.querySelector('.silk-controls');
  let chosen = 1, active = false, started = false, stage, running = !media.matches;
  let playing = 0, timer = 0, last = 0, loading = 0, pausedByUser = false;
  const IDLE_FPS = 24;
  const palette = new Map();

  function stop() {
    if (timer) { clearTimeout(timer); timer = 0; }
    if (playing) { cancelAnimationFrame(playing); playing = 0; }
    last = 0;
  }

  function transport() {
    play.classList.toggle('rest', !running);
    const text = running ? 'Pause motion' : 'Play motion';
    play.setAttribute('aria-label', text);
    play.title = text;
  }
  function frame(now) {
    playing = 0;
    if (!active || document.hidden || !stage || view.hidden) { stop(); return; }
    const dt = last ? Math.min(.06, (now - last) / 1000) : 0;
    last = now;
    stage.frame(dt, running);
    if (stage.busy()) {
      playing = requestAnimationFrame(frame);
    } else if (running) {
      const wait = Math.max(16, Math.round(1000 / IDLE_FPS - (performance.now() - last)));
      timer = setTimeout(() => {
        timer = 0;
        if (active && !document.hidden && !playing && stage && !view.hidden) playing = requestAnimationFrame(frame);
      }, wait);
    } else {
      last = 0;
    }
  }
  function wake() {
    if (!active || document.hidden || !stage || view.hidden) { stop(); return; }
    if (timer) { clearTimeout(timer); timer = 0; }
    if (!playing) playing = requestAnimationFrame(frame);
  }
  function fallback() {
    stop();
    view.hidden = true;
    controls.hidden = true;
    still.hidden = false;
    hint.textContent = 'Digital silk';
  }
  async function change() {
    if (!stage) return;
    const i = chosen, request = ++loading;
    if (!palette.has(i)) {
      const img = new Image();
      img.src = url(code(i) + '.webp');
      palette.set(i, img);
    }
    const image = palette.get(i);
    try {
      await image.decode();
      if (request !== loading || i !== chosen) return;
      stage.dye(image);
      view.hidden = false;
      stage.frame(0, running);
      still.hidden = true;
      hint.textContent = 'Pull the silk';
      controls.hidden = false;
      wake();
      // Keep just the last few full patterns resident.
      palette.delete(i);
      palette.set(i, image);
      if (palette.size > 3) palette.delete(palette.keys().next().value);
    } catch (e) {
      palette.delete(i);
      if (i === chosen) fallback();
    }
  }
  function choose(n, focus) {
    chosen = wrap(n);
    const title = label(chosen);
    for (const [i, b] of picks.entries()) {
      b.setAttribute('aria-pressed', String(i === chosen));
      b.tabIndex = i === chosen ? 0 : -1;
    }
    if (focus) picks[chosen].focus({preventScroll:true});
    $('print').textContent = title;
    $('no').textContent = code(chosen);
    still.alt = title + ' digital silk scarf';
    still.src = url(code(chosen) + '-still.webp');
    view.setAttribute('aria-label', title + ' digital silk scarf');
    if (!stage) return;
    if (!palette.get(chosen)?.complete) {
      stage.dye(picks[chosen].firstElementChild);
      stage.frame(0, running);
    }
    change();
  }
  picks.forEach((b, i) => {
    b.tabIndex = i === chosen ? 0 : -1;
    b.addEventListener('click', () => choose(i, false));
    b.addEventListener('keydown', e => {
      const down = innerWidth <= 645 ? 5 : 1;
      const to = {ArrowLeft:i-1, ArrowRight:i+1, ArrowUp:i-down, ArrowDown:i+down, Home:0, End:picks.length-1};
      if (!Object.hasOwn(to, e.key)) return;
      e.preventDefault();
      choose(to[e.key], true);
    });
  });
  for (const b of panel.querySelectorAll('.silk-step')) {
    b.hidden = false;
    b.addEventListener('click', () => choose(chosen + (b.classList.contains('silk-back') ? -1 : 1), false));
  }
  play.addEventListener('click', () => {
    running = !running; pausedByUser = true;
    transport(); wake();
  });
  $('wind').addEventListener('click', () => { stage?.wind(); wake(); });
  $('reset').addEventListener('click', () => { stage?.reset(); wake(); });
  media.addEventListener?.('change', () => {
    if (!pausedByUser) { running = !media.matches; transport(); wake(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else wake(); });
  window.addEventListener('pageshow', wake);
  if (typeof ResizeObserver === 'function') new ResizeObserver(wake).observe(panel);
  else window.addEventListener('resize', wake);
  transport();
  async function enter(value) {
    active = value;
    if (!value) { stop(); return; }
    if (started) { wake(); return; }
    started = true;
    if (location.protocol === 'file:' || navigator.connection?.saveData) return;
    try {
      const data = await fetch(url('folds.bin?v=2'), {priority:'low'});
      if (!data.ok) throw Error();
      const poses = unpack(await data.arrayBuffer());
      stage = display(poses);
      view.addEventListener('webglcontextlost', e => { e.preventDefault(); fallback(); });
      view.addEventListener('webglcontextrestored', () => {
        try { stage = display(poses); change(); } catch (_) { fallback(); }
      });
      change();
    } catch (_) { fallback(); }
  }
  if ('IntersectionObserver' in window) {
    // Observe the scarf display box itself (threshold 0.35 = right as the cloth itself enters
    // view) so 1440x900 y=0 visits don't eagerly fetch folds.bin + 02.webp (1.01 MB) for a
    // 72 px heading peek, while taller monitors or a slight scroll wake it immediately.
    const watch = panel.querySelector('.silk-display') || panel;
    new IntersectionObserver(([entry]) => enter(entry.isIntersecting), {threshold:.35}).observe(watch);
  } else enter(true);

  const side = 41, count = 192, rows = side * side, length = rows * 3;
  function unpack(raw) {
    const bytes = new Int8Array(raw), poses = new Float32Array(count * length);
    let offset = 0;
    for (let i=0; i<poses.length; i++) {
      const d = bytes[offset++];
      poses[i] = d === -128
        ? ((bytes[offset++] & 255) + bytes[offset++] * 256) / 2048
        : (i < length ? 0 : poses[i-length]) + d/2048;
    }
    if (offset !== bytes.length) throw Error();
    return poses;
  }

  function display(poses) {
    const g = view.getContext('webgl', {alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:false});
    if (!g) throw Error();
    const program = g.createProgram();
    function shade(type, source) {
      const sh = g.createShader(type);
      g.shaderSource(sh,source);
      g.compileShader(sh);
      if (!g.getShaderParameter(sh,g.COMPILE_STATUS)) throw Error();
      g.attachShader(program,sh);
      g.deleteShader(sh);
    }
    shade(g.VERTEX_SHADER, `
      attribute vec3 position, normal;
      attribute vec2 st;
      uniform vec2 span;
      varying vec3 n, pos;
      varying vec2 uv;
      void main(){
        gl_Position=vec4(position.xy*span,-position.z*.62,1.-position.z*.205);
        n=normal; uv=st; pos=position;
      }`);
    shade(g.FRAGMENT_SHADER, `
      precision highp float;
      varying vec3 n, pos;
      varying vec2 uv;
      uniform sampler2D ink;
      float sq(float v){return v*v;}
      void main(){
        vec3 N=normalize(n), V=normalize(vec3(0.,0.,4.88)-pos);
        N=dot(N,V)<0.?-N:N;
        vec3 l=normalize(vec3(-.69,.81,.97));
        vec3 h=normalize(l+V), R=reflect(-V,N);
        float fill=.48+.51*max(0.,dot(N,l))+.07*max(0.,N.y);
        float rim=pow(clamp(1.-dot(V,N),0.,1.),3.);
        vec3 cloth=texture2D(ink,uv).rgb;
        float soft=exp(-sq((R.x+.59)*4.7)-sq((R.y-.39)*2.1));
        float thread=exp(-sq((dot(h,N)-.982)*20.));
        float reflex=.23*soft+.09*thread+.085*rim;
        vec2 bound=min(uv,1.-uv);
        float stitch=1.-smoothstep(.00045,.0034,min(bound.x,bound.y));
        vec3 c=cloth*(fill+stitch*.075)+reflex*mix(cloth,vec3(1.,.98,.93),.51);
        gl_FragColor=vec4(c,1.);
      }`);
    g.linkProgram(program);
    if (!g.getProgramParameter(program,g.LINK_STATUS)) throw Error();
    g.useProgram(program);
    const texture = g.createTexture();
    g.bindTexture(g.TEXTURE_2D,texture);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
    g.enable(g.DEPTH_TEST);
    const span = g.getUniformLocation(program, 'span');
    const div = side*2-1;
    const table = new Float32Array(div*div*8), tri = new Uint16Array((div-1)*(div-1)*6);
    for(let i=0,k=0; i<div*div; i++){
      const x=i%div,y=Math.floor(i/div);
      table[8*i+6]=x/(div-1); table[8*i+7]=y/(div-1);
      if(x+1<div&&y+1<div){tri.set([i,i+div,i+1,i+1,i+div,i+div+1],k);k+=6;}
    }
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer());
    g.bufferData(g.ELEMENT_ARRAY_BUFFER,tri,g.STATIC_DRAW);
    g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());
    for(const [key,n,off] of [['position',3,0],['normal',3,12],['st',2,24]]) {
      const at = g.getAttribLocation(program,key);
      g.enableVertexAttribArray(at);
      g.vertexAttribPointer(at,n,g.FLOAT,false,32,off);
    }
    const cloth = new Float32Array(length), delta = new Float32Array(3), speed = new Float32Array(3);
    let tick=0,gust=0,hold=null,unit=1,fade=0,pivot=0,fit=1;
    function dye(img) {
      if (!img.complete || !img.naturalWidth) return;
      g.bindTexture(g.TEXTURE_2D,texture);
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,img);
      const full = img.naturalWidth===1024 && img.naturalHeight===1024;
      if(full) g.generateMipmap(g.TEXTURE_2D);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER, full ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR);
    }
    function render() {
      const a=table;
      for(let y=0;y<side;y++)for(let x=0;x<side;x++){
        const i=(y*side+x)*3,k=(y*2*div+x*2)*8;
        a[k]=cloth[i];a[k+1]=cloth[i+1];a[k+2]=cloth[i+2];
      }
      for(let y=0;y<div;y+=2)for(let x=1;x<div;x+=2){
        const k=(y*div+x)*8;
        for(let l=k;l<k+3;l++){
          a[l]=(a[l-8]+a[l+8])*.5625-(a[x<2?l-8:l-24]+a[x+2>=div?l+8:l+24])*.0625;
        }
      }
      const d=div*8;
      for(let y=1;y<div;y+=2)for(let x=0;x<div;x++){
        const k=(y*div+x)*8;
        for(let l=k;l<k+3;l++){
          a[l]=(a[l-d]+a[l+d])*.5625-(a[y<2?l-d:l-d*3]+a[y+2>=div?l+d:l+d*3])*.0625;
        }
      }
      for(let i=0;i<div*div;i++){
        const j=i*8,l=i%div===0?j:j-8,r=i%div===div-1?j:j+8,t=i<div?j:j-d,b=i>=div*(div-1)?j:j+d;
        const x=a[r]-a[l], y=a[r+1]-a[l+1], z=a[r+2]-a[l+2];
        const u=a[t]-a[b], v=a[t+1]-a[b+1], w=a[t+2]-a[b+2];
        const X=y*w-z*v,Y=z*u-x*w,Z=x*v-y*u;
        const scale=1/Math.max(.0000001,Math.sqrt(X*X+Y*Y+Z*Z));
        a[j+3]=X*scale;a[j+4]=Y*scale;a[j+5]=Z*scale;
      }
      const w=view.clientWidth,h=view.clientHeight;
      if(!w||!h)return;
      const p=Math.min(2,Math.max(1.37,window.devicePixelRatio||1),1536/w,1240/h);
      const width=Math.round(w*p),height=Math.round(h*p);
      if(view.width!==width||view.height!==height){view.width=width;view.height=height;}
      const base=Math.min(w*(w<560?.832:.885),h*.848);
      let need=1;
      for(let j=0;j<a.length;j+=8){
        const z=1-a[j+2]*.205;
        need=Math.max(need,Math.abs(a[j])*base/(z*w*.475),Math.abs(a[j+1])*base/(z*h*.47));
      }
      fit=Math.max(need,fit+(need-fit)*.075);
      unit=base/fit;
      g.viewport(0,0,width,height);
      g.uniform2f(span,unit*2/w,unit*2/h);
      g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
      g.bufferData(g.ARRAY_BUFFER,table,g.DYNAMIC_DRAW);
      g.drawElements(g.TRIANGLES,tri.length,g.UNSIGNED_SHORT,0);
    }
    function pointer(e){
      const r=view.getBoundingClientRect(),scale=hold?.scale||unit;
      const width=scale*r.width/view.clientWidth,height=scale*r.height/view.clientHeight;
      return [(e.clientX-r.left-r.width*.5)/width,(r.top+r.height*.5-e.clientY)/height];
    }
    view.onpointerdown = e => {
      if(hold||e.button!==0)return;
      const [x,y]=pointer(e);
      let pick=-1,dist=.0046;
      for(let i=0;i<length;i+=3){
        const z=1-cloth[i+2]*.205;
        const score=(cloth[i]/z-x)**2+(cloth[i+1]/z-y)**2-cloth[i+2]*.002;
        if(score<dist){dist=score;pick=i;}
      }
      if(pick===-1)return;
      pivot=pick;
      hold={id:e.pointerId,x,y,i:pick,scale:unit,goal:[0,0,0]};
      view.setPointerCapture(e.pointerId);
      wake();
    };
    view.onpointermove = e => {
      if(e.pointerId!==hold?.id)return;
      const [x,y]=pointer(e);
      const dx=x-hold.x,dy=y-hold.y;
      const d=Math.hypot(dx,dy),k=Math.min(1,.38/Math.max(.0001,d));
      hold.goal=[dx*k,dy*k,Math.min(.235,d*.63)];
      wake();
    };
    view.onpointercancel=view.onlostpointercapture=view.onpointerup=e=>{
      if(hold?.id===e.pointerId){hold=null;fade=1.6;wake();}
    };
    function frame(dt,move) {
      tick=(tick+(move&&!hold?dt*24:0))%count;
      const a=Math.floor(tick),q=tick-a,first=length*a,second=length*((a+1)%count);
      gust=Math.max(0,gust-dt);fade=Math.max(0,fade-dt);
      if(hold||fade>0){
        const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps;
        for(let j=0;j<steps;j++){
          for(let u=0;u<3;u++){
            const force=((hold?.goal[u]||0)-delta[u])*(hold?464:118);
            speed[u]=(speed[u]+h*force)*Math.exp(-(hold?30:10)*h);
            delta[u]+=speed[u]*h;
          }
        }
      }else{delta.fill(0);speed.fill(0);}
      for(let i=0;i<length;i++)cloth[i]=(1-q)*poses[first+i]+q*poses[second+i];
      if(hold||fade>0){
        const m=Math.hypot(...delta),r=.145+.68*m;
        const x=cloth[pivot],y=cloth[pivot+1],z=cloth[pivot+2],k=-.5/(r*r);
        for(let i=0;i<length;i+=3){
          const d=(cloth[i]-x)**2+(cloth[i+1]-y)**2+(cloth[i+2]-z)**2;
          const weight=Math.exp(k*d);
          cloth[i]+=weight*delta[0];
          cloth[i+1]+=weight*delta[1];
          cloth[i+2]+=weight*delta[2];
        }
      }
      if(gust){
        const u=(2.25-gust)/2.25,f=Math.sin(Math.PI*u)**2;
        for(let i=0;i<length;i+=3){
          const x=cloth[i],y=cloth[i+1],v=.45-y,phase=u*14-v*5+x*1.72;
          const z=cloth[i+2]+v*f*(.25+.13*Math.cos(phase));
          cloth[i+2]=z;
          cloth[i+1]=y+f*z*.55;
          cloth[i]=x+.048*f*Math.cos(4*cloth[i+1]+2*z+u*11);
        }
      }
      render();
    }
    return {
      frame,dye,
      busy:()=>hold!==null||gust>0||fade>0,
      wind(){gust=2.25;},
      reset(){tick=gust=fade=0;fit=1;hold=null;delta.fill(0);speed.fill(0);}
    };
  }
})();
