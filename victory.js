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
    #victory .vt-glow{position:absolute;left:50%;top:40%;width:80vw;height:46vh;transform:translate(-50%,-50%);
                      background:radial-gradient(closest-side,rgba(150,210,255,.32),rgba(150,210,255,0));
                      animation:vtPulse 4.5s ease-in-out infinite;pointer-events:none}
    @keyframes vtPulse{0%,100%{opacity:.5}50%{opacity:1}}
    #victory .vt-smoke{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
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

  /* usok: maliliit na blue na ulap na dahan-dahang umaakyat at umiindayog */
  function startSmoke(canvas) {
    if (reduceMotion) return;
    const c = canvas.getContext('2d');
    const sprite = document.createElement('canvas'); sprite.width = sprite.height = 128;
    const sx = sprite.getContext('2d'), g = sx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(200,235,255,1)'); g.addColorStop(.4, 'rgba(120,185,255,.5)'); g.addColorStop(1, 'rgba(60,120,255,0)');
    sx.fillStyle = g; sx.fillRect(0, 0, 128, 128);

    const spawn = y => {
      const side = Math.random();
      const x = side < .35 ? rnd(0, .22) : side < .7 ? rnd(.78, 1) : rnd(.3, .7);   // karamihan sa gilid, may ilan sa gitna
      return { x, y, r: rnd(.12, .28), vy: rnd(.012, .03), sway: rnd(.02, .05), w: rnd(.3, .7), p: rnd(0, TAU), a: rnd(.25, .5) };
    };
    const parts = [];
    for (let i = 0; i < 28; i++) parts.push(spawn(rnd(0, 1)));

    let w = 0, h = 0, dpr = 1, last = performance.now(), t = 0;
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const frame = now => {
      if (!canvas.isConnected) return;                               // tumigil kapag nawala na ang screen
      const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
      c.clearRect(0, 0, w, h);
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        p.y -= p.vy * dt;
        if (p.y < -.25) { parts[i] = spawn(1.15); continue; }
        const x = p.x + Math.sin(t * p.w + p.p) * p.sway;
        const fade = Math.min(1, (1.15 - p.y) * 3, (p.y + .25) * 3);
        const size = Math.max(w, h) * p.r * (1 + (1 - p.y) * .6);
        c.globalAlpha = p.a * fade;
        c.drawImage(sprite, x * w - size / 2, p.y * h - size / 2, size, size);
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
      <canvas class="vt-smoke"></canvas>
      <div class="vt-vig"></div>
      <div class="vt-menu">
        ${buttons.map((b, i) => `<button class="vt-btn${b.a === 'exit' ? ' vt-exit' : ''}" data-a="${b.a}" data-i="${i}">${b.label}</button>`).join('')}
      </div>`;

    window.dispatchEvent(new Event('cc:pause'));                     // patigilin ang game sa likod
    document.body.appendChild(el);
    startSmoke(el.querySelector('.vt-smoke'));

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