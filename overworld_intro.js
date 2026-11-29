/* =========================================================
   Calculus Adventure - OVERWORLD INTRO (overworld_intro.js)  - improved storyline
   Plays once at the start of a new run (after START on the home screen).
   It is no longer just pictures of the maps. The story is told ON the overworld map:
     1) The kingdom is calm. A storm hits, lightning flashes, the 6 scrolls shatter and fly to the 4 portals.
     2) Monsters start to pace around every portal. The king appears on the bridge.
     3) The camera spotlights each portal in turn (what is wrong there), then shows that realm's WHOLE map
        with a monster walking in and the king defeating it (why the level must be cleared).
     4) The 4 portals are connected in the order they unlock (with padlocks), then BEGIN!
   SPACE / ENTER / E / CLICK = go faster. SKIP = jump to the end.
   Load this file AFTER overworld.js in overworld.html.
   home.js clears 'cc_ow_seen' on START, so a new run shows it again.
   ========================================================= */
(() => {
  'use strict';

  /* ---------- content (edit the text here) ----------
     portal x/y = the portals on assets/overworld.jpg (1920x738), same numbers as PORTALS in overworld.js */
  const REALMS = [
    { name: 'THE LAVA REALM', img: 'assets/lava_map.png',    x: 404,  y: 235, col: '255,140,60',  ground: 473.5, monster: 'zombie2',
      where: 'In the northwest burns the Lava Realm. Molten numbers broke its bridges, and zombies now guard its scrolls.',
      why:   'Clear it and the bridges are rebuilt, the first scrolls come home, and the road to the Frost Peaks opens.' },
    { name: 'FROST PEAKS',    img: 'assets/frost_map.png',   x: 967,  y: 162, col: '120,200,255', ground: 480,   monster: 'zombie',
      where: 'In the far north rise the Frost Peaks. A blizzard of frozen numbers has locked every gate, and zombies and officers guard the road.',
      why:   'Zombies and officers feed on that cold. Defeat them and solve the trials, and the ice melts and the Sunken Ruins can be reached.' },
    { name: 'SUNKEN RUINS',   img: 'assets/sunken_map.png',  x: 1531, y: 224, col: '60,230,200',  ground: 392,   monster: 'sunkmon',
      where: 'In the northeast lie the Sunken Ruins, a great library that the sea swallowed.',
      why:   'Its sea guardians turned on every visitor. Calm them and the water drains, and the Crystal Cavern shows its gate.' },
    { name: 'CRYSTAL CAVERN', img: 'assets/crystal_map.png', x: 355,  y: 637, col: '190,110,255', ground: 440,   monster: 'demon',
      where: 'In the southwest glows the Crystal Cavern, the last realm. Its crystals hide the final scrolls.',
      why:   'The crystals are cracking. Clear it before they shatter, or the last scrolls and the whole kingdom are lost.' }
  ];
  const STORY_1 = 'This is the Kingdom of Calculus. For a thousand years it was held together by six sacred scrolls of knowledge.';
  const STORY_2 = 'Then a storm of molten numbers struck. The scrolls shattered and flew to the four corners of the land.';
  const STORY_3 = 'Without the scrolls the bridges fall, the gates stay sealed, and monsters now pace around every portal.';
  const STORY_4 = 'Only the king can bring them home. He must enter each realm, defeat the monsters, and solve the Calculus trials.';
  const WHY = [
    'The realms open one by one. A level you do not clear keeps the next gate sealed.',
    'That is why every level must be finished: each one returns scrolls, and only all six restore the kingdom.',
    'Your journey starts on the bridge. Good luck, king!'
  ];

  /* ---------- only at the start of a new run ---------- */
  const SEEN = 'cc_ow_seen';
  try {
    if (sessionStorage.getItem(SEEN) || sessionStorage.getItem('cc_return')) return;   // already seen, or coming back from a level
    sessionStorage.setItem(SEEN, '1');
  } catch (e) { return; }

  /* ---------- styles ---------- */
  const css = document.createElement('style');
  css.textContent = `
    #owi{position:fixed;inset:0;z-index:500;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden;
         font-family:'Press Start 2P',monospace;color:#fff;cursor:pointer;transition:opacity .9s}
    #owi.fadeout{opacity:0}
    #owi .oi-stage{position:relative;width:min(100vw,177.78vh);width:min(100dvw,177.78dvh);aspect-ratio:16/9;overflow:hidden;
                   container-type:inline-size;background:radial-gradient(ellipse at 50% 35%,#2a1650,#0b0518 75%)}
    #owi .oi-cap{position:absolute;left:4%;top:5%;padding:1cqw 2cqw;background:rgba(14,6,36,.85);border:.25cqw solid #ffd24a;
                 font-size:1.5cqw;color:#ffd24a;z-index:4}

    /* the overworld map with the live effects on top */
    #owi .oi-world{position:absolute;left:11%;top:15%;width:78%;aspect-ratio:1920/738;outline:.3cqw solid #ffd24a;background:#12082b;display:none;z-index:2}
    #owi[data-mode=world] .oi-world{display:block}
    #owi .oi-world img,#owi .oi-world canvas{position:absolute;inset:0;width:100%;height:100%}
    #owi .oi-world img{object-fit:fill}
    #owi .oi-world canvas{pointer-events:none}

    /* the WHOLE map of one realm */
    #owi .oi-card{position:absolute;left:5%;top:16%;width:90%;aspect-ratio:1952/544;outline:.3cqw solid #ffd24a;background:#12082b;display:none;z-index:2}
    #owi[data-mode=card] .oi-card.cur{display:block;animation:oiIn .6s}
    #owi .oi-card img,#owi .oi-card canvas{position:absolute;inset:0;width:100%;height:100%}
    #owi .oi-card img{object-fit:fill}
    #owi .oi-card canvas{image-rendering:pixelated;pointer-events:none}
    #owi .oi-card .nm{position:absolute;left:1cqw;top:.8cqw;padding:.6cqw 1.2cqw;background:rgba(14,6,36,.85);color:#ffd24a;font-size:1.3cqw}
    #owi .oi-card .no{position:absolute;right:1cqw;top:.8cqw;width:2.8cqw;height:2.8cqw;line-height:2.8cqw;text-align:center;border-radius:50%;
                      background:#ff9a3c;color:#1a0e06;font-size:1.4cqw}
    @keyframes oiIn{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:none}}

    #owi .oi-box{position:absolute;left:4%;right:4%;bottom:4%;min-height:24%;padding:2cqw 2.5cqw;box-sizing:border-box;background:rgba(14,6,36,.92);
                 border:.3cqw solid #ffd24a;font-size:1.5cqw;line-height:2;z-index:4}
    #owi .oi-name{color:#ffd24a;font-size:1.4cqw;margin-bottom:1.2cqw}
    #owi .oi-hint{position:absolute;right:2.5cqw;bottom:1.5cqw;font-size:1cqw;color:#ffd24a;animation:oiBlink 1s steps(2) infinite}
    @keyframes oiBlink{50%{opacity:0}}
    #owi .oi-banner{position:absolute;left:0;right:0;top:40%;text-align:center;font-size:5cqw;color:#ffd24a;text-shadow:0 .4cqw 0 #1a0e06,0 0 2cqw #ffb400;
                    opacity:0;transform:scale(1.6);transition:opacity .35s,transform .35s;z-index:5}
    #owi .oi-banner.on{opacity:1;transform:scale(1)}
    #owi .oi-skip{position:absolute;right:2%;top:3%;z-index:6;font:inherit;font-size:1.1cqw;padding:.8cqw 1.4cqw;background:rgba(20,10,50,.6);
                  color:#d8c8ff;border:.2cqw solid #fff;cursor:pointer}`;
  document.head.appendChild(css);

  /* ---------- overlay ---------- */
  const el = document.createElement('div');
  el.id = 'owi';
  el.dataset.mode = 'world';
  el.innerHTML = `
    <div class="oi-stage">
      <div class="oi-cap">THE KINGDOM OF CALCULUS</div>
      <div class="oi-world"><img src="assets/overworld.jpg" alt=""><canvas class="oi-wfx"></canvas></div>
      ${REALMS.map((r, i) => `<div class="oi-card" data-i="${i}"><img src="${r.img}" alt=""><canvas class="oi-sfx"></canvas><span class="nm">${r.name}</span><span class="no">${i + 1}</span></div>`).join('')}
      <div class="oi-banner"></div>
      <div class="oi-box"><div class="oi-name"></div><div class="oi-text"></div><div class="oi-hint">SPACE &gt;</div></div>
      <button class="oi-skip" type="button">SKIP &gt;&gt;</button>
    </div>`;
  document.body.appendChild(el);
  const $ = s => el.querySelector(s);

  window.dispatchEvent(new Event('cc:pause'));            // the overworld waits while the intro plays

  /* ---------- sprites (same sheets as game.js) ---------- */
  const A = 'assets/sprites/';
  const ENEMY = {
    zombie:  { img: 'zombie_walk',  frames: 7, flip: false, h: 190 },
    zombie2: { img: 'zombie2_walk', frames: 8, flip: true,  h: 200 },
    officer: { img: 'officer_walk', frames: 7, flip: true,  h: 225 },
    demon:   { img: 'demon_walk',   frames: 6, flip: true,  h: 235 },
    sunkmon: { img: 'sunk_walk',    frames: 5, flip: true,  h: 235 }
  };
  const IM = {};
  ['king-ow', 'king-atk', 'zombie_walk', 'zombie2_walk', 'officer_walk', 'demon_walk', 'sunk_walk'].forEach(n => {
    const i = new Image(); i.onload = () => { IM[n] = i; }; i.src = A + n + '.png';
  });
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * clamp(k, 0, 1);

  /* ---------- the whole-map fight scene inside a realm card (same as the level intro) ---------- */
  const MAP_W = 1952, MAP_H = 544, SC = MAP_H / 1080, KS = .62;
  const startScene = (canvas, ground, type) => {
    const ctx = canvas.getContext('2d');
    canvas.width = MAP_W; canvas.height = MAP_H;
    const E = ENEMY[type], t0 = performance.now(), CYCLE = 11.5;
    const KX0 = 300, EX0 = 2060, EX1 = 1250, KX1 = EX1 - 170;
    let raf = 0, alive = true;
    const drawKing = (img, cell, cw, ch, feet, x, flip) => {
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.translate(x, ground + 4); ctx.scale(flip ? -KS : KS, KS);
      ctx.drawImage(img, cell * cw, 0, cw, ch, -cw / 2, -feet, cw, ch);
      ctx.restore();
    };
    const frame = now => {
      if (!alive) return;
      const t = ((now - t0) / 1000) % CYCLE;
      ctx.clearRect(0, 0, MAP_W, MAP_H);
      let ex = EX1, ea = 1, shake = 0, squash = 1;
      if (t < 5.2) ex = lerp(EX0, EX1, t / 5.2);
      if (t >= 7.3 && t < 7.8) shake = Math.sin(t * 70) * 6;
      if (t >= 7.8) { const k = Math.min(1, (t - 7.8)); ea = 1 - k; squash = 1 - k * .5; }
      let kx = KX0, kflip = false, pose = 'idle';
      if (t >= 5.2 && t < 6.8) { kx = lerp(KX0, KX1, (t - 5.2) / 1.6); pose = 'run'; }
      else if (t >= 6.8 && t < 8.8) { kx = KX1; if (t < 7.8) pose = 'atk'; }
      else if (t >= 8.8 && t < 11) { kx = lerp(KX1, KX0, (t - 8.8) / 2.2); pose = 'run'; kflip = true; }
      const en = IM[E.img], kow = IM['king-ow'], katk = IM['king-atk'];
      if (en && ea > 0) {
        const fw = en.width / E.frames, dh = E.h * SC, dw = fw * dh / en.height, f = Math.floor(now / 125) % E.frames;
        ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = ea;
        ctx.fillStyle = 'rgba(5,2,13,.35)'; ctx.beginPath(); ctx.ellipse(ex, ground + 3, dw * .3, 6, 0, 0, 6.283); ctx.fill();
        ctx.translate(ex + shake, ground + 6); ctx.scale(E.flip ? -1 : 1, squash);
        ctx.drawImage(en, f * fw, 0, fw, en.height, -dw / 2, -dh, dw, dh);
        ctx.restore();
      }
      if (kow && katk) {
        if (pose === 'atk') {
          drawKing(katk, Math.min(3, Math.floor((t - 6.8) * 4)), 260, 200, 190, kx, false);
          if (t > 7.1 && t < 7.55) {
            ctx.save(); ctx.globalAlpha = 1 - (t - 7.1) / .45; ctx.strokeStyle = '#fff'; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.ellipse(kx + 95, ground - 55, 70, 50, 0, -1.2, 1.2); ctx.stroke(); ctx.restore();
          }
        } else if (pose === 'run') drawKing(kow, 2 + Math.floor(now / 100) % 6, 205, 177, 173, kx, kflip);
        else drawKing(kow, 2, 205, 177, 173, kx, false);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { alive = false; cancelAnimationFrame(raf); };
  };
  const stops = [];
  el.querySelectorAll('.oi-card').forEach((c, i) => stops.push(startScene(c.querySelector('.oi-sfx'), REALMS[i].ground, REALMS[i].monster)));

  /* ---------- the overworld effects (canvas = 1920x738, same pixels as overworld.jpg) ---------- */
  const WC = $('.oi-wfx'), wx = WC.getContext('2d');
  WC.width = 1920; WC.height = 738;
  const FX = {
    storm: false, flash: 0, bolt: null, boltT: 0, nextBolt: 1.2,
    scrolls: [], sparks: [], glow: [0, 0, 0, 0],
    monsters: false, king: 0,                       // king: 0 hidden -> 1 fully there
    spot: -1, spotK: 0,
    path: 0, pathOn: false
  };
  const KING_AT = { x: 1240, y: 547 };              // the bridge where the real game starts

  const scatter = () => {                           // 6 scrolls burst out of the sky and fly to the portals
    FX.storm = true; FX.flash = 1;
    for (let i = 0; i < 6; i++) {
      const p = REALMS[i % 4];
      FX.scrolls.push({ sx: 960 + rnd(-90, 90), sy: -30, tx: p.x + rnd(-30, 30), ty: p.y + rnd(10, 50), t: -i * .22, dur: 1.5, spin: rnd(-9, 9), i: i % 4 });
    }
  };
  const makeBolt = () => {
    const pts = []; let x = rnd(200, 1720), y = 0;
    const maxY = rnd(260, 480);
    while (y < maxY) { pts.push([x, y]); x += rnd(-40, 40); y += rnd(30, 60); }
    FX.bolt = pts; FX.boltT = .18; FX.flash = Math.max(FX.flash, .75);
  };
  const burstSparks = (x, y, col) => { for (let i = 0; i < 16; i++) FX.sparks.push({ x, y, vx: rnd(-170, 170), vy: rnd(-230, -20), life: 0, max: rnd(.5, 1), col }); };

  const drawScroll = (x, y, ang) => {
    wx.save(); wx.translate(x, y); wx.rotate(ang);
    wx.fillStyle = '#f0d9a0'; wx.fillRect(-17, -10, 34, 20);                 // paper
    wx.fillStyle = '#b9833d'; wx.fillRect(-21, -12, 6, 24); wx.fillRect(15, -12, 6, 24);   // the two rolls
    wx.fillStyle = '#7a4b2a'; wx.fillRect(-10, -4, 20, 3); wx.fillRect(-10, 2, 14, 3);      // writing
    wx.restore();
  };
  const drawLock = (x, y) => {
    wx.save(); wx.translate(x, y);
    wx.fillStyle = 'rgba(14,6,36,.85)'; wx.beginPath(); wx.arc(0, 4, 24, 0, 6.283); wx.fill();
    wx.strokeStyle = '#ffd24a'; wx.lineWidth = 4;
    wx.beginPath(); wx.arc(0, -2, 8, Math.PI, 0); wx.stroke();
    wx.fillStyle = '#ffd24a'; wx.fillRect(-11, 2, 22, 16);
    wx.restore();
  };

  const FOG = Array.from({ length: 12 }, () => ({ x: rnd(0, 1920), y: rnd(60, 700), r: rnd(200, 380), v: rnd(8, 22), a: rnd(.12, .22), ph: rnd(0, 6.283) }));
  let last = performance.now(), raf = 0, alive = true;
  const worldFrame = now => {
    if (!alive) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    const T = now / 1000;
    wx.clearRect(0, 0, 1920, 738);

    if (el.dataset.mode === 'world') {
      /* darker night look + slow drifting fog over the overworld */
      wx.fillStyle = 'rgba(8,4,30,.42)'; wx.fillRect(0, 0, 1920, 738);
      FOG.forEach(c => {
        c.x += c.v * dt; if (c.x > 1920 + c.r) c.x = -c.r;
        wx.save(); wx.translate(c.x, c.y + Math.sin(T * .3 + c.ph) * 10); wx.scale(1, .5);
        const g = wx.createRadialGradient(0, 0, 0, 0, 0, c.r); g.addColorStop(0, `rgba(190,185,225,${c.a})`); g.addColorStop(1, 'rgba(190,185,225,0)');
        wx.fillStyle = g; wx.fillRect(-c.r, -c.r, c.r * 2, c.r * 2); wx.restore();
      });
      /* storm: dark sky + lightning */
      if (FX.storm) {
        wx.fillStyle = 'rgba(8,4,36,.28)'; wx.fillRect(0, 0, 1920, 738);
        FX.nextBolt -= dt; if (FX.nextBolt <= 0 && FX.spot < 0) { makeBolt(); FX.nextBolt = rnd(1.6, 3.4); }
      }
      if (FX.boltT > 0 && FX.bolt) {
        FX.boltT -= dt;
        wx.save(); wx.strokeStyle = '#fff'; wx.shadowColor = '#9ad8ff'; wx.shadowBlur = 24; wx.lineWidth = 5;
        wx.beginPath(); FX.bolt.forEach(([x, y], i) => i ? wx.lineTo(x, y) : wx.moveTo(x, y)); wx.stroke(); wx.restore();
      }

      /* scrolls flying to the portals */
      for (let i = FX.scrolls.length - 1; i >= 0; i--) {
        const s = FX.scrolls[i]; s.t += dt;
        if (s.t < 0) continue;
        const k = clamp(s.t / s.dur, 0, 1), e = 1 - (1 - k) * (1 - k);
        const x = lerp(s.sx, s.tx, e), y = lerp(s.sy, s.ty, e) - Math.sin(Math.PI * k) * 150;
        drawScroll(x, y, s.spin * s.t);
        if (Math.random() < .5) FX.sparks.push({ x, y, vx: rnd(-30, 30), vy: rnd(-20, 30), life: 0, max: .5, col: '255,226,140' });
        if (k >= 1) { burstSparks(s.tx, s.ty, REALMS[s.i].col); FX.glow[s.i] = 1; FX.scrolls.splice(i, 1); FX.flash = Math.max(FX.flash, .35); }
      }

      /* glow rings around every portal that received a scroll */
      REALMS.forEach((p, i) => {
        if (!FX.glow[i]) return;
        const pulse = .5 + .5 * Math.sin(T * 3 + i);
        const g = wx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 90 + pulse * 20);
        g.addColorStop(0, `rgba(${p.col},.55)`); g.addColorStop(1, `rgba(${p.col},0)`);
        wx.fillStyle = g; wx.fillRect(p.x - 120, p.y - 120, 240, 240);
      });

      /* monsters pacing around the portals */
      if (FX.monsters) REALMS.forEach((p, i) => {
        const E = ENEMY[p.monster], img = IM[E.img]; if (!img) return;
        const x = p.x + Math.sin(T * .9 + i * 2) * 70, right = Math.cos(T * .9 + i * 2) > 0;
        const fw = img.width / E.frames, dh = 58, dw = fw * dh / img.height, f = Math.floor(T * 8) % E.frames, y = p.y + 70;
        wx.save(); wx.imageSmoothingEnabled = false;
        wx.fillStyle = 'rgba(5,2,13,.4)'; wx.beginPath(); wx.ellipse(x, y + 2, dw * .3, 5, 0, 0, 6.283); wx.fill();
        wx.translate(x, y); wx.scale((E.flip ? (right ? 1 : -1) : (right ? -1 : 1)), 1);
        wx.drawImage(img, f * fw, 0, fw, img.height, -dw / 2, -dh, dw, dh);
        wx.restore();
      });

      /* the king on the bridge */
      if (FX.king > 0 && IM['king-ow']) {
        const k = FX.king, S = (56 / 169) * (.5 + .5 * k);
        wx.save(); wx.imageSmoothingEnabled = false; wx.globalAlpha = k;
        const g = wx.createRadialGradient(KING_AT.x, KING_AT.y - 28, 2, KING_AT.x, KING_AT.y - 28, 60);
        g.addColorStop(0, 'rgba(127,227,255,.6)'); g.addColorStop(1, 'rgba(127,227,255,0)');
        wx.fillStyle = g; wx.fillRect(KING_AT.x - 70, KING_AT.y - 100, 140, 140);
        wx.translate(KING_AT.x, KING_AT.y + Math.sin(T * 3) * 1.2); wx.scale(S, S);
        wx.drawImage(IM['king-ow'], 0, 0, 205, 177, -102, -173, 205, 177);
        wx.restore();
      }

      /* spotlight on one portal */
      if (FX.spot >= 0) {
        FX.spotK = Math.min(1, FX.spotK + dt * 2.2);
        const p = REALMS[FX.spot], k = FX.spotK, r = lerp(520, 150, k);
        const g = wx.createRadialGradient(p.x, p.y, r * .55, p.x, p.y, r * 1.6);
        g.addColorStop(0, 'rgba(5,2,20,0)'); g.addColorStop(1, `rgba(5,2,20,${.78 * k})`);
        wx.fillStyle = g; wx.fillRect(0, 0, 1920, 738);
        for (let j = 0; j < 2; j++) {
          const ph = ((T * .8 + j * .5) % 1);
          wx.strokeStyle = `rgba(${p.col},${(1 - ph) * .9})`; wx.lineWidth = 5;
          wx.beginPath(); wx.arc(p.x, p.y, 40 + ph * 90, 0, 6.283); wx.stroke();
        }
        wx.font = "26px 'Press Start 2P', monospace"; wx.textAlign = 'center';
        const ty = p.y > 400 ? p.y - 130 : p.y + 150;
        const w = wx.measureText(p.name).width + 40;
        wx.fillStyle = 'rgba(14,6,36,.9)'; wx.fillRect(p.x - w / 2, ty - 34, w, 52);
        wx.strokeStyle = `rgb(${p.col})`; wx.lineWidth = 3; wx.strokeRect(p.x - w / 2, ty - 34, w, 52);
        wx.fillStyle = '#ffd24a'; wx.fillText(p.name, p.x, ty + 2);
      }

      /* the unlock chain: 1 -> 2 -> 3 -> 4 with padlocks */
      if (FX.pathOn) {
        FX.path = Math.min(3, FX.path + dt * .8);
        wx.save(); wx.setLineDash([16, 12]); wx.lineWidth = 6; wx.lineCap = 'round'; wx.strokeStyle = 'rgba(255,210,74,.95)';
        wx.lineDashOffset = -T * 30;
        for (let i = 0; i < 3; i++) {
          const k = clamp(FX.path - i, 0, 1); if (k <= 0) continue;
          const a = REALMS[i], b = REALMS[i + 1];
          wx.beginPath(); wx.moveTo(a.x, a.y); wx.lineTo(lerp(a.x, b.x, k), lerp(a.y, b.y, k)); wx.stroke();
        }
        wx.restore();
        wx.font = "30px 'Press Start 2P', monospace"; wx.textAlign = 'center';
        REALMS.forEach((p, i) => {
          wx.fillStyle = '#ff9a3c'; wx.beginPath(); wx.arc(p.x, p.y - 70, 28, 0, 6.283); wx.fill();
          wx.strokeStyle = '#1a0e06'; wx.lineWidth = 4; wx.stroke();
          wx.fillStyle = '#1a0e06'; wx.fillText(String(i + 1), p.x, p.y - 59);
          if (i > 0 && FX.path >= i) drawLock(p.x + 46, p.y - 90);
        });
      }

      /* sparks */
      for (let i = FX.sparks.length - 1; i >= 0; i--) {
        const s = FX.sparks[i]; s.life += dt; s.vy += 300 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.life > s.max) { FX.sparks.splice(i, 1); continue; }
        wx.fillStyle = `rgba(${s.col},${1 - s.life / s.max})`; wx.fillRect(s.x - 3, s.y - 3, 6, 6);
      }

      /* lightning flash over everything */
      if (FX.flash > 0) { wx.fillStyle = `rgba(255,255,255,${FX.flash * .6})`; wx.fillRect(0, 0, 1920, 738); FX.flash = Math.max(0, FX.flash - dt * 2.2); }
    }
    raf = requestAnimationFrame(worldFrame);
  };
  raf = requestAnimationFrame(worldFrame);

  /* ---------- waiting / typing helpers (same as intro.js) ---------- */
  let pending = null, typing = null, skipping = false;
  const waitFor = ms => new Promise(res => {
    if (skipping) return res();
    let t = 0;
    const done = () => { clearTimeout(t); pending = null; res(); };
    pending = done;
    if (ms) t = setTimeout(done, ms);
  });
  const typeLine = text => new Promise(res => {
    const box = $('.oi-text');
    box.textContent = '';
    if (skipping) { box.textContent = text; return res(); }
    let i = 0, fin = false, iv = 0;
    const finish = () => { if (fin) return; fin = true; clearInterval(iv); box.textContent = text; typing = null; res(); };
    typing = finish;
    iv = setInterval(() => { box.textContent = text.slice(0, ++i); if (i >= text.length) finish(); }, 28);
  });
  const press = () => { if (typing) return typing(); if (pending) { const f = pending; pending = null; f(); } };
  const skip = () => { skipping = true; if (typing) typing(); if (pending) { const f = pending; pending = null; f(); } };

  /* block the game keys while the intro runs */
  const onKey = e => {
    e.stopImmediatePropagation(); e.preventDefault();
    if (e.type === 'keydown' && !e.repeat && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE')) press();
  };
  addEventListener('keydown', onKey, true);
  addEventListener('keyup', onKey, true);
  el.addEventListener('pointerdown', e => { if (!e.target.closest('.oi-skip')) press(); });
  $('.oi-skip').addEventListener('pointerdown', e => { e.stopPropagation(); skip(); });

  const cleanup = () => {
    alive = false; cancelAnimationFrame(raf); stops.forEach(f => f());
    removeEventListener('keydown', onKey, true);
    removeEventListener('keyup', onKey, true);
    el.remove();
    window.dispatchEvent(new Event('cc:resume'));
  };

  /* ---------- the sequence ---------- */
  const say = async (who, text) => { $('.oi-name').textContent = who; await typeLine(text); await waitFor(0); };

  const run = async () => {
    /* 1) calm kingdom -> storm -> the scrolls shatter and fly to the 4 portals */
    await waitFor(700);
    await say('THE KING', STORY_1);
    scatter();
    await waitFor(400);
    await say('THE KING', STORY_2);

    /* 2) monsters appear at the portals, the king arrives on the bridge */
    FX.monsters = true;
    await say('THE KING', STORY_3);
    const t0 = performance.now();
    (function fadeKing(now) { FX.king = clamp((now - t0) / 1200, 0, 1); if (FX.king < 1 && alive) requestAnimationFrame(fadeKing); })(t0);
    await say('THE KING', STORY_4);

    /* 3) each realm: spotlight on its portal (what is wrong), then its whole map (why it must be cleared) */
    for (let i = 0; i < REALMS.length; i++) {
      const R = REALMS[i];
      FX.spot = i; FX.spotK = 0;
      el.dataset.mode = 'world';
      $('.oi-cap').textContent = 'REALM ' + (i + 1) + ' OF 4';
      await say(R.name, R.where);

      el.querySelectorAll('.oi-card').forEach((c, j) => c.classList.toggle('cur', j === i));
      el.dataset.mode = 'card';
      await say(R.name, R.why);
    }

    /* 4) the unlock chain + why every level must be finished */
    FX.spot = -1; FX.spotK = 0; FX.storm = false; FX.pathOn = true;
    el.dataset.mode = 'world';
    $('.oi-cap').textContent = 'THE 4 REALMS';
    for (const line of WHY) await say('THE KING', line);

    /* 5) go */
    el.dataset.mode = 'none';
    $('.oi-box').style.display = 'none';
    $('.oi-banner').textContent = 'BEGIN!';
    $('.oi-banner').classList.add('on');
    await waitFor(1100);
    el.classList.add('fadeout');
    await new Promise(res => setTimeout(res, 900));
    cleanup();
  };
  run();
})();