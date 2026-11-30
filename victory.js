/* victory.js - lumalabas kapag natapos ang isang map (tinatawag ng game.js: showVictory(levelId)). */
(() => {
  'use strict';
  const LAST = 'purple';                                            // huling map sa pagkakasunod
  const reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a);

  const css = document.createElement('style');
  css.textContent = `
    #victory{position:fixed;inset:0;z-index:700;background:#050a24;overflow:hidden;font-family:'Press Start 2P',monospace;
             animation:vtFade .7s ease both}
    @keyframes vtFade{from{opacity:0}to{opacity:1}}
    #victory .vt-bg{position:absolute;inset:-2%;width:104%;height:104%;object-fit:cover;
                    animation:vtDrift 16s ease-in-out infinite alternate}
    @keyframes vtDrift{from{transform:scale(1) translate(0,0)}to{transform:scale(1.035) translate(-10px,-6px)}}
    #victory .vt-warp{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
    #victory .vt-glow{position:absolute;left:50%;top:40%;width:80vw;height:46vh;transform:translate(-50%,-50%);
                      background:radial-gradient(closest-side,rgba(150,210,255,.32),rgba(150,210,255,0));
                      animation:vtPulse 4.5s ease-in-out infinite;pointer-events:none}
    @keyframes vtPulse{0%,100%{opacity:.5}50%{opacity:1}}
    #victory .vt-fx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
    #victory .vt-sweep{position:absolute;left:-60%;top:30%;width:40%;height:22vh;pointer-events:none;mix-blend-mode:overlay;
                       background:linear-gradient(100deg,rgba(255,255,255,0) 0%,rgba(255,255,255,.55) 50%,rgba(255,255,255,0) 100%);
                       transform:skewX(-18deg);animation:vtSweep 5.5s ease-in-out infinite}
    @keyframes vtSweep{0%{left:-60%;opacity:0}12%{opacity:1}45%{left:110%;opacity:1}46%,100%{left:110%;opacity:0}}
    #victory .vt-vig{position:absolute;inset:0;pointer-events:none;
                     background:radial-gradient(ellipse at 50% 42%,rgba(0,0,0,0) 40%,rgba(2,3,16,.7) 100%)}
    #victory .vt-menu{position:absolute;left:0;right:0;bottom:7%;display:flex;flex-direction:column;align-items:center;gap:3.2vh;
                      animation:vtUp .9s .35s ease both}
    @keyframes vtUp{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}
    #victory .vt-btn{--c:#ffd24a;position:relative;font:inherit;font-size:clamp(12px,2.1vw,28px);letter-spacing:.06em;
                     padding:.55em 1.4em .6em;background:rgba(10,8,40,0);color:var(--c);border:3px solid transparent;
                     border-radius:4px;cursor:pointer;outline:none;text-shadow:0 3px 0 #7a1c00;
                     transition:transform .15s ease,background .15s ease,border-color .15s ease,box-shadow .15s ease,color .15s ease,text-shadow .15s ease}
    #victory .vt-exit{--c:#ff5a2a}
    #victory .vt-btn::before,#victory .vt-btn::after{content:'';position:absolute;top:50%;width:.62em;height:.62em;
                     background:var(--c);transform:translateY(-50%) rotate(45deg);opacity:0;
                     transition:opacity .15s ease,left .2s ease,right .2s ease}
    #victory .vt-btn::before{left:-1.5em}
    #victory .vt-btn::after{right:-1.5em}
    #victory .vt-btn.on{transform:scale(1.08);color:#fff;border-color:var(--c);background:rgba(18,10,62,.6);
                        box-shadow:0 0 0 3px rgba(10,8,40,.35),0 0 24px var(--c);text-shadow:0 3px 0 #7a1c00,0 0 14px var(--c)}
    #victory .vt-btn.on::before{opacity:1;left:-1.25em}
    #victory .vt-btn.on::after{opacity:1;right:-1.25em}`;
  document.head.appendChild(css);

  /* ---------- 1) gumagalaw na usok sa mismong image (WebGL domain warp) ----------
     Ang blue na bahagi lang ng image (usok) ang gumagalaw, kaya hindi nagiging malabo ang title.
     Kung hindi kaya ng browser (o naka-file:// na hindi pinapayagan ang texture), nananatili ang normal na image. */
  const WARP_FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec2 v;
    uniform sampler2D u_tex;
    uniform float u_t;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    float fbm(vec2 p){
      float s = 0.0, a = 0.5;
      for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.02 + vec2(1.7, 9.2); a *= 0.5; }
      return s;
    }
    void main(){
      vec4 base = texture2D(u_tex, v);
      float mask = smoothstep(0.03, 0.14, base.g - base.r);          // blue na usok lang
      vec2 p = v * vec2(5.3, 3.0);
      vec2 q = vec2(fbm(p + vec2(0.0, u_t * 0.05)), fbm(p + vec2(5.2, 1.3) - vec2(0.0, u_t * 0.04)));
      vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + u_t * 0.08), fbm(p + 3.0 * q + vec2(8.3, 2.8) - u_t * 0.06));
      vec2 off = (r - 0.5) * vec2(0.035, 0.05) * mask;
      vec3 col = texture2D(u_tex, v + off).rgb;
      float flow = fbm(p * 1.6 + r * 2.0 + u_t * 0.15);              // dumadaloy na liwanag sa usok
      col += mask * smoothstep(0.55, 0.9, flow) * vec3(0.10, 0.18, 0.26);
      gl_FragColor = vec4(col, 1.0);
    }`;
  const WARP_VS = `
    attribute vec2 a;
    varying vec2 v;
    void main(){ v = vec2(a.x * 0.5 + 0.5, 0.5 - a.y * 0.5); gl_Position = vec4(a, 0.0, 1.0); }`;

  function startWarp(el, img) {
    if (reduceMotion) return false;
    const cvs = document.createElement('canvas'); cvs.className = 'vt-warp';
    const gl = cvs.getContext('webgl') || cvs.getContext('experimental-webgl');
    if (!gl) return false;
    try {
      const sh = (type, src) => {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, WARP_VS));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, WARP_FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
      gl.useProgram(prog);

      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const aLoc = gl.getAttribLocation(prog, 'a');
      gl.enableVertexAttribArray(aLoc); gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);

      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);   // dito sumasablay kapag file:// ang page

      const uT = gl.getUniformLocation(prog, 'u_t');
      const size = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const w = Math.min(Math.round(el.clientWidth * dpr), 1600);
        cvs.width = w; cvs.height = Math.round(w * el.clientHeight / el.clientWidth);
        gl.viewport(0, 0, cvs.width, cvs.height);
      };
      size(); addEventListener('resize', size);

      const t0 = performance.now();
      const frame = () => {
        if (!cvs.isConnected) return;
        gl.uniform1f(uT, (performance.now() - t0) / 1000);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        requestAnimationFrame(frame);
      };
      el.insertBefore(cvs, img.nextSibling);
      img.style.visibility = 'hidden';                              // ipakita na ang warped na bersyon
      requestAnimationFrame(frame);
      return true;
    } catch (err) {
      return false;                                                  // manatili ang normal na image
    }
  }

  /* ---------- 2) mga particle: usok, embers, at sparkles ---------- */
  function startParticles(canvas) {
    if (reduceMotion) return;
    const c = canvas.getContext('2d');
    const mkSprite = (inner, mid) => {
      const s = document.createElement('canvas'); s.width = s.height = 128;
      const x = s.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, inner); g.addColorStop(.4, mid); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128); return s;
    };
    const smokeSprite = mkSprite('rgba(200,235,255,1)', 'rgba(120,185,255,.5)');
    const emberSprite = mkSprite('rgba(255,240,170,1)', 'rgba(255,190,80,.6)');

    const spawnSmoke = y => {
      const side = Math.random();
      const x = side < .35 ? rnd(0, .22) : side < .7 ? rnd(.78, 1) : rnd(.3, .7);
      return { k: 0, x, y, r: rnd(.14, .3), vy: rnd(.012, .03), sway: rnd(.02, .06), w: rnd(.3, .7), p: rnd(0, TAU), a: rnd(.22, .45) };
    };
    const spawnEmber = () => ({
      k: 1, x: rnd(.2, .8), y: 1.05, vy: rnd(.05, .12), sway: rnd(.01, .03), w: rnd(1, 2.5), p: rnd(0, TAU),
      r: rnd(.004, .009), a: rnd(.5, .9), tw: rnd(4, 9)
    });
    const spawnSpark = () => ({
      k: 2, x: rnd(.25, .75), y: rnd(.2, .6), p: rnd(0, TAU),
      r: rnd(.003, .006), a: 0, life: 0, max: rnd(1.5, 3)
    });

    const parts = [];
    for (let i = 0; i < 26; i++) parts.push(spawnSmoke(rnd(0, 1)));
    for (let i = 0; i < 26; i++) parts.push(spawnEmber());
    for (let i = 0; i < 10; i++) parts.push(spawnSpark());

    let w = 0, h = 0, last = performance.now(), t = 0;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const frame = now => {
      if (!canvas.isConnected) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
      c.clearRect(0, 0, w, h);
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p.k === 2) {                                             // sparkle: kumikislap sa isang lugar
          p.life += dt;
          if (p.life > p.max) { parts[i] = spawnSpark(); continue; }
          const u = p.life / p.max;
          const s = Math.max(w, h) * p.r * (.6 + .4 * Math.sin(t * 9 + p.p)) * 2;
          c.globalAlpha = Math.sin(u * Math.PI) * .9;
          c.drawImage(emberSprite, p.x * w - s / 2, p.y * h - s / 2, s, s);
          continue;
        }
        p.y -= (p.k === 0 ? p.vy : p.vy) * dt;
        const x = p.x + Math.sin(t * p.w + p.p) * p.sway;
        if (p.k === 0) {                                             // usok
          if (p.y < -.25) { parts[i] = spawnSmoke(1.15); continue; }
          const fade = Math.min(1, (1.15 - p.y) * 3, (p.y + .25) * 3);
          const size = Math.max(w, h) * p.r * (1 + (1 - p.y) * .6);
          c.globalAlpha = p.a * fade;
          c.drawImage(smokeSprite, x * w - size / 2, p.y * h - size / 2, size, size);
        } else {                                                     // ember: lumilipad pataas at kumikislap
          if (p.y < -.05) { parts[i] = spawnEmber(); continue; }
          const tw = .6 + .4 * Math.sin(t * p.tw + p.p);
          const fade = Math.min(1, (1.05 - p.y) * 4);
          const size = Math.max(w, h) * p.r * 2.4;
          c.globalAlpha = p.a * tw * fade;
          c.drawImage(emberSprite, x * w - size / 2, p.y * h - size / 2, size, size);
        }
      }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      requestAnimationFrame(frame);
    };
    resize();
    addEventListener('resize', resize);
    requestAnimationFrame(frame);
  }

  window.showVictory = function (levelId) {
    if (document.getElementById('victory')) return;
    const hasNext = levelId !== LAST;
    const buttons = [
      { a: 'next', label: hasNext ? 'CONTINUE TO THE NEXT LEVEL' : 'BACK TO THE OVERWORLD' },
      { a: 'exit', label: 'EXIT' }
    ];

    const el = document.createElement('div');
    el.id = 'victory';
    el.innerHTML = `
      <img class="vt-bg" src="assets/victory.png" alt="">
      <div class="vt-glow"></div>
      <canvas class="vt-fx"></canvas>
      <div class="vt-sweep"></div>
      <div class="vt-vig"></div>
      <div class="vt-menu">
        ${buttons.map((b, i) => `<button class="vt-btn${b.a === 'exit' ? ' vt-exit' : ''}" data-a="${b.a}" data-i="${i}">${b.label}</button>`).join('')}
      </div>`;

    window.dispatchEvent(new Event('cc:pause'));                     // patigilin ang game sa likod
    document.body.appendChild(el);

    const img = el.querySelector('.vt-bg');
    const launchWarp = () => startWarp(el, img);
    if (img.complete && img.naturalWidth) launchWarp();
    else img.addEventListener('load', launchWarp, { once: true });

    startParticles(el.querySelector('.vt-fx'));

    const btns = [...el.querySelectorAll('.vt-btn')];
    let sel = 0;
    const select = i => {
      sel = (i + btns.length) % btns.length;
      btns.forEach((b, k) => b.classList.toggle('on', k === sel));
    };
    const go = a => {
      window.CC && CC.click && CC.click();
      location.href = a === 'exit' ? 'index.html' : 'overworld.html';
    };

    select(0);
    btns.forEach((b, i) => {
      b.addEventListener('pointerenter', () => select(i));          // hover = napipili na
      b.addEventListener('focus', () => select(i));
      b.addEventListener('click', () => go(b.dataset.a));
    });

    /* keyboard: Arrow Up/Down (o Left/Right) para pumili, Enter o Space para piliin */
    const onKey = e => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') select(sel - 1);
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') select(sel + 1);
      else if (e.key === 'Enter' || e.key === ' ') go(btns[sel].dataset.a);
      else return;
      e.preventDefault(); e.stopPropagation();                      // hindi na aabot sa game
    };
    document.addEventListener('keydown', onKey, true);
  };
})();