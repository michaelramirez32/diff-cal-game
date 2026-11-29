/* =========================================================
   Calculus Adventure - LEVEL INTRO (intro.js)
   Plays on a level page only when the king came through a portal in the overworld.
   overworld.js stores the realm id in sessionStorage ('cc_intro') right before it loads the level page.
   Realm ids: lava, snow, teal, purple.
   Order: whole map + title -> STORY (the WHOLE map stays on screen, a monster walks in and the king defeats it)
          -> the 6 scrolls -> the king steps out of the portal.
   SPACE / ENTER / E / CLICK = go faster. SKIP = jump to the end.
   Load this file BEFORE game.js. (No changes needed in the level html files: the new styles are injected from here.)
   ========================================================= */
(() => {
  'use strict';
 
  const SCROLLS = ['LIMITS', 'DERIVATIVES', 'CHAIN RULE', 'APPLICATIONS OF DERIVATIVES', 'INTEGRALS', 'FUNDAMENTAL THEOREM OF CALCULUS'];
 
  /* ---------- content per realm (edit the text here) ----------
     ground  = y of the floor on the map picture (same number as "ground" in the level file)
     monster = zombie | officer | demon | sunkmon  (the one that walks in during the story)            */
  const REALMS = {
    lava: {
      maps: [{ img: 'assets/lava_map.png', title: 'THE LAVA REALM' }],
      ground: 473.5, monster: 'zombie2', monsterName: 'ZOMBIES',
      story: [
        'Long ago, the Lava Realm was the greatest city of learning in the kingdom.',
        'Then a storm of molten numbers swept across the land and shattered its six sacred scrolls.',
        'Each scroll holds one piece of Calculus. Without them, the gates stay sealed and the bridges keep falling into the lava.',
        'Zombies now wander the broken streets. They guard the scrolls and attack anyone who comes near.',
        'Every platform you cross has a Calculus trial. Solve it, and the path beneath you is restored.',
        'That is why the king must enter. Defeat the monsters, solve every trial, and recover all six scrolls.'
      ],
      scrolls: SCROLLS
    },
    snow: {
      maps: [{ img: 'assets/frost_map.png', title: 'FROST PEAKS' }],
      ground: 480, monster: 'zombie2', monsterName: 'ZOMBIES',
      story: [
        'The king freed the Lava Realm, but the trail of broken scrolls led him north, to the Frost Peaks.',
        'A blizzard of frozen numbers has locked every gate. Even the bravest scholars were buried in the ice.',
        'Zombies and officers now patrol the frozen road. They feed on the cold and keep the peaks frozen.',
        'Each Calculus trial you solve melts a little of that ice. Each zombie and officer you defeat makes the road safe again.',
        'That is why the king must enter. Defeat every enemy, solve every trial, and open the ice gate.'
      ],
      scrolls: SCROLLS
    },
    teal: {
      maps: [{ img: 'assets/sunken_map.png', title: 'SUNKEN RUINS' }],
      ground: 392, monster: 'sunkmon', monsterName: 'SEA GUARDIANS',
      story: [
        'Beyond the mountains lie the Sunken Ruins, a great library that the sea swallowed long ago.',
        'When the scrolls were broken the tide rose, and only a stone walkway is left above the water.',
        'Sea guardians patrol it now. They once protected the library, but the storm turned them against every visitor.',
        'Solve the trials to raise the sunken stairs, and defeat the guardians to calm the water.',
        'That is why the king must enter. Cross the walkway and reach the blue portal.'
      ],
      scrolls: SCROLLS
    },
    purple: {
      maps: [{ img: 'assets/crystal_map.png', title: 'CRYSTAL CAVERN' }],
      ground: 440, monster: 'demon', monsterName: 'DEMONS',
      story: [
        'The Crystal Cavern is the last realm. The final scrolls are hidden deep inside its purple crystals.',
        'The crystals still glow, but they hum with unstable energy. Every unsolved trial makes them crack a little more.',
        'Demons are drawn to that glow, and they are gathering in the dark.',
        'If the crystals shatter, the last scrolls are lost and the kingdom stays broken forever.',
        'That is why the king must enter. Defeat the monsters, solve the trials, and open the blue gate.'
      ],
      scrolls: SCROLLS
    }
  };
 
  /* ---------- only run when we came from a portal ---------- */
  const KEY = 'cc_intro';
  let realm = null;
  try { realm = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch (e) {}
  const R = REALMS[realm];
  if (!R) return;
 
  /* ---------- extra styles (whole map view + fight scene). Added after the page's own css, so they win. ---------- */
  const css = document.createElement('style');
  css.textContent = `
    /* the WHOLE map is shown (no cropping, no blur) in a band under the title */
    #intro .in-map{inset:auto;left:5%;top:16%;width:90%;height:auto;aspect-ratio:1952/544;outline:.3cqw solid #ffd24a;background:#12082b}
    #intro .in-map img{position:absolute;inset:0;object-fit:fill}
    #intro .in-map.on img{transform:none}
    #intro[data-phase=story] .in-map{filter:none}
    #intro .in-fx{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;pointer-events:none}
    /* the portal reveal at the end still uses the big zoomed picture */
    #intro[data-phase=reveal] .in-map{inset:0;width:auto;height:auto;aspect-ratio:auto;outline:none}
    #intro[data-phase=reveal] .in-map img{object-fit:cover}
    #intro[data-phase=reveal] .in-map.on img{transform:scale(1.12)}
    #intro[data-phase=reveal] .in-fx{display:none}`;
  document.head.appendChild(css);
 
  /* ---------- the fight scene drawn on top of the map ----------
     A monster walks in from the right, the king runs to it, slashes it, it fades away, the king walks back. Loops.
     Sprites are the same sheets that game.js uses (assets/sprites/...). */
  const A = 'assets/sprites/';
  const ENEMY = {                                          // frames + facing + height (game pixels), copied from ETYPES in game.js
    zombie:  { img: 'zombie_walk',  frames: 7, flip: false, h: 190 },
    zombie2: { img: 'zombie2_walk', frames: 8, flip: true,  h: 200 },
    officer: { img: 'officer_walk', frames: 7, flip: true,  h: 225 },
    demon:   { img: 'demon_walk',   frames: 6, flip: true,  h: 235 },
    sunkmon: { img: 'sunk_walk',    frames: 5, flip: true,  h: 235 }
  };
  const MAP_W = 1952, MAP_H = 544, SC = MAP_H / 1080;       // game pixels -> map picture pixels
  const KS = .62;                                           // king scale (map pixels per sheet pixel)
 
  const startScene = (canvas, ground, type) => {
    const ctx = canvas.getContext('2d');
    canvas.width = MAP_W; canvas.height = MAP_H;
    const E = ENEMY[type] || ENEMY.zombie;
    const load = n => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = A + n + '.png'; });
    let kow = null, katk = null, en = null, raf = 0, alive = true;
    Promise.all([load('king-ow'), load('king-atk'), load(E.img)]).then(([a, b, c]) => { kow = a; katk = b; en = c; });
 
    const CYCLE = 11.5, t0 = performance.now();
    const KX0 = 300, EX0 = 2060, EX1 = 1250, KX1 = EX1 - 170;
    const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
 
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
 
      /* --- enemy position / state --- */
      let ex = EX1, ea = 1, shake = 0, squash = 1;
      if (t < 5.2) ex = lerp(EX0, EX1, t / 5.2);
      if (t >= 7.3 && t < 7.8) shake = Math.sin(t * 70) * 6;                       // got hit
      if (t >= 7.8) { const k = Math.min(1, (t - 7.8) / 1); ea = 1 - k; squash = 1 - k * .5; }
      if (t >= 8.8) ea = 0;
 
      /* --- king position / pose --- */
      let kx = KX0, kflip = false, pose = 'idle', cell = 2;
      if (t >= 5.2 && t < 6.8) { kx = lerp(KX0, KX1, (t - 5.2) / 1.6); pose = 'run'; }
      else if (t >= 6.8 && t < 8.8) { kx = KX1; if (t < 7.8) pose = 'atk'; }
      else if (t >= 8.8 && t < 11) { kx = lerp(KX1, KX0, (t - 8.8) / 2.2); pose = 'run'; kflip = true; }
 
      /* --- draw the enemy --- */
      if (en && ea > 0) {
        const fw = en.width / E.frames, dh = E.h * SC, dw = fw * dh / en.height;
        const f = Math.floor(now / 125) % E.frames;
        ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = ea;
        ctx.fillStyle = 'rgba(5,2,13,.35)'; ctx.beginPath(); ctx.ellipse(ex, ground + 3, dw * .3, 6, 0, 0, 6.283); ctx.fill();
        ctx.translate(ex + shake, ground + 6); ctx.scale(E.flip ? -1 : 1, squash);
        ctx.drawImage(en, f * fw, 0, fw, en.height, -dw / 2, -dh, dw, dh);
        ctx.restore();
      }
 
      /* --- draw the king --- */
      if (kow && katk) {
        if (pose === 'atk') {
          cell = Math.min(3, Math.floor((t - 6.8) / 1 * 4));
          drawKing(katk, cell, 260, 200, 190, kx, false);
          if (t > 7.1 && t < 7.55) {                                               // slash arc
            ctx.save(); ctx.globalAlpha = 1 - (t - 7.1) / .45; ctx.strokeStyle = '#fff'; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.ellipse(kx + 95, ground - 55, 70, 50, 0, -1.2, 1.2); ctx.stroke(); ctx.restore();
          }
        } else if (pose === 'run') {
          drawKing(kow, 2 + Math.floor(now / 100) % 6, 205, 177, 173, kx, kflip);
        } else {
          drawKing(kow, 2, 205, 177, 173, kx, false);
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { alive = false; cancelAnimationFrame(raf); };
  };
 
  /* ---------- build the overlay ---------- */
  const el = document.createElement('div');
  el.id = 'intro';
  el.dataset.phase = 'map';
  el.innerHTML = `
    <div class="in-stage">
      <div class="in-flash"></div>
      ${R.maps.map((m, i) => `<div class="in-map" data-i="${i}"><img src="${m.img}" alt=""><canvas class="in-fx"></canvas></div>`).join('')}
      <div class="in-cap"><span class="in-area"></span></div>
      <div class="in-portal"></div>
      <div class="in-king"></div>
      <div class="in-banner"></div>
      <div class="in-scrolls">
        <h2>THE 6 SCROLLS OF CALCULUS</h2>
        ${R.scrolls.map((s, i) => `<p class="in-row" style="--i:${i}"><b>${i + 1}</b>${s}</p>`).join('')}
        <p class="in-tip">PRESS SPACE TO CONTINUE</p>
      </div>
      <div class="in-box">
        <div class="in-name"></div>
        <div class="in-text"></div>
        <div class="in-hint">SPACE &gt;</div>
      </div>
      <button class="in-skip" type="button">SKIP &gt;&gt;</button>
    </div>`;
  document.body.appendChild(el);
 
  const $ = s => el.querySelector(s);
  const stopScenes = [];
  el.querySelectorAll('.in-fx').forEach(c => stopScenes.push(startScene(c, R.ground, R.monster)));
 
  /* the game is paused while the intro plays (pause.js / game.js listen for these) */
  /* ipadala ang pause pagkatapos ma-load ang lahat ng script, para may listener na ang game */
const announcePause = () => window.dispatchEvent(new Event('cc:pause'));
if (document.readyState === 'complete') setTimeout(announcePause, 0);
else addEventListener('load', announcePause, { once: true });
 
  /* ---------- waiting helpers ---------- */
  let pending = null;      // resolves the current "press to continue" wait
  let typing = null;       // finishes the line that is being typed
  let skipping = false;    // SKIP pressed: everything runs instantly
 
  const waitFor = ms => new Promise(res => {
    if (skipping) return res();
    let t = 0;
    const done = () => { clearTimeout(t); pending = null; res(); };
    pending = done;
    if (ms) t = setTimeout(done, ms);
  });
 
  const typeLine = text => new Promise(res => {
    const box = $('.in-text');
    box.textContent = '';
    if (skipping) { box.textContent = text; return res(); }
    let i = 0, fin = false, iv = 0;
    const finish = () => {
      if (fin) return;
      fin = true; clearInterval(iv);
      box.textContent = text; typing = null; res();
    };
    typing = finish;
    iv = setInterval(() => {
      box.textContent = text.slice(0, ++i);
      if (i >= text.length) finish();
    }, 28);
  });
 
  /* one press = finish the typing if it is running, otherwise go to the next step */
  const press = () => {
    if (typing) return typing();
    if (pending) { const f = pending; pending = null; f(); }
  };
 
  const skip = () => {
    skipping = true;
    if (typing) typing();
    if (pending) { const f = pending; pending = null; f(); }
  };
 
  /* ---------- input: block the game while the intro runs ---------- */
  const onKey = e => {
    e.stopImmediatePropagation();          // stops game.js and pause.js (Esc / P) from getting the key
    e.preventDefault();
    if (e.type === 'keydown' && !e.repeat && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE')) press();
  };
  addEventListener('keydown', onKey, true);
  addEventListener('keyup', onKey, true);
 
  el.addEventListener('pointerdown', e => {
    if (e.target.closest('.in-skip')) return;
    press();
  });
  $('.in-skip').addEventListener('pointerdown', e => { e.stopPropagation(); skip(); });
 
  /* ---------- the sequence ---------- */
  const cleanup = () => {
    removeEventListener('keydown', onKey, true);
    removeEventListener('keyup', onKey, true);
    stopScenes.forEach(f => f());
    el.remove();
    window.dispatchEvent(new Event('cc:resume'));   // the level starts now
  };
 
  const run = async () => {
    /* 1) the portal flash fades, then the WHOLE map of the level is shown */
    await waitFor(1400);
    for (let i = 0; i < R.maps.length; i++) {
      $('.in-area').textContent = R.maps[i].title;
      el.querySelectorAll('.in-map').forEach((n, j) => n.classList.toggle('on', j === i));
      await waitFor(2600);
    }
 
    /* 2) story: the map stays on screen, the monster walks in and the king fights it */
    el.dataset.phase = 'story';
    $('.in-area').textContent = R.maps[R.maps.length - 1].title + '  -  ENEMY: ' + R.monsterName;
    $('.in-name').textContent = 'THE KING';
    $('.in-box').classList.add('on');
    for (const line of R.story) {
      await typeLine(line);
      await waitFor(0);
    }
    $('.in-box').classList.remove('on');
    await waitFor(500);
 
    /* 3) the 6 scrolls = the 6 Calculus topics */
    $('.in-scrolls').classList.add('on');
    await waitFor(0);
    $('.in-scrolls').classList.remove('on');
    await waitFor(500);
 
    /* 4) the king steps out of the portal */
    el.dataset.phase = 'reveal';
    await waitFor(300);
    $('.in-king').classList.add('appear');
    await waitFor(1000);
    $('.in-king').classList.add('walk');
    await waitFor(1500);
    $('.in-banner').textContent = 'BEGIN!';
    $('.in-banner').classList.add('on');
    await waitFor(1100);
 
    /* 5) fade out and hand over to the game */
    el.classList.add('fadeout');
    await new Promise(res => setTimeout(res, 900));
    cleanup();
  };
 
  run();
})();
 
