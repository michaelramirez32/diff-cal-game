/*=========================================================
 
   Calculus Adventure - GAME script (game.js)
   Needs settings.js + pause.js loaded first (CC, CCPause).
   Level 1 = the LAVA REALM. One long map (assets/lava_map.png), walk right to the waterfall portal.
   The waterfall portal at the far right finishes the level.
   Area 1 has 2 enemy waves (zombies, then officers). Some enemies drop a scroll; picking it up opens the calculus question right away (no trip to the bag). Enemies drop coins.
   Canvas is 1920x1080 and is scaled by CSS.
   ========================================================= */
(() => {
  'use strict';
  const W = 1920, H = 1080, A = 'assets/sprites/';
  const cv = document.getElementById('game'), ctx = cv.getContext('2d');
  cv.width = W; cv.height = H;
 
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const TAU = Math.PI * 2;
 
  /* ---------------- level data ----------------
     Each level is ONE picture. A level page sets window.CC_LEVEL (see frost_level.js); without it the Lava Realm is used.
     Positions are measured on the picture (in its own pixels) and converted to the 1080-high game canvas. */
  const L = window.CC_LEVEL || {};
  const LEVEL_ID = L.id || 'lava';
  const FOOT = 5;                                                   // feet sink a little into the tile top
  const MAP_IMG_W = L.w || 1952, MAP_IMG_H = L.h || 544;
  const MAP_S = H / MAP_IMG_H;                                      // picture pixel -> game canvas pixel
  const WORLD_W = Math.round(MAP_IMG_W * MAP_S);                    // the whole level is this wide
  const T = v => v * MAP_S;
  const R = (x, y, w, h) => ({ x: T(x), y: T(y), w: T(w), h: T(h) }); // rect in picture pixels -> canvas
  const GROUND = T(L.ground || 473.5);                              // top of the floor, in picture pixels
  const PLAYER_SPAWN = T(L.spawn || 116);
  const FALL = L.exit ? R(...L.exit) : R(1850, 240, 72, 262);       // the exit portal (finishes the level)
  const LEVEL_TITLE = L.title || 'LAVA REALM';
  const LAVA_SOLIDS = [
    [435, 196, 122, 40],                                            // floating platform (top left of the tower)
    [730, 242, 160, 38],                                            // floating platform (under the crate)
    [920, 324, 162, 40],                                            // floating platform (right of the tower)
    [252, 282, 120, 38],                                            // floating platform (over the small temple)
    [430, 360, 140, 38],                                            // floating platform (lower left of the tower)
    [228, 432, 62, 30],                                             // striped barricade (left)
    [277, 468, 73, 76],                                             // crate (ground, left)
    [563, 433, 65, 80],                                             // crate (ground, middle)
    [1113, 421, 72, 90],                                            // crate (ground, right)
    [800, 440, 112, 44]                                             // striped barrier (tilted)
  ];
  const SOLIDS = [
    { x: 0, y: GROUND, w: WORLD_W, h: 300 },                       // ground
    ...(L.solids || LAVA_SOLIDS).map(s => R(...s))
  ];
  const markCleared = id => {                                       // remember the level is finished (the overworld unlocks the next one)
    try { const p = JSON.parse(localStorage.getItem('cc_progress') || '{}'); p[id] = true; localStorage.setItem('cc_progress', JSON.stringify(p)); } catch (e) {}
  };
 
  /* victory.js (showVictory) - the win screen. It is opened when the portal is reached, or when the final boss ending is over. */
  const showVictoryScreen = () => { if (window.showVictory) window.showVictory(LEVEL_ID); };

  /* ---------------- HUD layout (1920x1080 design pixels) ---------------- */
  const HUD = {
    health: { x: 15, y: 20 }, slotX: 156, slotY: 45, slotPitch: 72, pad: 3, maxHearts: 4,
    coin: { x: 48, y: 158 },
    map: { x: 1592, y: 172, ix: 60, iy: 62, iw: 210, ih: 214 },   // ix/iy/iw/ih = inside of the frame
    gear: { x: 1752, y: 58, w: 118, h: 107 },
    bag:  { x: 1757, y: 172, w: 108, h: 108 }
  };
 
  /* ---------------- assets ---------------- */
  const IMG = {};
  const NAMES = ['king-ow', 'king-atk', 'hud_health', 'heart_full', 'heart_empty', 'hud_coin', 'hud_solved', 'scroll_icon', 'hud_map', 'hud_gear', 'inventory_bag', 'zombie_walk_strip', 'zombie_attack_strip', 'zombie2_walk', 'zombie2_atk', 'zombie3_walk', 'zombie3_atk', 'officer_walk_strip', 'officer_attack_strip', 'demon_walk', 'demon_atk', 'boss_walk_strip', 'boss_attack_strip', 'sunk_walk_strip', 'sunk_attack_strip', 'crystal_walk', 'crystal_atk'];
  const loadImg = n => new Promise(res => {
    const i = new Image(); i.onload = () => res(IMG[n] = i); i.onerror = () => res(IMG[n] = null); i.src = A + n + '.png';
  });
  const MAP_BG = L.bg || 'assets/lava_map.png';
  let MAP_IMG = null;
  const loadMap = () => new Promise(res => {
    const im = new Image(); im.onload = () => res(MAP_IMG = im); im.onerror = () => res(MAP_IMG = null); im.src = MAP_BG;
  });
 
  let IMG_OVER = null;                                              // the GAME OVER picture (assets/game_over.png)
  const loadOver = () => new Promise(res => {
    const i = new Image(); i.onload = () => res(IMG_OVER = i); i.onerror = () => res(IMG_OVER = null); i.src = 'assets/game_over.png';
  });
 
  /* ---------------- sound (uses the Settings panel volumes) ---------------- */
  let ac;
  function beep(f0, f1, dur, vol = .12, type = 'square') {
    const s = CC.settings; if (!s || s.mute || !s.sfx) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
      g.gain.setValueAtTime(vol * s.sfx, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + .02);
    } catch (e) {}
  }
  const sfx = {
    jump: () => beep(260, 620, .13, .10),
    land: () => beep(150, 60, .08, .10, 'triangle'),
    hurt: () => { beep(220, 70, .28, .16, 'sawtooth'); CC.vibrate && CC.vibrate(120); },
    heal: () => { beep(440, 880, .18, .12, 'sine'); setTimeout(() => beep(660, 1320, .18, .1, 'sine'), 90); },
    spawn: () => beep(90, 520, .6, .1, 'sine'),
    area: () => beep(330, 990, .35, .09, 'sine'),
    dead: () => { CC.vibrate && CC.vibrate(300); playOver(); },
    hit: n => beep(n === 3 ? 90 : 900, n === 3 ? 40 : 300, .12, .09, 'square'),
    swing: n => beep(n === 3 ? 160 : 520, n === 3 ? 60 : 260, .14, .1, 'triangle'),
    coin: () => { beep(988, 1319, .08, .10, 'square'); setTimeout(() => beep(1319, 1760, .12, .09, 'square'), 60); },
    pick: () => { beep(660, 1320, .12, .12, 'sine'); setTimeout(() => beep(990, 1980, .15, .1, 'sine'), 80); },
    right: () => [659, 880, 1318].forEach((f, i) => setTimeout(() => beep(f, f * 1.01, .2, .12, 'sine'), i * 110)),
    wrong: () => beep(200, 80, .3, .14, 'sawtooth'),
    spawnE: () => beep(120, 300, .5, .08, 'sine'),
    kill: () => beep(380, 60, .35, .12, 'triangle'),
    clear: () => [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => beep(f, f * 1.01, .35, .12, 'sine'), i * 140))
  };
 
  /* ---------------- DEATH: game over sound + timing ----------------
     deadT (seconds since the king died):  0 - DEAD_SHOW = death animation, then the GAME OVER picture fades in,
     and from DEAD_READY the YES / NO buttons and ENTER work.
     assets/gameover.mp3 plays the moment the king dies (the level music pauses, and comes back on restart). */
  const DEAD_SHOW = 1.7, DEAD_READY = 2.6;
  const overSnd = new Audio('assets/gameover_1_556f1a.mp3'); overSnd.preload = 'auto'; overSnd.loop = false;   // game over sound, plays once
  const overLoop = new Audio('assets/gameover_88a164.mp3'); overLoop.preload = 'auto'; overLoop.loop = true;     // game over loop, keeps repeating until YES / NO
  const levelMusic = () => document.getElementById('bgm');
  overSnd.onerror = () => console.warn('[game over] assets/gameover_1_556f1a.mp3 not found or not playable. Check the file name and folder.');
  overLoop.onerror = () => console.warn('[game over] assets/gameover_88a164.mp3 not found or not playable. Check the file name and folder.');
  function playOver() {
    const m = levelMusic(); if (m) m.pause();
    const s = CC.settings;
    if (!s || s.mute || !s.sfx) { console.info('[game over] sound skipped: muted or SFX volume is 0 in Settings.'); return; }
    try {
      const vol = Math.min(1, s.sfx);
      overSnd.currentTime = 0; overSnd.volume = vol;
      overLoop.currentTime = 0; overLoop.volume = vol;
      const p = overSnd.play(), p2 = overLoop.play();
      if (p && p.catch) p.catch(err => console.warn('[game over] play() blocked or failed:', err));
      if (p2 && p2.catch) p2.catch(err => console.warn('[game over] loop play() blocked or failed:', err));
    } catch (e) { console.warn('[game over] error:', e); }
  }
  function stopOver() {
    try { overSnd.pause(); overSnd.currentTime = 0; overLoop.pause(); overLoop.currentTime = 0; } catch (e) {}
    const m = levelMusic(); if (m && !(CC.settings && CC.settings.mute)) { const p = m.play(); if (p && p.catch) p.catch(() => {}); }
  }
 
  /* ---------------- input ---------------- */
  const keys = Object.create(null);
  const held = { left: false, right: false, jump: false };       // touch buttons write here
  const isL = () => keys.ArrowLeft || keys.KeyA || held.left;
  const isR = () => keys.ArrowRight || keys.KeyD || held.right;
  const isJ = () => keys.Space || keys.ArrowUp || keys.KeyW || held.jump;
  let jumpPressedAt = -9;
  addEventListener('keydown', e => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (G.ending) { if (e.code === 'Enter' || e.code === 'Space') advanceEnding(); return; }
    if (G.story) { if (e.code === 'Enter' || e.code === 'Space') advanceStory(); return; }
    if (CCBag.isOpen()) return;                                      // the bag / scroll quiz handles its own keys (bag.js)
    if (!keys[e.code]) {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') jumpPressedAt = G.T;
      if (ATK_KEYS[e.code]) startAtk(ATK_KEYS[e.code]);
      if (e.code === 'KeyI' && !G.paused && (G.state === 'play' || G.state === 'spawn')) { CC.click(); CCBag.open(); }
      if (DEBUG && e.code === 'KeyH') Game.damage(1);              // test keys (DEBUG only)
      if (DEBUG && e.code === 'KeyJ') Game.heal(1);
      if (e.code === 'Enter' && G.state === 'dead' && G.deadT > DEAD_READY) Game.restart();
    }
    keys[e.code] = true;
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; held.left = held.right = held.jump = false; });
 
  /* ---------------- game state ---------------- */
  const G = { T: 0, state: 'spawn', area: 0, paused: !!document.getElementById('intro'), spawnT: 0, deadT: 0, doneT: 0, shake: 0, flash: 0,
              fadeT: 0, bannerT: 0, bannerText: '', quiz: false };
  const DEBUG = false;                                              // true = test keys H / J
  /* ---- health carries over between levels and the overworld (saved in localStorage 'cc_hp') ---- */
  const HP_MAX = 4;
  const readHp = () => { try { const v = parseFloat(localStorage.getItem('cc_hp')); return isNaN(v) ? HP_MAX : Math.min(HP_MAX, Math.max(.25, v)); } catch (e) { return HP_MAX; } };
  const saveHp = v => { try { localStorage.setItem('cc_hp', String(v)); } catch (e) {} };
  const WRONG_DMG = .5;                                              // a wrong answer takes half a heart
  const P = {
    x: PLAYER_SPAWN, y: GROUND + FOOT, vx: 0, vy: 0, hw: 26, h: 150, face: 1, onGround: true, coyote: 0,
    anim: 0, frame: 0, hp: readHp(), maxHp: HP_MAX, invuln: 0, alpha: 0, scale: 1, wasGround: true, step: 0
  };
  const pop = [0, 0, 0, 0, 0, 0, 0, 0];                            // heart "pop" animations
  let mapAngle = Math.PI / 2;
  let camX = 0;                                                     // camera: left edge of the view, in world pixels
  const camTarget = () => clamp(P.x - W * .45, 0, WORLD_W - W);
  /* ---------------- ATTACKS ----------------
     J = slash (1), K = dash thrust (2), C = slam (3). Enemies go in Game.enemies as {x,y,w,h,hurt(n)}. */
  const ATK = { cur: null, cool: 0 };
  const FX = [];
  const ATK_KEYS = { KeyJ: 1, KeyK: 2, KeyC: 3 };
 
  /* put the king at the start of the level. Walking between areas is now seamless (no area change). */
  function placeKing() {
    G.area = 0; P.x = PLAYER_SPAWN;
    P.y = GROUND + FOOT; P.vx = 0; P.vy = 0; P.onGround = true; P.wasGround = true;
    camX = camTarget();
  }
 
  /* ---------------- attack logic ---------------- */
  function canAttack() { return G.state === 'play' && !ATK.cur && ATK.cool <= 0 && !G.paused && !CCBag.isOpen(); }
  function startAtk(n) {
    if (!canAttack()) return;
    const dur = n === 1 ? .34 : n === 2 ? .3 : .75;
    ATK.cur = { n, t: 0, dur, hit: false, landed: false };
    ATK.cool = dur + .1;
    if (n === 3) P.vy = -640;                                          // slam: jump up first
    sfx.swing(n);
  }
  function attackBox(n) {                                              // hit area in front of the king
    const f = P.face, x = P.x, y = P.y;
    if (n === 1) return { x: f > 0 ? x : x - 170, y: y - 190, w: 170, h: 190 };
    if (n === 2) return { x: f > 0 ? x : x - 230, y: y - 150, w: 230, h: 120 };
    return { x: x - 260, y: y - 200, w: 520, h: 230 };
  }
  const overlapRect = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  function updateAtk(dt) {
    const A = ATK.cur; A.t += dt;
    if (A.n === 2 && A.t < .18) {                                      // dash forward (stops at walls)
      const nx = P.x + P.face * 1000 * dt;
      const blocked = SOLIDS.some(s => P.y > s.y + FOOT && P.y - P.h < s.y + s.h && nx + P.hw > s.x && nx - P.hw < s.x + s.w);
      if (!blocked) P.x = clamp(nx, P.hw, WORLD_W - P.hw);
    }
    if (A.n === 3 && !P.onGround) P.vy = Math.max(P.vy, 1100);        // slam down fast
    if (A.n === 3 && P.onGround && !A.landed && A.t > .08) {           // shockwave on landing
      A.landed = true; FX.push({ x: P.x, y: P.y, t: 0, dur: .55 }); dust(P.x, P.y, 16); G.shake = .3; sfx.land();
    }
    if (!A.hit && A.t > .05) {
      A.hit = true;
      const b = attackBox(A.n);
      sfx.hit(A.n);
      for (const e of (Game.enemies || []).slice()) if (overlapRect(b, e)) e.hurt && e.hurt(A.n === 3 ? 2 : 1);
    }
    if (A.t >= A.dur) ATK.cur = null;
  }
 
  /* ---------------- physics ---------------- */
  const GRAV = 2900, RUN = 430, ACC = 3600, FRIC = 3000, JUMP = 1450;
  let speedT = 0;                                                    // speed potion: seconds left
  function overlapX(s) { return P.x + P.hw > s.x && P.x - P.hw < s.x + s.w; }
  function updatePlayer(dt) {
    speedT = Math.max(0, speedT - dt);
    const canMove = G.state === 'play';
    const dir = canMove ? (isR() ? 1 : 0) - (isL() ? 1 : 0) : 0;
    if (dir) { P.vx += dir * ACC * dt; P.face = dir; }
    else { const f = FRIC * dt; P.vx = Math.abs(P.vx) <= f ? 0 : P.vx - Math.sign(P.vx) * f; }
    const runNow = RUN * (speedT > 0 ? 1.6 : 1);                       // speed potion = 60% faster
    P.vx = clamp(P.vx, -runNow, runNow);
 
    // jump (with a little coyote time + input buffer so it feels good)
    P.coyote = P.onGround ? .1 : P.coyote - dt;
    if (canMove && G.T - jumpPressedAt < .12 && P.coyote > 0) {
      P.vy = -JUMP; P.onGround = false; P.coyote = 0; jumpPressedAt = -9; sfx.jump(); dust(P.x, P.y, 6);
    }
    if (!isJ() && P.vy < -380) P.vy *= Math.pow(.0005, dt);        // let go early = shorter hop
    P.vy = Math.min(P.vy + GRAV * dt, 1800);
 
    // horizontal move + wall collision
    P.x += P.vx * dt;
    for (const s of SOLIDS) {
      const top = s.y + FOOT;
      if (overlapX(s) && P.y > top && P.y - P.h < s.y + s.h) {
        if (P.vx > 0 || P.x < s.x) P.x = s.x - P.hw; else P.x = s.x + s.w + P.hw;
        P.vx = 0;
      }
    }
 
    // vertical move + floor / ceiling
    P.y += P.vy * dt; P.onGround = false;
    for (const s of SOLIDS) {
      const top = s.y + FOOT;
      if (overlapX(s) && P.y > top && P.y - P.h < s.y + s.h) {
        if (P.vy >= 0) { P.y = top; P.vy = 0; P.onGround = true; }
        else { P.y = s.y + s.h + P.h; P.vy = 0; }
      }
    }
    if (P.onGround && !P.wasGround) { sfx.land(); dust(P.x, P.y, 8); }
    P.wasGround = P.onGround;
 
    // animation
    const sp = Math.abs(P.vx);
    if (P.onGround && sp > 40) {
      P.anim += dt * (7 + sp / 55);
      const f = Math.floor(P.anim) % 8;
      if (f !== P.frame && (f === 0 || f === 3)) dust(P.x - P.face * 10, P.y, 2);
      P.frame = f;
    } else if (!P.onGround) P.frame = P.vy < 0 ? 2 : 5;
    else { P.frame = 0; P.anim = 0; }
 
    P.invuln = Math.max(0, P.invuln - dt);
  }
 
  /* ---------------- particles: dust + ash ---------------- */
  const dusts = [];
  function dust(x, y, n) {
    for (let i = 0; i < n; i++) dusts.push({ x: x + rnd(-14, 14), y: y - 2, vx: rnd(-50, 50), vy: rnd(-70, -15), life: 0, max: rnd(.35, .6), r: rnd(3, 7) });
  }
  const ash = Array.from({ length: 70 }, () => ({ x: rnd(0, W), y: rnd(0, H), vy: rnd(14, 42), vx: rnd(-10, 6), r: rnd(1, 2.4), p: rnd(0, TAU), a: rnd(.15, .5) }));
 
  /* ---------------- pre-rendered vignette ---------------- */
  const vig = (() => {
    const c = document.createElement('canvas'); c.width = 960; c.height = 540; const x = c.getContext('2d');
    const g = x.createRadialGradient(480, 270, 180, 480, 270, 620);
    g.addColorStop(0, 'rgba(8,3,22,0)'); g.addColorStop(1, 'rgba(8,3,22,.45)'); x.fillStyle = g; x.fillRect(0, 0, 960, 540); return c;
  })();
 
  /* =========================================================
     ENEMIES + WAVES + SCROLLS + QUIZ
     Area 1: WAVE 1 = zombies, WAVE 2 = officers. Enemies drop a scroll when they die.
     Picking up a scroll opens a differential-calculus problem the king must answer.
     ========================================================= */
  /* LAVA REALM (level 1) defaults: 11 zombies in 4 waves. Only 3 scrolls fall in the whole level and all 3 must be solved (0/3) to open the exit.
     The scrolls are NOT given right away: waves 2, 3 and 4 each drop one, late in the wave (see killEnemy). Other levels set waves / scrolls / need in their own level file. */
  const WAVES = L.waves || { 0: [ { type: 'zombie2', n: 3 }, { type: 'zombie2', n: 3 }, { type: 'zombie3', n: 2 }, { type: 'zombie3', n: 3 } ] };   // change numbers here to make waves bigger
  const SCROLL_TOTAL = L.scrolls || 3;                                // how many scrolls fall in the whole level (one per wave, in the LAST waves)
  const SCROLL_LATE = 2;                                              // the scroll drops on the kill that leaves this many enemies (bigger = earlier, 0 = the very last enemy)
  let scrollPlan = [], planI = 0;                                     // (old random plan, no longer used for drops)
  function makeScrollPlan() { scrollPlan = []; planI = 0; }
  makeScrollPlan();
  const SPAWN_X = [1000, 1250, 1700, 1820, 1120];
  const ETYPES = {
    zombie:  { img: 'zombie_walk_strip', frames: 10, atkImg: 'zombie_attack_strip', atkFrames: 8, atkFx: true, art: 1, hw: 34, ch: 120, hit: 170, drawH: 200, hp: 3, speed: 95, dmg: .5, name: 'ZOMBIES' },
    zombie2: { img: 'zombie2_walk', frames: 8, atkImg: 'zombie2_atk', atkFrames: 4, atkFx: true, art: 1, hw: 34, ch: 120, hit: 170, drawH: 200, hp: 3, speed: 95, dmg: .5, name: 'ZOMBIES' },
    zombie3: { img: 'zombie3_walk', frames: 8, atkImg: 'zombie3_atk', atkFrames: 6, atkFx: true, art: 1, hw: 38, ch: 125, hit: 185, drawH: 250, hp: 5, speed: 85, dmg: .5, hitAt: .42, fps: 8, name: 'ZOMBIE OFFICERS' },
    officer: { img: 'officer_walk_strip', frames: 7, atkImg: 'officer_attack_strip', atkFrames: 6, art: 1, hw: 38, ch: 125, hit: 175, drawH: 200, hp: 6, speed: 125, dmg: .5, name: 'OFFICERS' },
    crystal: { img: 'crystal_walk', frames: 6, atkImg: 'crystal_atk', atkFrames: 5, atkFx: true, art: 1, hw: 42, ch: 130, hit: 180, drawH: 200, hp: 5, speed: 105, dmg: .5, name: 'CRYSTAL DEMONS' },
    demon:   { img: 'demon_walk', frames: 6, atkImg: 'demon_atk', atkFrames: 6, atkFx: true, art: 1, hw: 42, ch: 130, hit: 180, drawH: 200, hp: 5, speed: 105, dmg: .5, name: 'DEMONS' },
    boss:    { img: 'boss_walk_strip', frames: 6, atkImg: 'boss_attack_strip', atkFrames: 4, atkFx: true, boss: true, art: 1, hw: 60, ch: 170, hit: 240, drawH: 280, hp: 26, speed: 85, dmg: 1, name: 'NECROMANCER' },
    sunkmon: { img: 'sunk_walk_strip', frames: 8, atkImg: 'sunk_attack_strip', atkFrames: 8, atkFx: true, art: 1, hw: 40, ch: 130, hit: 180, drawH: 200, hp: 4, speed: 110, dmg: .6, name: 'SEA GUARDIANS' }
  };
  let WS = {};                                                        // wave progress per area
  const corpses = [], chips = [], items = [];
  const wb = { t: 0, text: '', sub: '' };                             // big wave banner
 
  /* the exit portal only opens when: the waves are finished, no scroll is left on the floor, and the bag has no unsolved scroll */
  function exitBlock() {
    if (CCBag.need > 0 && CCBag.solved() >= CCBag.need) return '';   // scroll quota met: the exit opens even if waves are left
    if (waveLocked() || Game.enemies.length) return 'FINISH THE WAVE FIRST!';
    if (items.some(it => !it.coin)) return 'PICK UP THE SCROLL FIRST!';
    if (CCBag.solved() < CCBag.need) return 'SOLVE ' + CCBag.need + ' SCROLLS TO FINISH (' + CCBag.solved() + '/' + CCBag.need + ')';
    if (CCBag.count() > 0) return 'SOLVE ALL SCROLLS IN THE BAG FIRST!';
    return '';
  }
  const waveLocked = () => !!WAVES[G.area] && !(WS[G.area] && WS[G.area].phase === 'cleared');
 
  function burst(x, y, n, cols, spd = 260) {
    for (let i = 0; i < n; i++) chips.push({ x: x + rnd(-14, 14), y: y + rnd(-14, 14), vx: rnd(-spd, spd), vy: rnd(-spd * 1.4, -40),
      r: rnd(0, TAU), vr: rnd(-9, 9), s: rnd(5, 11), life: 0, max: rnd(.5, .95), c: cols[(Math.random() * cols.length) | 0] });
  }
  const WATER = ['#7fe3ff', '#bdf3ff', '#4aa8d8', '#ffffff'];
 
  /* ---- scroll items ---- */
  /* ---- coins (saved in localStorage 'cc_coins', so the overworld shows the same total) ---- */
  let coins = 0;
  try { coins = Math.max(0, parseInt(localStorage.getItem('cc_coins') || '0', 10) || 0); } catch (e) {}
  const saveCoins = () => { try { localStorage.setItem('cc_coins', String(coins)); } catch (e) {} };
  const COIN_DROPS = { zombie: [2, 3], zombie2: [2, 3], zombie3: [3, 5], officer: [4, 6], demon: [4, 6], crystal: [4, 6], sunkmon: [3, 5], boss: [20, 25] };            // [min, max] coins an enemy drops when it dies
  function dropCoins(x, y, n) {
    for (let i = 0; i < n; i++) items.push({ coin: true, x: x + rnd(-20, 20), y, vx: rnd(-170, 170), vy: -rnd(380, 700), land: false, t: 0, v: 1 });
  }
  function dropScroll(x, y) { items.push({ x, y, vx: rnd(-70, 70), vy: -620, land: false, t: 0 }); }
  function updateItems(dt) {
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.t += dt;
      if (!it.land) {
        const py = it.y; it.vy += 1900 * dt; it.x = clamp(it.x + it.vx * dt, 30, WORLD_W - 30); it.y += it.vy * dt; it.vx *= Math.pow(.2, dt);
        for (const s of SOLIDS) { const top = s.y + FOOT; if (it.x > s.x && it.x < s.x + s.w && it.vy >= 0 && py <= top && it.y >= top) { it.y = top; it.land = true; it.vy = 0; } }
      }
      if (G.state === 'play' && it.t > (it.coin ? .3 : .5) && Math.abs(it.x - P.x) < P.hw + 36 && it.y > P.y - P.h && it.y < P.y + 24) {
        items.splice(i, 1);
        if (it.coin) { coins += it.v; saveCoins(); sfx.coin(); coinPop = 1; }
        else { sfx.pick(); addToBag(); }
      }
    }
  }
 
  /* ---- enemies ---- */
  const syncRect = e => { e.x = e.cx - e.D.hw - 8; e.y = e.fy - e.D.hit; e.w = (e.D.hw + 8) * 2; e.h = e.D.hit; };
  function spawnEnemy(type, x) {
    const D = ETYPES[type];
    const e = { type, D, cx: x, fy: GROUND + FOOT, vx: 0, vy: 0, hp: D.hp, face: -1, onGround: true, t: rnd(0, 9), spawnT: 0, flash: 0, stun: 0,
                cd: type === 'officer' ? rnd(.1, .3) : rnd(1.2, 2.2), wind: 0, lunge: 0, dead: false, x: 0, y: 0, w: 0, h: 0, hurt(n) { hurtEnemy(e, n); } };
    e.scroll = false; syncRect(e); Game.enemies.push(e); burst(x, e.fy - 10, 10, WATER, 200); sfx.spawnE();   // scrolls are decided when the enemy dies (see killEnemy)
  }
  function hurtEnemy(e, n) {
    if (e.dead || e.spawnT < 1) return;
    e.hp -= n; e.flash = .16; e.stun = .3; e.wind = 0; e.lunge = 0;
    e.vx = (Math.sign(e.cx - P.x) || 1) * (n >= 2 ? 520 : 300); e.vy = -260; e.onGround = false;
    burst(e.cx, e.fy - e.D.hit * .55, 7, WATER, 220); sfx.hit(1);
    if (e.hp <= 0) killEnemy(e);
  }
  function killEnemy(e) {
    e.dead = true; const i = Game.enemies.indexOf(e); if (i >= 0) Game.enemies.splice(i, 1);
    if (e.type === 'boss' && L.ending && !Game.enemies.some(x => x.type === 'boss')) G.endWait = 2.4;   // final boss down: ending after a short pause
    corpses.push({ e, t: 0 }); burst(e.cx, e.fy - e.D.hit * .5, 18, WATER, 300); sfx.kill();
    {                                                                 // 1 scroll per wave, only in the LAST SCROLL_TOTAL waves, dropped LATE in the wave
      const defs = WAVES[G.area], s = WS[G.area];
      if (defs && s) {
        s.kills = (s.kills || 0) + 1;
        const left = Game.enemies.length + (s.queue ? s.queue.length : 0);      // enemies still alive or waiting to spawn in this wave
        const late = left <= SCROLL_LATE;                                       // the wave is nearly finished
        if (s.idx >= defs.length - SCROLL_TOTAL && !s.gotScroll && (late || left === 0)) {
          s.gotScroll = true; dropScroll(e.cx, e.fy - 110);
        }
      }
    }
    const cd = COIN_DROPS[e.type] || [2, 3];
    dropCoins(e.cx, e.fy - 90, cd[0] + ((Math.random() * (cd[1] - cd[0] + 1)) | 0));   // + some coins
  }
  /* melee hits only land when the king's body is at the monster's height. Standing on a crate / platform above it is safe.
     The necromancer (boss) is long range, so its hits are not limited by height. */
  const meleeReach = e => P.y > e.fy - e.D.hit && P.y - P.h < e.fy;
  const ZOMBIE_BITE = .25;                                              // a zombie bite takes a QUARTER of a heart (4 bites = 1 heart)
  function zombieTouch(e) { Game.damage(ZOMBIE_BITE, e.cx); }
  function updateEnemy(e, dt) {
    const D = e.D;
    e.t += dt; e.flash = Math.max(0, e.flash - dt); e.stun = Math.max(0, e.stun - dt);
    const riseT = e.type === 'boss' ? 3 : e.type === 'officer' ? 1.1 : .85;   // the final boss rises slowly, so the player sees it appear
    if (e.spawnT < 1) { e.spawnT = Math.min(1, e.spawnT + dt / riseT); syncRect(e); return; }
    const dx = P.x - e.cx, want = Math.sign(dx) || 1, adx = Math.abs(dx);
    if (e.stun <= 0) {
      let tx = 0;
      if (e.atk > 0) {                                                  // zombie claw attack (0.7 s): hits at the lunge
        e.atk -= dt; e.face = want;
        if (!e.hitDone && e.atk < (D.hitAt || .5)) { e.hitDone = true; if (adx < 150 && (D.boss || meleeReach(e))) Game.damage(D.dmg || 1, e.cx); }
        if (D.boss && !e.fired && e.atk < .35) { e.fired = true; if (adx >= 150) spawnBolt(e); }
      } else if (e.wind > 0) {                                          // officer winds up: stands still, telegraphs the attack
        e.wind -= dt; e.face = want;
        if (e.wind <= 0) { e.lunge = .5; e.hitDone = false; }
      } else if (e.lunge > 0) {                                         // officer lunge: damage while the saber is out
        e.lunge -= dt; tx = e.face * 180;
        if (!e.hitDone && adx < 140) { e.hitDone = true; if (meleeReach(e)) Game.damage(D.dmg || 1, e.cx); }
      } else if (D.boss) {
        tx = bossThink(e, dt, dx, adx, want);
      } else {
        e.face = want;
        if (e.type === 'officer') {
          if (adx > 150) tx = want * D.speed;                           // walk until close, then stop and wait
          e.cd -= dt;
          if (e.cd <= 0 && adx < 420) { e.wind = .15; e.hitDone = false; e.cd = rnd(1.1, 1.7); }   // attack from any close distance
        } else {
          if (adx > 28) tx = want * D.speed * (D.atkFx ? .75 + .25 * Math.sin(e.t * 3) : 1);
          e.cd -= dt;
          if (D.atkFx && e.cd <= 0 && adx < 150) { e.atk = .7; e.hitDone = false; e.cd = rnd(1.8, 2.6); }
        }
      }
      e.vx = tx;
    } else e.vx *= Math.pow(.02, dt);
    e.vy = Math.min(e.vy + GRAV * dt, 1800);

    e.cx += e.vx * dt;
    for (const o of Game.enemies) if (o !== e && Math.abs(o.cx - e.cx) < 46) e.cx += (Math.sign(e.cx - o.cx) || 1) * 70 * dt;   // don't stack
    for (const s of SOLIDS) {
      const top = s.y + FOOT;
      if (e.cx + D.hw > s.x && e.cx - D.hw < s.x + s.w && e.fy > top && e.fy - D.ch < s.y + s.h) {
        e.cx = e.cx < s.x + s.w / 2 ? s.x - D.hw : s.x + s.w + D.hw; e.vx = 0;
        if (e.onGround && e.stun <= 0) { e.vy = -950; e.onGround = false; }       // hop over crates / barricades
      }
    }
    e.cx = clamp(e.cx, D.hw, WORLD_W - D.hw);
    e.fy += e.vy * dt; e.onGround = false;
    for (const s of SOLIDS) {
      const top = s.y + FOOT;
      if (e.cx + D.hw > s.x && e.cx - D.hw < s.x + s.w && e.fy > top && e.fy - D.ch < s.y + s.h) {
        if (e.vy >= 0) { e.fy = top; e.vy = 0; e.onGround = true; } else { e.fy = s.y + s.h + D.ch; e.vy = 0; }
      }
    }
    syncRect(e);
    // NO contact damage: enemies only hurt the king with their attack
  }

  /* ---- waves ---- */
  function startWave(s) {
    const d = WAVES[G.area][++s.idx];
    const groups = d.mix || [{ type: d.type, n: d.n }];                 // mix = several enemy types in ONE wave
    const total = groups.reduce((a, g) => a + g.n, 0);
    const isBoss = groups.some(g => g.type === 'boss');
    s.phase = isBoss ? 'awaken' : 'active'; s.queue = []; s.sp = 0; s.t = 0; s.kills = 0; s.total = total; s.gotScroll = false;   // gotScroll = this wave's scroll was already dropped
    // spread the enemies across the WHOLE map (not one spot), in random order each wave
    const lo = PLAYER_SPAWN + 380, hi = WORLD_W - 260;
    const xs = Array.from({ length: total }, (_, i) => lo + (hi - lo) * (i + rnd(.2, .8)) / total).sort(() => Math.random() - .5);
    const types = [];
    groups.forEach(g => { for (let k = 0; k < g.n; k++) types.push(g.type); });
    types.sort(() => Math.random() - .5);
    xs.forEach((x, i) => { const type = types[i], hw = ETYPES[type].hw; s.queue.push({ type, x: clamp(x, hw + 40, WORLD_W - hw - 40) }); });
    const names = [...new Set(groups.map(g => ETYPES[g.type].name))].join(' + ');
    wb.t = 2.4; wb.text = 'WAVE ' + (s.idx + 1); wb.sub = total + ' ' + names; sfx.area();
    if (isBoss) { wb.t = 2.6; wb.text = 'BOSS AWAKENS!'; wb.sub = 'NECROMANCER'; G.shake = .6; G.flash = .5; sfx.area(); }
  }
  function updateWaves(dt) {
    const defs = WAVES[G.area]; if (!defs || G.state !== 'play') return;
    const s = WS[G.area] || (WS[G.area] = { idx: -1, phase: 'wait', t: 0, queue: [], sp: 0 });
    if (s.phase === 'cleared') return;
    if (s.phase === 'awaken') { s.t += dt; if (s.t > 2.6) { G.story = STORY.length ? { i: 0 } : null; s.phase = 'story'; } return; }
    if (s.phase === 'story') { if (!G.story) s.phase = 'active'; return; }
    if (s.phase === 'wait') { s.t += dt; if (s.t > (s.idx < 0 ? 1.6 : 2.8)) startWave(s); return; }
    if (s.queue.length) { s.sp -= dt; if (s.sp <= 0) { const q = s.queue.shift(); spawnEnemy(q.type, q.x); s.sp = .7; } }
    else if (!Game.enemies.length) {
      if (s.idx >= defs.length - 1) { s.phase = 'cleared'; wb.t = 3.2; wb.text = 'AREA CLEAR!'; wb.sub = 'GO RIGHT >>'; sfx.clear(); }
      else { s.phase = 'wait'; s.t = 0; wb.t = 1.8; wb.text = 'WAVE CLEAR'; wb.sub = 'GET READY...'; }
    }
  }
 
  const toast = { t: 0, text: '' };
  function addToBag() { CCBag.solveNew(); }                           // picking up a scroll opens its question right away (no bag)
 
  /* ---- drawing ---- */
  const whiteImg = {};
  function tinted(name) {                                              // white silhouette for the hit flash
    if (whiteImg[name] !== undefined) return whiteImg[name];
    const im = IMG[name]; if (!im) return (whiteImg[name] = null);
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d');
    x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    return (whiteImg[name] = c);
  }
  function drawEnemy(e, alpha = 1, melt = 0) {
    const D = e.D, k = clamp(e.spawnT, 0, 1), speedF = e.type === 'officer' ? 9 : 6;
    const moving = Math.abs(e.vx) > 20 && e.onGround;
    const bob = moving ? Math.abs(Math.sin(e.t * speedF)) * 7 : Math.sin(e.t * 2) * 1.5;
    const lean = moving ? Math.sin(e.t * speedF) * .045 : 0;
    const attacking = D.atkFx && e.atk > 0;
    const winding = e.type === 'officer' && e.wind > 0;
    const lunging = e.type === 'officer' && e.lunge > 0;
    let pose = 0;
    if (winding) pose = -.12;                                           // lean back while winding up
    if (lunging) pose = .08;                                             // lean forward on the lunge
    ctx.save();
    if (k < 1) {                                                        // ripple while rising out of the ground
      ctx.strokeStyle = `rgba(127,227,255,${1 - k})`; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(e.cx, e.fy - 2, 20 + k * 70, 6 + k * 14, 0, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = alpha * .4 * (.25 + .75 * k); ctx.fillStyle = '#05020d';
    ctx.beginPath(); ctx.ellipse(e.cx, e.fy - 2, D.hw * 1.15, 8, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = alpha * (.25 + .75 * k);
    ctx.translate(e.cx + (winding ? Math.sin(e.t * 55) * 3 : 0), e.fy - bob);
    ctx.rotate((lean + pose) * e.face);
    ctx.scale(e.face * D.art, (.6 + .4 * k) * (1 - melt * .7));
    ctx.imageSmoothingEnabled = true;

    // attack strip: zombie claw while attacking; officer wind-up = frame 0, lunge = frames 1..n-1
    const useAtk = (attacking || winding || lunging) && D.atkImg && IMG[D.atkImg];
    const im = useAtk ? IMG[D.atkImg] : IMG[D.img];
    if (im) {
      const n = useAtk ? (D.atkFrames || 1) : (D.frames || 1);
      const fw = im.width / n, fh = im.height;                          // strip = frames side by side
      let col;
      if (attacking) col = Math.min(n - 1, Math.floor((1 - e.atk / .7) * n));
      else if (winding) col = 0;
      else if (lunging) col = Math.min(n - 1, 1 + Math.floor((1 - e.lunge / .5) * (n - 1)));
      else col = moving ? Math.floor(e.t * (D.fps || speedF * 1.5)) % n : 0;
      const sc = D.drawH / (IMG[D.img] ? IMG[D.img].height : fh), sx = col * fw, w = fw * sc, dh = fh * sc;   // same scale for walk and attack sheets
      ctx.drawImage(im, sx, 0, fw, fh, -w / 2, -dh, w, dh);
      if (e.flash > 0) {                                                // hit flash = bright overlay
        ctx.filter = 'brightness(4)'; ctx.globalAlpha = alpha * Math.min(1, e.flash / .16) * .7;
        ctx.drawImage(im, sx, 0, fw, fh, -w / 2, -dh, w, dh);
        ctx.filter = 'none';
      }
    } else { ctx.fillStyle = '#7fe3ff'; ctx.fillRect(-D.hw, -D.hit, D.hw * 2, D.hit); }
    ctx.restore();
    if (!melt && k >= 1) {
      if (e.hp < D.hp) {                                                // health bar
        const bw = 64, x = e.cx - bw / 2, y = e.fy - D.drawH - 18;
        ctx.fillStyle = '#12082b'; ctx.fillRect(x - 3, y - 3, bw + 6, 14); ctx.fillStyle = '#5a1a2a'; ctx.fillRect(x, y, bw, 8);
        ctx.fillStyle = '#ff4d6a'; ctx.fillRect(x, y, bw * e.hp / D.hp, 8);
      }
      if (winding) { ctx.save(); ctx.fillStyle = '#ffd24a'; ctx.font = "40px 'Press Start 2P', monospace"; ctx.textAlign = 'center'; ctx.fillText('!', e.cx, e.fy - D.drawH - 22); ctx.restore(); }
    }
  }
  function drawScroll(it) {
    const x = it.x, y = it.y - 30 + (it.land ? Math.sin(G.T * 4 + it.x) * 5 : 0);
    ctx.save();
    const g = ctx.createRadialGradient(x, y, 4, x, y, 64); g.addColorStop(0, 'rgba(255,230,120,.65)'); g.addColorStop(1, 'rgba(255,230,120,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 64, y - 64, 128, 128);
    ctx.translate(x, y); ctx.rotate(it.land ? Math.sin(G.T * 2 + it.x) * .08 : it.t * 9);
    ctx.fillStyle = '#2a1608'; ctx.fillRect(-25, -18, 50, 36);
    ctx.fillStyle = '#f0dba0'; ctx.fillRect(-22, -15, 44, 30);
    ctx.fillStyle = '#c99a50'; ctx.fillRect(-14, -7, 28, 3); ctx.fillRect(-14, 1, 20, 3); ctx.fillRect(-14, 9, 24, 3);
    ctx.fillStyle = '#2a1608'; ctx.fillRect(-31, -23, 13, 46); ctx.fillRect(18, -23, 13, 46);
    ctx.fillStyle = '#d9a86a'; ctx.fillRect(-29, -21, 9, 42); ctx.fillRect(20, -21, 9, 42);
    ctx.restore();
  }
  function drawCoin(it) {
    const x = it.x, y = it.y - 22 + (it.land ? Math.sin(G.T * 5 + it.x) * 3 : 0);
    const w = Math.max(.15, Math.abs(Math.cos(G.T * 5 + it.x * .05)));   // spinning coin
    ctx.save();
    const gl = ctx.createRadialGradient(x, y, 2, x, y, 36); gl.addColorStop(0, 'rgba(255,215,64,.55)'); gl.addColorStop(1, 'rgba(255,215,64,0)');
    ctx.fillStyle = gl; ctx.fillRect(x - 36, y - 36, 72, 72);
    ctx.translate(x, y); ctx.scale(w, 1);
    ctx.fillStyle = '#7a4a00'; ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff0a0'; ctx.fillRect(-3, -9, 6, 18);
    ctx.restore();
  }
  function drawWorldObjects() {                                        // scrolls and coins sit behind the characters
    for (const it of items) it.coin ? drawCoin(it) : drawScroll(it);
    for (const c of corpses) drawEnemy(c.e, 1 - c.t / .7, c.t / .7);
    for (const e of Game.enemies) drawEnemy(e);
    drawBolts();
  }
  function drawChips() {
    for (const c of chips) { const k = c.life / c.max; ctx.save(); ctx.globalAlpha = 1 - k; ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-c.s / 2, -c.s / 2, c.s, c.s); ctx.restore(); }
  }
 
  /* HUD coin plate: stretched in the middle so 3-4 digit totals fit. COIN_EXTRA = how many pixels longer, COIN_SLICE = where the plate is
     stretched (0-1 of its width; it must be AFTER the printed number and BEFORE the right end cap). */
  const COIN_EXTRA = 80, COIN_SLICE = .8;
  function drawCoinPlate(im, x, y, s) {
    const sw = im.width, sh = im.height, cut = Math.round(sw * COIN_SLICE), mid = Math.max(2, Math.round(sw * .02));
    ctx.drawImage(im, 0, 0, cut, sh, x, y, cut * s, sh * s);
    ctx.drawImage(im, cut, 0, mid, sh, x + cut * s, y, mid * s + COIN_EXTRA, sh * s);
    ctx.drawImage(im, cut + mid, 0, sw - cut - mid, sh, x + (cut + mid) * s + COIN_EXTRA, y, (sw - cut - mid) * s, sh * s);
  }
  function drawBagBadge() {
    const b = HUD.bag;
    if (CCBag.count()) {
      const pulse = 1 + .12 * Math.sin(G.T * 6), cx = b.x + b.w - 8, cy = b.y + 12;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(pulse, pulse);
      ctx.fillStyle = '#12082b'; ctx.beginPath(); ctx.arc(0, 0, 25, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ff4d6a'; ctx.beginPath(); ctx.arc(0, 0, 21, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = "22px 'Press Start 2P', monospace"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(CCBag.count(), 2, 2); ctx.restore();
    }
    if (toast.t > 0 && G.state !== 'dead') {
      ctx.save(); ctx.globalAlpha = clamp(toast.t, 0, 1); ctx.textAlign = 'center';
      ctx.font = "22px 'Press Start 2P', monospace"; const w = ctx.measureText(toast.text).width + 60;
      ctx.fillStyle = 'rgba(14,6,36,.88)'; ctx.fillRect(W / 2 - w / 2, 880, w, 60); ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 4; ctx.strokeRect(W / 2 - w / 2, 880, w, 60);
      ctx.fillStyle = '#ffd24a'; ctx.fillText(toast.text, W / 2, 919); ctx.restore();
    }
  }
  function drawWaveUI() {
    const defs = WAVES[G.area], s = WS[G.area]; if (!defs || !s || G.state === 'dead') return;
    ctx.save(); ctx.textAlign = 'center';
    if (s.phase === 'active') {
      const left = Game.enemies.length + s.queue.length;
      ctx.fillStyle = 'rgba(14,6,36,.85)'; ctx.fillRect(W / 2 - 200, 24, 400, 76); ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 4; ctx.strokeRect(W / 2 - 200, 24, 400, 76);
      ctx.fillStyle = '#ffd24a'; ctx.font = "24px 'Press Start 2P', monospace"; ctx.fillText('WAVE ' + (s.idx + 1) + '/' + defs.length, W / 2, 60);
      ctx.fillStyle = '#d8c8ff'; ctx.font = "16px 'Press Start 2P', monospace"; ctx.fillText('ENEMIES LEFT: ' + left, W / 2, 86);
    }
    if (wb.t > 0) {
      const k = clamp(wb.t, 0, 1), pop = 1 + Math.max(0, wb.t - 2) * .6;
      ctx.globalAlpha = k; ctx.translate(W / 2, H * .36); ctx.scale(pop, pop);
      ctx.fillStyle = '#000'; ctx.font = "84px 'Press Start 2P', monospace"; ctx.fillText(wb.text, 5, 5);
      ctx.fillStyle = '#ffd24a'; ctx.fillText(wb.text, 0, 0);
      ctx.fillStyle = '#d8c8ff'; ctx.font = "28px 'Press Start 2P', monospace"; ctx.fillText(wb.sub, 0, 64);
    }
    ctx.restore();
  }
 
  /* ---------------- update ---------------- */
  function update(dt) {
    G.T += dt;
    if (G.endWait > 0) { G.endWait -= dt; if (G.endWait <= 0 && G.state === 'play') startEnding(); }
    if (G.state === 'spawn') {                                      // king steps out of the portal
      G.spawnT += dt; const k = clamp(G.spawnT / 1.1, 0, 1);
      P.alpha = k; P.scale = .55 + .45 * k;
      if (G.spawnT > 1.1) { G.state = 'play'; P.alpha = 1; P.scale = 1; }
    }
    if (G.state === 'dead') {
      G.deadT += dt; P.vx *= .9;
      P.alpha = G.deadT < .95 ? 1 : Math.max(0, 1 - (G.deadT - .95) / .55);            // lies on the floor, then fades away
      if (!G.deadBurst && G.deadT > .7) { G.deadBurst = true; burst(P.x, P.y - 60, 26, ['#ffe9a8', '#ffffff', '#ff9ab0', '#c9b6ff'], 300); }
    }
    if (G.state === 'done') { G.doneT += dt; if (G.doneT > 3.5 && !G.leaving) { G.leaving = true; location.href = 'overworld.html'; } }
    updatePlayer(dt);
    if (ATK.cool > 0) ATK.cool -= dt;
    if (ATK.cur) updateAtk(dt);
    for (let i = FX.length - 1; i >= 0; i--) { FX[i].t += dt; if (FX[i].t > FX[i].dur) FX.splice(i, 1); }
    if (G.state === 'play') { for (const e of Game.enemies.slice()) updateEnemy(e, dt); updateWaves(dt); }
    updateItems(dt);
    if (G.state === 'play' && !CCBag.isOpen() && !waveLocked() && !Game.enemies.length && CCBag.solved() < CCBag.need && !items.some(it => !it.coin)) {
      dropScroll(P.x + 140, P.y - 130); toast.t = 2.6; toast.text = 'A NEW SCROLL FELL! SOLVE IT (' + CCBag.solved() + '/' + CCBag.need + ')';   // too many scrolls were lost: a spare one appears
    }
    for (let i = corpses.length - 1; i >= 0; i--) { corpses[i].t += dt; if (corpses[i].t > .7) corpses.splice(i, 1); }
    for (let i = chips.length - 1; i >= 0; i--) { const c = chips[i]; c.life += dt; c.vy += 1500 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.vr * dt; if (c.life > c.max) chips.splice(i, 1); }
    wb.t = Math.max(0, wb.t - dt); toast.t = Math.max(0, toast.t - dt);
 
    P.x = Math.max(P.hw, P.x);                                          // the level's left edge is a wall
    if (G.state !== 'play') P.x = Math.min(WORLD_W - P.hw, P.x);
    if (G.state === 'play') {
      const inFall = P.x + P.hw > FALL.x && P.x - P.hw < FALL.x + FALL.w && P.y > FALL.y && P.y - P.h < FALL.y + FALL.h;
      if (inFall) {
        const why = exitBlock();
        if (why) {                                                      // the exit stays shut until the wave is done and every scroll is solved
          P.x = FALL.x - P.hw; if (P.vx > 0) P.vx = 0;
          if (toast.t < .5) { toast.t = 2.2; toast.text = why; sfx.wrong(); }
        } else { G.state = 'done'; G.doneT = 0; sfx.clear(); markCleared(LEVEL_ID); showVictoryScreen(); }   // portal = level finished
      }
    }
    camX += (camTarget() - camX) * Math.min(1, dt * 6);                  // camera follows the king smoothly
 
    G.shake = Math.max(0, G.shake - dt); G.flash = Math.max(0, G.flash - dt * 1.8);
    G.fadeT = Math.max(0, G.fadeT - dt * 1.5); G.bannerT = Math.max(0, G.bannerT - dt);
    for (let i = 0; i < pop.length; i++) pop[i] = Math.max(0, pop[i] - dt * 2.2);
 
    for (let i = dusts.length - 1; i >= 0; i--) { const d = dusts[i]; d.life += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 60 * dt; if (d.life > d.max) dusts.splice(i, 1); }
    for (const a of ash) { a.y += a.vy * dt; a.x += (a.vx + Math.sin(G.T * .8 + a.p) * 12) * dt; if (a.y > H + 6) { a.y = -6; a.x = rnd(0, W); } if (a.x < -6) a.x = W + 6; }
    updateBolts(dt);
    if (UNDER) updateUnder(dt);
    mapAngle += (angDiff((P.face > 0 ? 1 : -1) * Math.PI / 2, mapAngle)) * Math.min(1, dt * 12);
  }
  const angDiff = (t, c) => { let d = (t - c) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
 
  /* ---------------- UNDERWATER look (Sunken Ruins, or any level with underwater:true) ----------------
     Light rays from the surface, slow caustic ripples, a deeper blue toward the bottom,
     rising bubbles and drifting marine snow. Only on underwater levels. */
  const UNDER = !!(L.underwater || LEVEL_ID === 'teal');
  const UW = { t: 0, bubbles: [], snow: [] };
  function newBubble(init) { return { x: rnd(0, W), y: init ? rnd(0, H) : H + rnd(10, 80), r: rnd(3, 9), vy: rnd(40, 95), p: rnd(0, TAU) }; }
  if (UNDER) {
    for (let i = 0; i < 36; i++) UW.bubbles.push(newBubble(true));
    for (let i = 0; i < 60; i++) UW.snow.push({ x: rnd(0, W), y: rnd(0, H), vy: rnd(8, 20), vx: rnd(-6, 6), r: rnd(1, 2.2), p: rnd(0, TAU) });
  }
  function updateUnder(dt) {
    UW.t += dt;
    for (const b of UW.bubbles) { b.y -= b.vy * dt; b.x += Math.sin(UW.t * 2 + b.p) * 18 * dt; if (b.y < -20) Object.assign(b, newBubble(false)); }
    for (const s of UW.snow) {
      s.y += s.vy * dt; s.x += (s.vx + Math.sin(UW.t * .7 + s.p) * 10) * dt;
      if (s.y > H + 6) { s.y = -6; s.x = rnd(0, W); }
      if (s.x < -6) s.x = W + 6; if (s.x > W + 6) s.x = -6;
    }
  }
  /* depth tint for the whole level (world-wide, so it scrolls with the map) */
  const DEPTH = (() => {
    const c = document.createElement('canvas'); c.width = WORLD_W; c.height = H; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(0,70,130,0.00)'); g.addColorStop(.45, 'rgba(0,50,110,0.14)');
    g.addColorStop(.8, 'rgba(0,25,70,0.32)'); g.addColorStop(1, 'rgba(0,12,45,0.55)');
    x.fillStyle = g; x.fillRect(0, 0, WORLD_W, H); return c;
  })();
  function drawUnderBack() {                                          // inside the camera: tint, rays, caustics
    ctx.drawImage(DEPTH, 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {                                     // sun rays from the surface
      const x0 = ((i * 430 + 150 + Math.sin(UW.t * .3 + i) * 40) % WORLD_W + WORLD_W) % WORLD_W;
      const g = ctx.createLinearGradient(0, 0, 0, H * .85);
      g.addColorStop(0, 'rgba(190,240,255,0.22)'); g.addColorStop(1, 'rgba(190,240,255,0)');
      ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(x0, 0); ctx.lineTo(x0 + 110, 0); ctx.lineTo(x0 + 330, H * .85); ctx.lineTo(x0 - 90, H * .85); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(170,235,255,0.10)'; ctx.lineWidth = 6;                // caustic ripples
    for (let k = 0; k < 6; k++) {
      ctx.beginPath();
      for (let x = 0; x <= WORLD_W; x += 40) {
        const y = 90 + k * 55 + Math.sin(x * .012 + UW.t * 1.2 + k) * 14 + Math.sin(x * .03 - UW.t * .8 + k * 2) * 6;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  function drawUnderFront() {                                         // screen space: bubbles + marine snow
    ctx.save();
    ctx.fillStyle = 'rgba(200,240,255,0.5)';
    for (const s of UW.snow) { ctx.globalAlpha = .35 + .25 * Math.sin(UW.t * 2 + s.p); ctx.fillRect(s.x, s.y, s.r * 1.6, s.r * 1.6); }
    ctx.globalAlpha = 1;
    for (const b of UW.bubbles) {
      ctx.strokeStyle = 'rgba(210,245,255,0.75)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(b.x - b.r * .35, b.y - b.r * .35, b.r * .28, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* ---------------- BOSS (NECROMANCER) + story + magic bolts ---------------- */
  const STORY = L.story || [];
  /* ---------------- FINAL ENDING (after the final boss falls) ---------------- */
  const ENDING = L.ending || [];
  const ENDING_WORLD = new Image(); ENDING_WORLD.src = 'assets/world.jpg';   // the whole kingdom, restored
  function drawEndingBg(p, a) {                                     // 'map' = this level's picture, 'world' = the kingdom
    ctx.globalAlpha = a; ctx.fillStyle = '#03010a'; ctx.fillRect(0, 0, W, H);
    const img = p.bg === 'world' ? (ENDING_WORLD.naturalWidth ? ENDING_WORLD : null) : MAP_IMG;
    if (img) {                                                      // cover the screen, keep the proportions
      const s = Math.max(W / img.width, H / img.height), dw = img.width * s, dh = img.height * s;
      ctx.globalAlpha = a * .6; ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    }
    const g = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 1300);
    g.addColorStop(0, 'rgba(3,1,10,.25)'); g.addColorStop(1, 'rgba(3,1,10,.88)');
    ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function startEnding() {
    G.endWait = 0; if (!ENDING.length) return;
    markCleared(LEVEL_ID);                                            // the final boss is defeated = the level is finished
    Game.enemies.forEach(e => burst(e.cx, e.fy - e.D.hit * .5, 12, WATER, 220));   // the rest of the dark army fades into shadow
    Game.enemies.length = 0;
    G.ending = { i: 0, t: 0 }; sfx.clear();
  }
  function advanceEnding() {
    if (!G.ending) return;
    if (++G.ending.i >= ENDING.length) { G.ending = null; G.leaving = true; showVictoryScreen(); return; }
    G.ending.t = 0; sfx.area();
  }
  function drawEnding() {
    const p = ENDING[G.ending.i]; if (!p) return;
    const last = G.ending.i === ENDING.length - 1;
    const a = clamp(G.ending.t / .8, 0, 1), blink = Math.floor(G.T * 2) % 2 === 0;
    ctx.save();
    drawEndingBg(p, a);
    ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (last) {                                                       // "THE END."
      ctx.fillStyle = '#ffd24a'; ctx.font = "120px 'Press Start 2P', monospace";
      ctx.shadowColor = '#ffb400'; ctx.shadowBlur = 40; ctx.fillText(p.title, W / 2, H / 2 - 40); ctx.shadowBlur = 0;
      if (blink) { ctx.fillStyle = '#d8c8ff'; ctx.font = "20px 'Press Start 2P', monospace"; ctx.fillText('CLICK / ENTER  >>  BACK TO THE OVERWORLD', W / 2, H / 2 + 120); }
    } else {
      const px = 220, py = 300, pw = W - 440, ph = 480;
      ctx.fillStyle = 'rgba(14,6,36,.96)'; ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 6; ctx.strokeRect(px, py, pw, ph);
      ctx.fillStyle = '#ffd24a'; ctx.font = "38px 'Press Start 2P', monospace"; ctx.fillText(p.title, W / 2, py + 70);
      ctx.font = "26px 'Press Start 2P', monospace"; ctx.fillStyle = '#e8dcff';
      const lines = wrapText(p.text, pw - 160);
      const startY = py + 250 - (lines.length - 1) * 22;
      lines.forEach((l, i) => ctx.fillText(l, W / 2, startY + i * 44));
      if (blink) { ctx.fillStyle = '#ffd24a'; ctx.font = "20px 'Press Start 2P', monospace"; ctx.fillText('CLICK / ENTER  >>', W / 2, py + ph - 40); }
      ctx.fillStyle = '#8fa0c8'; ctx.font = "16px 'Press Start 2P', monospace"; ctx.textAlign = 'right';
      ctx.fillText((G.ending.i + 1) + ' / ' + ENDING.length, px + pw - 30, py + 30);
    }
    ctx.restore();
  }
  function advanceStory() {
    if (!G.story) return;
    if (++G.story.i >= STORY.length) G.story = null;
    sfx.area();
  }
  function wrapText(text, maxW) {
    const words = text.split(' '), lines = []; let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }
  let BOSS_SIL = null;                                              // dark silhouette of the boss, built once
  function drawStory() {
    const p = STORY[G.story.i]; if (!p) return;
    const k = (G.story.i + 1) / STORY.length;                      // 0.2 -> 1: the boss gets clearer with every panel
    ctx.save();
    ctx.fillStyle = '#04020e'; ctx.fillRect(0, 0, W, H);
    const im = IMG.boss_walk_strip;
    if (im) {
      if (!BOSS_SIL) {
        const fw = im.width / 6, c = document.createElement('canvas'); c.width = fw; c.height = im.height;
        const x = c.getContext('2d'); x.drawImage(im, 0, 0, fw, im.height, 0, 0, fw, im.height);
        x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#3a1a66'; x.fillRect(0, 0, fw, im.height);
        BOSS_SIL = c;
      }
      const dh = 340, dw = BOSS_SIL.width * dh / BOSS_SIL.height;
      ctx.globalAlpha = .12 + .88 * k;
      ctx.shadowColor = '#8a5cff'; ctx.shadowBlur = 40 * k;
      ctx.drawImage(BOSS_SIL, W / 2 - dw / 2, 600 - dh, dw, dh);
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
    /* text panel at the bottom */
    const px = 220, py = 640, pw = W - 440, ph = 360;
    ctx.fillStyle = 'rgba(14,6,36,.96)'; ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 6; ctx.strokeRect(px, py, pw, ph);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd24a'; ctx.font = "38px 'Press Start 2P', monospace"; ctx.fillText(p.title, W / 2, py + 62);
    ctx.font = "26px 'Press Start 2P', monospace"; ctx.fillStyle = '#e8dcff'; ctx.textAlign = 'left';
    const lines = wrapText(p.text, pw - 120);
    const startY = py + 180 - (lines.length - 1) * 22;
    lines.forEach((l, i) => { const w = ctx.measureText(l).width; ctx.fillText(l, W / 2 - w / 2, startY + i * 44); });
    ctx.textAlign = 'center';
    if (Math.floor(G.T * 2) % 2 === 0) { ctx.fillStyle = '#ffd24a'; ctx.font = "20px 'Press Start 2P', monospace"; ctx.fillText('CLICK / ENTER  >>', W / 2, py + 325); }
    ctx.fillStyle = '#8fa0c8'; ctx.font = "16px 'Press Start 2P', monospace";
    ctx.fillText((G.story.i + 1) + ' / ' + STORY.length, px + pw - 60, py + 30);
    ctx.restore();
  }
  function bossThink(e, dt, dx, adx, want) {                       // boss walks in, casts bolts, then slams when close
    e.face = want;
    e.bcd = (e.bcd === undefined ? 1.6 : e.bcd) - dt;
    const enraged = e.hp <= e.D.hp * .5;                           // below half HP = faster and casts more often
    let tx = 0;
    if (adx > 150) tx = want * e.D.speed * (enraged ? 1.3 : 1);
    if (e.bcd <= 0 && adx < 1100) { e.atk = .7; e.hitDone = false; e.fired = false; e.bcd = enraged ? 1.6 : 2.4; }
    return tx;
  }
  const BOLTS = [];
  function spawnBolt(e) {
    const ox = e.cx + e.face * 90, oy = e.fy - 170;
    const tx = P.x, ty = P.y - 75;
    const dxs = tx - ox, dys = ty - oy, len = Math.hypot(dxs, dys) || 1, sp = 560;
    BOLTS.push({ x: ox, y: oy, vx: dxs / len * sp, vy: dys / len * sp, t: 0 });
    sfx.hit(1); burst(ox, oy, 12, ['#d9b8ff', '#ffffff', '#8a5cff'], 200);
  }
  function updateBolts(dt) {
    for (let i = BOLTS.length - 1; i >= 0; i--) {
      const b = BOLTS[i]; b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (G.state === 'play' && Math.abs(b.x - P.x) < P.hw + 18 && Math.abs(b.y - (P.y - 75)) < 90) {
        BOLTS.splice(i, 1); burst(b.x, b.y, 14, ['#d9b8ff', '#8a5cff'], 240); Game.damage(.5, b.x); continue;
      }
      if (b.t > 3 || b.x < -80 || b.x > WORLD_W + 80 || b.y > H + 80 || b.y < -80) BOLTS.splice(i, 1);
    }
  }
  function drawBolts() {
    for (const b of BOLTS) {
      const g = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, 44);
      g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.35, 'rgba(180,120,255,.8)'); g.addColorStop(1, 'rgba(110,60,220,0)');
      ctx.fillStyle = g; ctx.fillRect(b.x - 44, b.y - 44, 88, 88);
    }
  }
  function drawBossBar() {
    const boss = Game.enemies.find(en => en.type === 'boss' && !en.dead);
    if (!boss || G.state === 'dead') return;
    const bw = 900, x = W / 2 - bw / 2, y = 112, k = clamp(boss.hp / boss.D.hp, 0, 1);
    ctx.save();
    ctx.fillStyle = 'rgba(14,6,36,.9)'; ctx.fillRect(x - 6, y - 36, bw + 12, 62);
    ctx.strokeStyle = '#8a5cff'; ctx.lineWidth = 4; ctx.strokeRect(x - 6, y - 36, bw + 12, 62);
    ctx.fillStyle = '#ffd24a'; ctx.font = "20px 'Press Start 2P', monospace"; ctx.textAlign = 'center';
    ctx.fillText('NECROMANCER', W / 2, y - 14);
    ctx.fillStyle = '#2a0f3a'; ctx.fillRect(x, y, bw, 16);
    ctx.fillStyle = k > .5 ? '#b57cff' : '#ff4d6a'; ctx.fillRect(x, y, bw * k, 16);
    ctx.restore();
  }

  /* ---------------- drawing: world ---------------- */
  function drawBackground() {                                          // the whole picture, one piece
    if (MAP_IMG) ctx.drawImage(MAP_IMG, 0, 0, WORLD_W, H);
    else { ctx.fillStyle = '#2a1a3c'; ctx.fillRect(0, 0, WORLD_W, H); }
  }
  const ATK_CW = 260, ATK_CH = 200, ATK_FEET = 190;          // king-atk.png cells (feet on row 190)
  const RUN_CW = 205, RUN_CH = 177, RUN_FEET = 173;          // king-ow.png cells (feet on row 173)
  const ATK_FRAMES = { 1: [0, 1, 2, 3], 3: [4, 5, 6], 2: [7, 8, 9, 10] };   // Z slash, C slam, X dash (cells in king-atk.png)
  /* DEATH ANIMATION: the king flashes white, is thrown back, falls over backwards onto the floor, then his soul floats up */
  const TINT = document.createElement('canvas'); TINT.width = 260; TINT.height = 200; const tctx = TINT.getContext('2d');
  const easeOut = k => 1 - (1 - k) * (1 - k);
  function drawSouls() {
    const t = G.deadT - .45; if (t <= 0 || t > 1.5) return;
    const a = clamp(t / .2, 0, 1) * clamp(1 - (t - .7) / .8, 0, 1);
    for (let i = 0; i < 3; i++) {
      const x = P.x + Math.sin(G.T * 5 + i * 2.1) * (14 + i * 7), y = P.y - 70 - t * (130 + i * 30) - i * 18, r = 26 - i * 5;
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${.95 * a})`); g.addColorStop(.4, `rgba(255,226,140,${.55 * a})`); g.addColorStop(1, 'rgba(255,226,140,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  function drawPlayer() {
    const DEAD = G.state === 'dead';
    if (DEAD) drawSouls();
    const AT = DEAD ? null : ATK.cur;
    const img = AT ? IMG['king-atk'] : IMG['king-ow']; if (!img || P.alpha <= 0 || G.fadeT > .5) return;
    const S = 1.05 * P.scale, flicker = P.invuln > 0 && G.state !== 'dead' && Math.floor(G.T * 18) % 2 === 0;
    let floor = 1e9; for (const s of SOLIDS) if (overlapX(s) && s.y + FOOT >= P.y - 1) floor = Math.min(floor, s.y + FOOT);
    if (floor > 5000) floor = P.y;
    const hgt = clamp((floor - P.y) / 300, 0, 1);
    ctx.save(); ctx.globalAlpha = P.alpha * .35 * (1 - hgt * .6);
    ctx.fillStyle = '#05020d'; ctx.beginPath(); ctx.ellipse(P.x, floor - 2, 34 * (1 - hgt * .4), 7, 0, 0, TAU); ctx.fill(); ctx.restore();
 
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = P.alpha * (flicker ? .35 : 1);
    const bob = !AT && !DEAD && P.onGround && Math.abs(P.vx) < 40 ? Math.sin(G.T * 3) * 1.2 : 0;
    ctx.translate(P.x, P.y + bob);
    if (DEAD) { const k = easeOut(clamp(G.deadT / .75, 0, 1)); ctx.translate(0, -k * 34 * S); ctx.rotate(-P.face * k * Math.PI / 2); }   // falls over backwards
    ctx.scale(P.face * S, S);
    let cw = RUN_CW, ch = RUN_CH, feet = RUN_FEET, cell = 2;     // cell 2 = standing side pose
    if (AT) { const fr = ATK_FRAMES[AT.n]; cell = fr[Math.min(fr.length - 1, Math.floor(AT.t / AT.dur * fr.length))]; cw = ATK_CW; ch = ATK_CH; feet = ATK_FEET; }
    else if (P.onGround && Math.abs(P.vx) > 40) cell = 2 + Math.floor(G.T * 10) % 6;   // running: cells 2..7
    if (DEAD && G.deadT < .45 && Math.floor(G.deadT * 14) % 2 === 0) {                     // white hit flash
      tctx.clearRect(0, 0, 260, 200); tctx.globalCompositeOperation = 'source-over';
      tctx.drawImage(img, cell * cw, 0, cw, ch, 0, 0, cw, ch);
      tctx.globalCompositeOperation = 'source-atop'; tctx.fillStyle = '#fff'; tctx.fillRect(0, 0, cw, ch); tctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(TINT, 0, 0, cw, ch, -cw / 2, -feet, cw, ch);
    } else ctx.drawImage(img, cell * cw, 0, cw, ch, -cw / 2, -feet, cw, ch);
    ctx.restore();
  }
  function drawDust() {
    for (const d of dusts) { const k = d.life / d.max; ctx.fillStyle = `rgba(190,175,225,${.5 * (1 - k)})`; ctx.beginPath(); ctx.arc(d.x, d.y, d.r * (1 + k), 0, TAU); ctx.fill(); }
  }
  function drawAsh() {
    ctx.save(); ctx.fillStyle = '#ffd9b0';
    for (const a of ash) { ctx.globalAlpha = a.a * (.6 + .4 * Math.sin(G.T * 2 + a.p)); ctx.fillRect(a.x, a.y, a.r, a.r); }
    ctx.restore();
  }
 
  /* ---------------- drawing: attacks ---------------- */
  function drawAtk() {
    for (const f of FX) {                                     // slam shockwave ring
      const k = f.t / f.dur, r = 40 + k * 340;
      ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#ffd9a0'; ctx.lineWidth = 10 * (1 - k) + 2;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, r, r * .3, 0, 0, TAU); ctx.stroke(); ctx.restore();
    }
  }
 
  /* ---------------- drawing: HUD ---------------- */
  const hov = { gear: 0, gearOn: false };
  let coinPop = 0;
  const COIN_TEXT = { x: .5, y: .5 };                                   // where the number sits inside the coin picture (0-1)
  function drawHUD() {
    const hs = HUD.health;
    IMG.hud_health && ctx.drawImage(IMG.hud_health, hs.x, hs.y);
    for (let i = 0; i < HUD.maxHearts; i++) {
      if (i >= P.maxHp) continue;
      const frac = Math.min(1, Math.max(0, P.hp - i)), base = IMG.heart_empty || IMG.heart_full;   // 0 = empty, 1 = full, between = partly drained
      if (!base) continue;
      let sc = 1 + pop[i] * .45; if (frac > 0 && P.hp <= 1 && i === 0) sc += .09 * Math.max(0, Math.sin(G.T * 7));  // last heart beats
      const cx = hs.x + HUD.slotX - HUD.pad + base.width / 2 + i * HUD.slotPitch, cy = hs.y + HUD.slotY - HUD.pad + base.height / 2;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
      if (IMG.heart_empty) ctx.drawImage(IMG.heart_empty, -base.width / 2, -base.height / 2);
      if (frac > 0 && IMG.heart_full) {
        ctx.beginPath(); ctx.rect(-base.width / 2, -base.height / 2, base.width * frac, base.height); ctx.clip();
        ctx.drawImage(IMG.heart_full, -base.width / 2, -base.height / 2);
      }
      ctx.restore();
    }
    const COIN_W = 200, coinIm = IMG.hud_coin, coinS = coinIm ? COIN_W / coinIm.width : 1;   // coin HUD width on screen (px)
    coinIm && drawCoinPlate(coinIm, HUD.coin.x, HUD.coin.y, coinS);
    {                                                                   // scroll counter beside the coins: [scroll] 0/3
      const sIm = IMG.scroll_icon || IMG.hud_solved, coinW = coinIm ? coinIm.width * coinS : 130, coinH = coinIm ? coinIm.height * coinS : 61;
      const iH = 64, iS = sIm ? iH / sIm.height : 1, iW = sIm ? sIm.width * iS : 0;   // scroll icon height on screen = 64 px (assets/sprites/scroll_icon.png)
      const ix = HUD.coin.x + 6, iy = HUD.coin.y + coinH + 10;     // scroll counter sits below the coin
      if (sIm) ctx.drawImage(sIm, ix, iy, iW, iH);
      ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = "26px 'Press Start 2P', monospace";
      ctx.lineWidth = 6; ctx.strokeStyle = '#12082b'; ctx.fillStyle = '#fff';
      const txt = CCBag.solved() + '/' + CCBag.need, tx = ix + iW + 10, ty = iy + iH / 2;
      ctx.strokeText(txt, tx, ty); ctx.fillText(txt, tx, ty); ctx.restore();
    }
    {                                                                    // coin counter (move it with COIN_TEXT)
      const cw = coinIm ? coinIm.width * coinS : 260, ch = coinIm ? coinIm.height * coinS : 90;
      coinPop = Math.max(0, coinPop - .06);
      ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = `${Math.round(30 * (1 + coinPop * .3))}px 'Press Start 2P', monospace`;
      ctx.lineWidth = 6; ctx.strokeStyle = '#12082b'; ctx.fillStyle = '#ffd24a';
      const tx = HUD.coin.x + cw * COIN_TEXT.x, ty = HUD.coin.y + ch * COIN_TEXT.y;
      if (coins > 0) { ctx.strokeText(coins, tx, ty); ctx.fillText(coins, tx, ty); }   // at 0 the "0" already printed on hud_coin.png shows
      ctx.restore();
    }
    if (IMG.hud_gear) {
      const g = HUD.gear; hov.gear += ((hov.gearOn ? 1 : 0) - hov.gear) * .25;
      ctx.save(); ctx.translate(g.x + g.w / 2, g.y + g.h / 2); ctx.rotate(hov.gear * G.T * .8); ctx.scale(1 + hov.gear * .1, 1 + hov.gear * .1);
      ctx.drawImage(IMG.hud_gear, -g.w / 2, -g.h / 2); ctx.restore();
    }
    if (IMG.inventory_bag) {                                             // inventory bag under the settings gear
      const b = HUD.bag;
      ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.drawImage(IMG.inventory_bag, -b.w / 2, -b.h / 2, b.w, b.h); ctx.restore();
    }
  }
  function drawOverlay() {
    if (G.flash > 0) {
      const g = ctx.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 1100); g.addColorStop(0, 'rgba(255,30,60,0)'); g.addColorStop(1, `rgba(255,30,60,${G.flash * .55})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    if (G.state === 'dead') {                                                           // dying: the screen darkens, black bars slide in
      const k = clamp(G.deadT / 1.2, 0, 1);
      ctx.fillStyle = `rgba(25,0,12,${.5 * k})`; ctx.fillRect(0, 0, W, H);
      const g = ctx.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 1100); g.addColorStop(0, 'rgba(120,0,20,0)'); g.addColorStop(1, `rgba(120,0,20,${.6 * k})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, 110 * k); ctx.fillRect(0, H - 110 * k, W, 110 * k);
    }
    if (G.bannerT > 0 && G.state !== 'dead') {                                          // area title
      ctx.save(); ctx.globalAlpha = clamp(G.bannerT, 0, 1); ctx.textAlign = 'center';
      ctx.font = "34px 'Press Start 2P', monospace"; const w = ctx.measureText(G.bannerText).width + 80;
      ctx.fillStyle = 'rgba(14,6,36,.85)'; ctx.fillRect(W / 2 - w / 2, 150, w, 86);
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 4; ctx.strokeRect(W / 2 - w / 2, 150, w, 86);
      ctx.fillStyle = '#ffd24a'; ctx.fillText(G.bannerText, W / 2, 205); ctx.restore();
    }
    if (G.state === 'done') {
      const k = clamp(G.doneT / 1, 0, 1);
      ctx.save(); ctx.globalAlpha = k; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(8,3,20,.55)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffd24a'; ctx.font = "64px 'Press Start 2P', monospace"; ctx.fillText(LEVEL_TITLE + ' CLEAR!', W / 2, H / 2 - 20);
      ctx.fillStyle = '#d8c8ff'; ctx.font = "24px 'Press Start 2P', monospace"; ctx.fillText('RETURNING TO THE OVERWORLD...', W / 2, H / 2 + 60);
      ctx.restore();
    }
    if (G.story) drawStory();
    if (G.fadeT > 0) { ctx.fillStyle = `rgba(0,0,0,${G.fadeT})`; ctx.fillRect(0, 0, W, H); }
    if (G.state === 'dead') {                                         // GAME OVER picture fades in
      const k = clamp((G.deadT - DEAD_SHOW) / .8, 0, 1);
      ctx.save(); ctx.globalAlpha = k;
      if (IMG_OVER) ctx.drawImage(IMG_OVER, 0, 0, W, H); else { ctx.fillStyle = '#080314'; ctx.fillRect(0, 0, W, H); }
      ctx.restore();
    }
  }
 
  /* scanlines are drawn once, then laid over the picture every frame */
  const SCAN = (() => {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.fillStyle = 'rgba(0,0,0,.35)'; for (let y = 0; y < H; y += 4) x.fillRect(0, y, W, 2); return c;
  })();
  function drawGameOver() {                                            // the GAME OVER picture with a "no signal" look
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const drop = Math.random() < .08;                                  // every now and then the signal drops out
    ctx.save(); ctx.globalAlpha = drop ? rnd(.15, .5) : 1;
    if (IMG_OVER) {
      ctx.drawImage(IMG_OVER, 0, 0, W, H);
      if (Math.random() < .4) {                                        // tear a few horizontal bands sideways
        for (let i = 0, n = 2 + (Math.random() * 4 | 0); i < n; i++) {
          const sy = rnd(0, H - 50) | 0, sh = rnd(6, 45) | 0, dx = rnd(-70, 70) | 0;
          ctx.drawImage(IMG_OVER, 0, sy, W, sh, dx, sy, W, sh);
        }
      }
    } else { ctx.fillStyle = '#080314'; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
    ctx.drawImage(SCAN, 0, 0);                                         // scanlines
    ctx.fillStyle = 'rgba(255,255,255,.28)';                           // a few static specks
    for (let i = 0; i < 70; i++) ctx.fillRect(rnd(0, W) | 0, rnd(0, H) | 0, 2, 2);
    if (hovOver) {                                                     // glow on the button under the mouse
      const g = hovOver === 'yes' ? OVER_YES : OVER_NO, p = .5 + .5 * Math.sin(G.T * 8);
      ctx.save(); ctx.fillStyle = `rgba(255,210,120,${.12 + .1 * p})`; ctx.fillRect(g.x, g.y, g.w, g.h);
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 4; ctx.strokeRect(g.x, g.y, g.w, g.h); ctx.restore();
    }
  }
 
  /* ---------------- frame ---------------- */
  function draw() {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);
    if (G.state === 'dead' && G.deadT > DEAD_READY) { drawGameOver(); return; }   // steady picture, nothing moves behind it
    ctx.save();
    if (G.shake > 0 && G.state !== 'dead') ctx.translate(rnd(-1, 1) * G.shake * 28, rnd(-1, 1) * G.shake * 28);
    ctx.save(); ctx.translate(-Math.round(camX), 0);
    drawBackground();
    if (UNDER) drawUnderBack();
    drawWorldObjects();
    drawPlayer();
    drawChips();
    drawAtk();
    drawDust();
    ctx.restore();
    drawAsh();
    ctx.restore();
    if (UNDER) drawUnderFront();
    ctx.drawImage(vig, 0, 0, W, H);
    if (G.state !== 'dead') { drawHUD(); drawBagBadge(); }     // HUD disappears the moment the king dies
    if (touchRoot) touchRoot.style.display = G.state === 'dead' ? 'none' : '';   // phone buttons hide too, come back on restart
    drawBossBar();
    drawWaveUI();
    drawOverlay();
    if (G.ending) drawEnding();
  }
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.033, (now - last) / 1000); last = now;
    if (G.ending && !G.paused) G.ending.t += dt;
    if (!G.paused && !CCBag.isOpen() && !G.story && !G.ending) update(dt);
    draw();
    requestAnimationFrame(frame);
  }
 
  /* ---------------- pause / restart / pointer ---------------- */
  addEventListener('cc:pause', () => { G.paused = true; });
  addEventListener('cc:resume', () => { G.paused = false; last = performance.now(); });
  addEventListener('cc:restart', e => { e.preventDefault(); Game.restart(); });
  const toDesign = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  let hovOver = null;                                              // 'yes' / 'no' while the mouse is on that button
  const OVER_YES = { x: 710, y: 930, w: 200, h: 80 }, OVER_NO = { x: 1040, y: 930, w: 160, h: 80 };   // YES / NO on the game over picture
  const inRect = (x, y, g) => x > g.x && x < g.x + g.w && y > g.y && y < g.y + g.h;
  const inBag = (x, y) => { const g = HUD.bag; return x > g.x && x < g.x + g.w && y > g.y && y < g.y + g.h; };
  const inGear = (x, y) => { const g = HUD.gear; return x > g.x && x < g.x + g.w && y > g.y && y < g.y + g.h; };
  cv.addEventListener('pointermove', e => {
    const [x, y] = toDesign(e); hov.gearOn = inGear(x, y);
    hovOver = G.state === 'dead' && G.deadT > DEAD_READY ? (inRect(x, y, OVER_YES) ? 'yes' : inRect(x, y, OVER_NO) ? 'no' : null) : null;
    cv.style.cursor = (hov.gearOn || inBag(x, y) || hovOver) ? 'pointer' : 'default';
  });
  cv.addEventListener('pointerdown', e => {
    if (G.ending) { advanceEnding(); return; }
    if (G.story) { advanceStory(); return; }
    const [x, y] = toDesign(e);
    if (inGear(x, y)) { CC.click(); window.CCPause && CCPause.toggle(); }
    else if (inBag(x, y) && !G.paused && (G.state === 'play' || G.state === 'spawn')) { CC.click(); CCBag.open(); }
    else if (G.state === 'dead' && G.deadT > DEAD_READY) {
      if (inRect(x, y, OVER_YES)) Game.restart();
      else if (inRect(x, y, OVER_NO)) { try { overSnd.pause(); overLoop.pause(); } catch (e) {} location.href = 'overworld.html'; }
    }
  });
 
  /* ---------------- touch controls (phones/tablets) ----------------
     Left: a joystick (drag left / right to walk).
     Right: SKILL 1 (top), SKILL 2 (left), SKILL 3 (right), JUMP (bottom). */
  let touchRoot = null;                                              // the on-screen buttons (HTML, not canvas)
  if (matchMedia('(pointer:coarse)').matches) {
    const css = document.createElement('style');
    css.textContent = `
      #ccTouch{position:fixed;inset:0;pointer-events:none;z-index:50;font-family:'Press Start 2P',monospace;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
      #ccTouch .ct-stick{position:absolute;left:max(3vw,env(safe-area-inset-left));bottom:max(3vh,env(safe-area-inset-bottom));
        width:clamp(120px,24vmin,200px);height:clamp(120px,24vmin,200px);border-radius:50%;box-sizing:border-box;
        background:radial-gradient(circle,rgba(20,10,50,.35) 55%,rgba(123,77,255,.22) 100%);
        border:3px solid rgba(255,210,74,.75);box-shadow:0 0 0 3px rgba(18,8,43,.6),0 0 18px rgba(123,77,255,.45);
        pointer-events:auto;touch-action:none}
      #ccTouch .ct-arrow{position:absolute;top:50%;transform:translateY(-50%);color:#ffd24a;opacity:.75;font-size:clamp(10px,2.2vmin,16px);pointer-events:none}
      #ccTouch .ct-knob{position:absolute;left:50%;top:50%;width:44%;height:44%;margin:-22% 0 0 -22%;box-sizing:border-box;border-radius:50%;
        background:radial-gradient(circle at 35% 30%,#c9b6ff,#7b4dff 60%,#3a0f7a);border:3px solid #ffd24a;box-shadow:0 4px 0 #1a0838;
        pointer-events:none}
      #ccTouch .ct-cluster{position:absolute;right:max(3vw,env(safe-area-inset-right));bottom:max(3vh,env(safe-area-inset-bottom));
        display:grid;grid-template-columns:repeat(3,auto);grid-template-rows:repeat(3,auto);gap:clamp(6px,1.4vmin,12px)}
      #ccTouch .ct-btn{display:flex;align-items:center;justify-content:center;text-align:center;line-height:1.5;
        width:clamp(64px,12vmin,104px);height:clamp(64px,12vmin,104px);box-sizing:border-box;padding:0;border-radius:50%;
        border:3px solid #ffd24a;background:rgba(20,10,50,.7);color:#fff;font:inherit;font-size:clamp(9px,1.8vmin,14px);
        box-shadow:0 5px 0 #1a0838,0 0 14px rgba(123,77,255,.5);pointer-events:auto;touch-action:none;-webkit-tap-highlight-color:transparent}
      #ccTouch .ct-btn.down{background:rgba(123,77,255,.85);transform:translateY(3px);box-shadow:0 2px 0 #1a0838}
      #ccTouch .ct-jump{background:rgba(255,210,74,.18);color:#ffd24a}`;
    document.head.appendChild(css);

    const root = document.createElement('div'); root.id = 'ccTouch'; touchRoot = root;
    root.innerHTML =
      '<div class="ct-stick">' +
        '<span class="ct-arrow" style="left:12%">&#9664;</span><span class="ct-arrow" style="right:12%">&#9654;</span>' +
        '<div class="ct-knob"></div>' +
      '</div>' +
      '<div class="ct-cluster">' +
        '<button class="ct-btn" data-k="a1" style="grid-row:1;grid-column:2">SKILL<br>1</button>' +
        '<button class="ct-btn" data-k="a2" style="grid-row:2;grid-column:1">SKILL<br>2</button>' +
        '<button class="ct-btn" data-k="a3" style="grid-row:2;grid-column:3">SKILL<br>3</button>' +
        '<button class="ct-btn ct-jump" data-k="jump" style="grid-row:3;grid-column:2">JUMP</button>' +
      '</div>';
    document.body.appendChild(root);

    /* joystick: drag the ring; far enough to the left / right = walk that way */
    const stick = root.querySelector('.ct-stick'), knob = root.querySelector('.ct-knob');
    let stickId = null;
    const moveStick = e => {
      const r = stick.getBoundingClientRect(), R = r.width / 2;
      const dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
      const d = Math.min(R * .55, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
      knob.style.transform = 'translate(' + Math.cos(a) * d + 'px,' + Math.sin(a) * d + 'px)';
      const nx = dx / R;
      held.left = nx < -.22; held.right = nx > .22;
    };
    const releaseStick = () => {
      stickId = null; held.left = held.right = false; knob.style.transform = '';
    };
    stick.addEventListener('pointerdown', e => { e.preventDefault(); stickId = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e); });
    stick.addEventListener('pointermove', e => { if (e.pointerId === stickId) { e.preventDefault(); moveStick(e); } });
    stick.addEventListener('pointerup', e => { if (e.pointerId === stickId) releaseStick(); });
    stick.addEventListener('pointercancel', e => { if (e.pointerId === stickId) releaseStick(); });

    /* skill + jump buttons */
    root.querySelectorAll('.ct-btn').forEach(b => {
      const k = b.dataset.k;
      const on = e => {
        e.preventDefault(); b.classList.add('down');
        if (k[0] === 'a') { startAtk(+k[1]); return; }
        held[k] = true; if (k === 'jump') jumpPressedAt = G.T;
      };
      const off = e => { e.preventDefault(); b.classList.remove('down'); if (k[0] !== 'a') held[k] = false; };
      b.addEventListener('pointerdown', on);
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('pointerleave', off);
    });
  }

  /* ---------------- public API ---------------- */
  const Game = window.Game = {
    player: P, state: G, enemies: [],
    get area() { return G.area; },
    get hp() { return P.hp; }, get maxHp() { return P.maxHp; },
    damage(n = 1, fromX) {
      if (G.state !== 'play' || P.invuln > 0 || G.paused) return;
      const before = P.hp; P.hp = Math.max(0, P.hp - n);
      for (let i = Math.floor(P.hp); i < Math.ceil(before); i++) if (i >= 0) pop[i] = 1;
      P.invuln = 1.2; G.shake = .25; G.flash = .6; P.vx = (fromX != null ? (Math.sign(P.x - fromX) || 1) : -P.face) * 380; P.vy = -520; P.onGround = false;
      saveHp(P.hp <= 0 ? HP_MAX : P.hp);
      if (P.hp <= 0) { G.state = 'dead'; G.deadT = 0; G.deadBurst = false; ATK.cur = null; G.shake = .5; G.flash = 1; sfx.dead(); } else sfx.hurt();
    },
    heal(n = 1) {
      if (G.state !== 'play' || P.hp >= P.maxHp) return;
      const before = P.hp; P.hp = Math.min(P.maxHp, P.hp + n); saveHp(P.hp);
      for (let i = Math.floor(before); i < Math.ceil(P.hp); i++) if (i >= 0) pop[i] = 1; sfx.heal();
    },
    restart() {
      Object.assign(P, { hp: P.maxHp, invuln: 0, alpha: 0, scale: .55, frame: 0, anim: 0 }); saveHp(P.maxHp);
      Object.assign(G, { state: 'spawn', spawnT: 0, deadT: 0, deadBurst: false, doneT: 0, shake: 0, flash: 0, bannerT: 0, endWait: 0, ending: null }); stopOver();
      pop.fill(0); dusts.length = 0; ATK.cur = null; ATK.cool = 0; FX.length = 0;
      Game.enemies.length = 0; corpses.length = 0; chips.length = 0; items.length = 0; WS = {}; wb.t = 0;
      CCBag.clear(); CCBag.resetSolved(); makeScrollPlan(); toast.t = 0; CCBag.close();
      placeKing(); G.fadeT = 1; G.bannerT = 0; sfx.spawn();
    }
  };
 
  function wrongPenalty() {                                          // a wrong answer takes a little health (no knockback)
    if (G.state !== 'play') return;
    const before = P.hp; P.hp = Math.max(0, P.hp - WRONG_DMG);
    for (let i = Math.floor(P.hp); i < Math.ceil(before); i++) if (i >= 0) pop[i] = 1;
    G.flash = .45; saveHp(P.hp);
    if (P.hp <= 0) { saveHp(HP_MAX); G.state = 'dead'; G.deadT = 0; G.deadBurst = false; ATK.cur = null; G.shake = .5; G.flash = 1; sfx.dead(); }
  }
  CCBag.setOptions({
    canOpen: () => (G.state === 'play' || G.state === 'spawn') && !G.paused,
    paused: () => G.paused,
    onSolved: first => {                                              // first try = +1 heart (if there is room)
      if (!first) return '';
      const had = P.hp < P.maxHp; Game.heal(1);
      return had ? ' +1 HEART' : ' (HEALTH ALREADY FULL)';
    },
    sfx: { right: () => sfx.right(), wrong: () => { sfx.wrong(); wrongPenalty(); } },
    usePotion: p => {                                                   // potions from the shop (bag.js)
      if (G.state !== 'play') return { ok: false, msg: 'WAIT UNTIL THE LEVEL STARTS.' };
      if (p.kind === 'health') {
        if (P.hp >= P.maxHp) return { ok: false, msg: 'HEALTH IS ALREADY FULL.' };
        Game.heal(p.amt); return { ok: true, msg: '+' + p.amt + ' HEART' + (p.amt > 1 ? 'S' : '') + '!' };
      }
      speedT = p.amt; return { ok: true, msg: 'SPEED BOOST FOR ' + p.amt + ' SECONDS!' };
    }
  });
  addEventListener('cc:coinsset', e => { coins = e.detail.coins; });   // the shop spent coins
  addEventListener('cc:bagopen', () => { for (const k in keys) keys[k] = false; held.left = held.right = held.jump = false; });
 
  CCBag.clear(); CCBag.resetSolved();                                 // a level always starts at 0 / need

  /* ---------------- go ---------------- */
  Promise.all([...NAMES.map(loadImg), loadMap(), loadOver(),
               document.fonts ? document.fonts.load("20px 'Press Start 2P'").catch(() => {}) : 0]).then(() => {
    placeKing(); G.fadeT = 0; G.bannerText = LEVEL_TITLE; G.bannerT = 2.6; sfx.spawn();
    requestAnimationFrame(t => { last = t; frame(t); });
  });
})();