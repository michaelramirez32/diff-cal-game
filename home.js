/* =========================================================
   Calculus Adventure - HOME PAGE script (home.js)
   Used ONLY by index.html. Needs settings.js loaded first (CC, CC.settingsPanel).
   - Start    -> loading bar -> overworld.html
   - Settings -> settings panel (#setov)
   - Quit     -> "thanks for playing" screen, click to return
   - bats fly across the title, drips fall under it, floating dust in the air
   The title glitch, clouds, zombies, hands, moon and sword are pure CSS (home.css).
   ========================================================= */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const click = () => { if (window.CC && CC.click) CC.click(); };

  /* ---------- bats (classes .bat, container #bats; styles in home.css) ---------- */
  const BAT_SVG = '<svg viewBox="0 0 64 32"><path d="M32 12C26 4 16 2 4 8c6 2 8 6 10 10 4-4 8-6 12-4 2 8 4 12 6 14 2-2 4-6 6-14 4-2 8 0 12 4 2-4 4-8 10-10-12-6-22-4-28 4z"/></svg>';
  const batBox = $('bats');
  if (batBox) {
    for (let i = 0; i < 5; i++) {
      const b = document.createElement('div');
      b.className = 'bat';
      b.style.position = 'absolute';
      b.style.top = rnd(4, 38) + '%';
      b.innerHTML = BAT_SVG;
      batBox.appendChild(b);
      const dur = rnd(16, 26) * 1000;
      const flip = Math.random() < .5;
      b.animate(
        flip ? [{ left: '105%' }, { left: '-8%' }] : [{ left: '-8%' }, { left: '105%' }],
        { duration: dur, iterations: Infinity, delay: -rnd(0, dur) }
      );
    }
  }

  /* ---------- drips under the title (container .drips, class .drip) ---------- */
  const drips = document.querySelector('.drips');
  if (drips) {
    for (let i = 0; i < 14; i++) {
      const d = document.createElement('div');
      d.className = 'drip';
      d.style.left = rnd(20, 80) + '%';
      d.style.width = rnd(.25, .5) + '%';
      d.style.height = rnd(10, 40) + '%';
      d.style.setProperty('--t', rnd(4, 8) + 's');
      d.style.setProperty('--d', -rnd(0, 8) + 's');
      drips.appendChild(d);
    }
  }

  /* ---------- floating dust (canvas.particles) ---------- */
  const pc = document.querySelector('canvas.particles');
  if (pc) {
    const ctx = pc.getContext('2d');
    let W = 1920, H = 1080;
    const size = () => { W = pc.width = pc.clientWidth || 1920; H = pc.height = pc.clientHeight || 1080; };
    size();
    addEventListener('resize', size);
    const P = Array.from({ length: 40 }, () => ({
      x: Math.random(), y: Math.random(), r: rnd(.6, 2), s: rnd(.01, .04), a: rnd(0, 6.28)
    }));
    const tick = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(180,230,255,.7)';
      for (const p of P) {
        p.y -= p.s * .02;
        p.x += Math.sin(p.a += .01) * .0008;
        if (p.y < 0) { p.y = 1; p.x = Math.random(); }
        ctx.beginPath();
        ctx.arc(p.x * W, p.y * H, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(tick);
    };
    tick();
  }

  /* ---------- menu buttons ---------- */
  const loading = $('loading'), fill = $('fill');
  $('start').onclick = () => {
    click();
    loading.classList.add('on');
    const t0 = performance.now(), DUR = 1800;
    const step = now => {
      const k = Math.min(1, (now - t0) / DUR);
      fill.style.width = (k * 100) + '%';
      if (k < 1) requestAnimationFrame(step);
      else location.href = 'overworld.html';
    };
    requestAnimationFrame(step);
  };

  const setov = $('setov');
  $('settings').onclick = () => {
    click();
    setov.classList.add('on');
    CC.settingsPanel(setov, () => setov.classList.remove('on'));
  };

  const quit = $('quit');
  $('quitbtn').onclick = () => {
    click();
    quit.classList.add('on');
  };
  quit.onclick = () => {
    click();
    quit.classList.remove('on');
  };
})();
