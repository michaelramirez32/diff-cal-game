/* =========================================================
   Calculus Adventure - OVERWORLD script (overworld.js)
   Needs settings.js + pause.js loaded first (CC, CCPause).
   - the king walks on the paths of the world map (up/down/left/right, WASD or arrows)
   - new king sprite (assets/sprites/king-ow.png): front / back poses + 6-frame side run cycle
   - the king's size follows the scenery (smaller at Frost Peaks, bigger near the other realms)
   - trees are solid (trunks block him) and tree tops hang OVER him when he walks behind them
   - BLOCKER LINES: every coloured line you drew (yellow arches, red rails / road edges, blue trees / rocks)
     is now read straight from assets/blockers.png - those lines are WALLS, the king can't cross them.
   - PORTAL GATES: each portal has a closed "door line" at the bottom of its arch, so the king stops IN FRONT
     of the portal (at the bottom) and can never climb up into it.
   - WALKING: letting go of the key stops him right away (no more sliding while the legs are idle),
     and walls can't be skipped any more (he moves in tiny steps).
   - third-person camera: it follows the king
   - NO blur / darkness: the whole world is clear (see VIEW below to bring the fog back)
   - walking reveals the map (fog of war on the M map). Explore every path and the FULL map shows up complete.
   - the mini map is gone. The INVENTORY BAG sits under the settings gear (click it or press I).
   - the world map (M) has a leather frame + parchment look, to match the bag.
   Controls: arrows/WASD move, E / Enter / Space = enter portal, M = open map, I = bag, F = full screen, Esc/P = pause
   Debug keys: V = show blocker walls + portal gates, B = show detected water, K = reveal whole map
   Hooks: window.Overworld.levels  ->  set a page for a portal, e.g. Overworld.levels.snow = 'level2.html'
   Needs: assets/sprites/inventory_bag.png  and  assets/blockers.png
   ========================================================= */
(() => {
  'use strict';
  const W = 1920, H = 1080, A = 'assets/sprites/';
  const cv = document.getElementById('game'), ctx = cv.getContext('2d');
  cv.width = W; cv.height = H;
 
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const TAU = Math.PI * 2;
 
  /* ---------------- what is visible ----------------
     false = off (clear picture), true = on (old look) */
  const VIEW = { darkness: false, fogDrift: true, vignette: true, dim: true };   // dim = less bright night look, fogDrift = moving fog, vignette = dark edges
  const DEBUG = false;                                             // true = debug keys K / B / V
  let showBlock = false;
 
  /* ---------------- world data ----------------
     Everything below is in MAP-IMAGE pixels (assets/overworld.jpg is 1920x738).
     The real world picture (assets/world.jpg) is ZOOM times bigger and is drawn 1:1 (no stretching),
     so the player only sees the part around him - first-person-ish POV, not the whole map. */
  const MW = 1920, MH = 738, ZOOM = 2.4;                              // assets/world.jpg = 4608x1771 = map * ZOOM (built from your 6 HD pictures)
  const WW = Math.round(MW * ZOOM), WH = Math.round(MH * ZOOM);
 
  const HUB = { cx: 930, cy: 412, rx: 130, ry: 82 };               // the crossroads
  const PYR = { cx: 937, cy: 428, rx: 52, ry: 26 };                // the stone pyramid (can't walk through it)
  const PATH_HALF = 36;                                             // half width of every path
  const PATHS = {
    lava:   [[820, 420], [735, 367], [637, 324], [539, 288], [490, 270], [440, 252], [404, 235]],
    snow:   [[925, 340], [922, 270], [935, 210], [955, 175], [967, 162]],
    teal:   [[1041, 420], [1163, 367], [1286, 355], [1408, 330], [1494, 284], [1525, 240], [1531, 224]],
    purple: [[830, 440], [735, 514], [637, 563], [551, 624], [478, 680], [420, 668], [380, 650], [355, 636]],
    bridge: [[1016, 462], [1102, 508], [1175, 527], [1335, 575], [1384, 612], [1445, 667], [1457, 690]],
    south:  [[940, 490], [955, 530], [967, 560]]
  };
  /* gate = the "door line" across the bottom of the portal arch (map pixels, from leg to leg).
     The king can walk up to this line but never past it, so he always stays at the BOTTOM of the portal.
     Pressing E works when he is close to the middle of this line. */
  const PORTALS = [
    { id: 'lava',   name: 'LAVA REALM',     x: 404,  y: 235, col: '255,140,60',  gate: [[350, 195], [441, 192]] },
    { id: 'snow',   name: 'FROST PEAKS',    x: 967,  y: 162, col: '120,200,255', gate: [[926, 144], [1004, 168]] },
    { id: 'teal',   name: 'SUNKEN RUINS',   x: 1531, y: 224, col: '60,230,200',  gate: [[1477, 207], [1578, 232]] },
    { id: 'purple', name: 'CRYSTAL CAVERN', x: 355,  y: 637, col: '190,110,255', gate: [[292, 677], [406, 593]] }
  ];
  const GATE_W = 8;                                                   // thickness of a gate wall (map px)
  const gateCentre = p => [(p.gate[0][0] + p.gate[1][0]) / 2, (p.gate[0][1] + p.gate[1][1]) / 2];
  const SPAWN = { x: 1240, y: 547 };                                 // the king starts ON THE BRIDGE
  const PYR_POLY = [[933, 349], [884, 414], [937, 450], [989, 416]];   // pyramid outline (to hide the king behind it)
 
  /* BLOCKER WALLS come from assets/blockers.png (1920x738, black = wall). It was made from the coloured lines
     you drew on the picture. If that file is missing the game falls back to the old hand-typed lines below
     (drawn on the 2576x990 picture, converted to map pixels with AS). */
  const AS = 1920 / 2576, BLOCK_W = 12;
  const BLOCK_LINES = [
    [[478,262],[482,190],[505,148],[535,140],[565,160],[580,200],[585,262]],
    [[1252,222],[1255,165],[1275,143],[1300,145],[1320,165],[1337,222]],
    [[1995,305],[1998,200],[2025,158],[2070,158],[2105,190],[2110,305]],
    [[400,905],[360,780],[355,700],[385,605],[440,615],[500,700],[538,800]],
    [[640,375],[722,418]], [[700,350],[822,402]],
    [[1243,262],[1233,315]], [[1308,258],[1303,310]],
    [[1790,380],[1830,400],[1880,408],[1940,380],[1998,310]],
    [[1603,392],[1650,420],[1700,425],[1750,395]],
    [[2078,335],[2060,370],[2035,398],[2085,430],[2150,462],[2190,470],[2175,495],[2120,498],[2060,478],[1960,432],[1880,462],[1815,492]],
    [[1562,640],[1650,665],[1720,705],[1790,742]],
    [[1480,690],[1560,730],[1640,770],[1710,800],[1808,812]],
    [[847,388],[920,405],[990,415],[1035,450]],
    [[1131,365],[1132,395]], [[1108,425],[1110,452]],
    [[1312,372],[1330,405],[1355,430]],
    [[1450,330],[1442,395]], [[1482,325],[1520,380]],
    [[727,432],[740,445],[728,468]],
    [[838,490],[832,552],[870,548],[895,530],[890,505],[838,490]],
    [[1265,515],[1288,548],[1262,592],[1230,560],[1265,515]],
    [[1480,570],[1500,598]],
    [[1740,490],[1745,565]], [[1910,520],[1908,578]],
    [[1815,630],[1805,715]], [[1985,690],[1975,835]], [[1905,880],[1905,930]],
    [[1120,648],[1130,680],[1170,700],[1250,690],[1320,665],[1360,655],[1348,690]],
    [[752,660],[670,765]], [[935,730],[910,780],[865,820]], [[820,825],[780,880],[710,945]]
  ];
 
  /* walkable mask: built once (after blockers.png is loaded), then we just read pixels */
  let mask = null, blockDbg = null;
  function buildMask() {
    const c = document.createElement('canvas'); c.width = MW; c.height = MH; const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = PATH_HALF * 2;
    x.beginPath(); x.ellipse(HUB.cx, HUB.cy, HUB.rx, HUB.ry, 0, 0, TAU); x.fill();
    for (const p of Object.values(PATHS)) { x.beginPath(); p.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); x.stroke(); }
    x.fillStyle = '#000'; x.beginPath(); x.ellipse(PYR.cx, PYR.cy, PYR.rx, PYR.ry, 0, 0, TAU); x.fill();
    // wall layer = your coloured lines + the portal gates (black = can't walk)
    const bl = document.createElement('canvas'); bl.width = MW; bl.height = MH; const b = bl.getContext('2d');
    b.imageSmoothingEnabled = false;
    if (IMG.block) b.drawImage(IMG.block, 0, 0, MW, MH);
    else {
      console.warn('assets/blockers.png not found - using the old typed lines');
      b.strokeStyle = '#000'; b.lineWidth = BLOCK_W; b.lineCap = 'round'; b.lineJoin = 'round';
      for (const l of BLOCK_LINES) {
        b.beginPath(); l.forEach(([px, py], i) => i ? b.lineTo(px * AS, py * AS) : b.moveTo(px * AS, py * AS)); b.stroke();
      }
    }
    b.strokeStyle = '#000'; b.lineWidth = GATE_W; b.lineCap = 'round';
    for (const p of PORTALS) { b.beginPath(); b.moveTo(p.gate[0][0], p.gate[0][1]); b.lineTo(p.gate[1][0], p.gate[1][1]); b.stroke(); }
    x.imageSmoothingEnabled = false; x.drawImage(bl, 0, 0);
    mask = x.getImageData(0, 0, MW, MH).data;
    // red copy of the walls for the V debug view
    blockDbg = document.createElement('canvas'); blockDbg.width = MW; blockDbg.height = MH; const d = blockDbg.getContext('2d');
    d.drawImage(bl, 0, 0); d.globalCompositeOperation = 'source-in'; d.fillStyle = 'rgba(255,0,80,.85)'; d.fillRect(0, 0, MW, MH);
  }
  /* TREES: found automatically from the picture (see buildTrees below) */
  const TREE = { ok: false, green: null, bot: null, solid: null, BASE: 22 };
  const walkable = (rx, ry) => {
    if (!mask) return false;
    const ix = Math.floor(rx), iy = Math.floor(ry);
    if (ix < 0 || iy < 0 || ix >= MW || iy >= MH) return false;
    const i = iy * MW + ix;
    return mask[i * 4] > 128 && !(TREE.solid && TREE.solid[i]);
  };
 
  /* ---------------- HUD layout (same as game.js) ----------------
     The mini map was removed. The bag sits right under the settings gear. */
  const HUD = {
    health: { x: 15, y: 20 }, slotX: 156, slotY: 45, slotPitch: 72, pad: 3, maxHearts: 4,
    coin: { x: 48, y: 158 },
    gear: { x: 1752, y: 58, w: 118, h: 107 },
    bag:  { x: 1757, y: 172, w: 108, h: 108 }
  };
 
  /* ---------------- assets ---------------- */
  const IMG = {};
  const loadImg = (n, src) => new Promise(res => {
    const i = new Image(); i.onload = () => res(IMG[n] = i); i.onerror = () => res(IMG[n] = null); i.src = src;
  });
  const NAMES = ['hud_health', 'heart_full', 'heart_empty', 'hud_coin', 'hud_solved', 'hud_gear', 'inventory_bag'];
 
  /* ---------------- sound ---------------- */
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
    step: () => beep(rnd(110, 150), 60, .05, .05, 'triangle'),
    enter: () => { beep(200, 900, .5, .12, 'sine'); setTimeout(() => beep(400, 1400, .4, .1, 'sine'), 120); },
    deny: () => beep(180, 110, .18, .1, 'square'),
    discover: () => beep(520, 780, .1, .06, 'sine'),
    complete: () => [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => beep(f, f * 1.01, .35, .12, 'sine'), i * 140))
  };
 
  /* ---------------- input ---------------- */
  const keys = Object.create(null);
  const held = { left: false, right: false, up: false, down: false };
  const isL = () => keys.ArrowLeft || keys.KeyA || held.left;
  const isR = () => keys.ArrowRight || keys.KeyD || held.right;
  const isU = () => keys.ArrowUp || keys.KeyW || held.up;
  const isD = () => keys.ArrowDown || keys.KeyS || held.down;
  addEventListener('keydown', e => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (CCBag.isOpen()) return;                                        // the bag is open: bag.js handles the keys
    if (!keys[e.code]) {
      if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') interact();
      if (e.code === 'KeyM') toggleMap();
      if (e.code === 'KeyF') toggleFullscreen();                           // full screen on / off
      if (DEBUG && e.code === 'KeyK') revealAll();                                  // test key: reveal the whole map
      if (DEBUG && e.code === 'KeyB') WATER.debug = !WATER.debug;                   // show detected water
      if (DEBUG && e.code === 'KeyV') showBlock = !showBlock;                       // show the blocker walls
    }
    keys[e.code] = true;
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; held.left = held.right = held.up = held.down = false; });
  /* Esc closes the map first (before pause.js sees it) */
  addEventListener('keydown', e => {
    if (G.mapOpen && (e.key === 'Escape' || e.key.toLowerCase() === 'p')) { e.stopImmediatePropagation(); closeMap(); }
  }, true);
 
  /* ---------------- state ---------------- */
  const G = { T: 0, paused: false, mapOpen: false, mapT: 0, fade: 0, leaving: null, emerge: null, toast: '', toastT: 0, banner: 0 };
  /* coming back from a level: the king appears where he entered (the same portal), not on the bridge */
  const BACK = (() => { try { const r = JSON.parse(sessionStorage.getItem('cc_return')); return r && isFinite(r.x) && isFinite(r.y) ? r : null; } catch (e) { return null; } })();
  const START = BACK || SPAWN;
  const P = { x: START.x * ZOOM, y: START.y * ZOOM, vx: 0, vy: 0, face: 1, dir: 'down', hm: 44, anim: 0, frame: 0, step: 0, ang: 0, moving: false };
  const cam = { x: 0, y: 0 };
  const Overworld = window.Overworld = { player: P, portals: PORTALS, levels: { lava: 'game_lava.html', snow: 'game_frost.html', teal: 'game_sunken.html', purple: 'crystal.html' }, onBag: null };
  const rx = () => P.x / ZOOM, ry = () => P.y / ZOOM;                  // player position in map-image pixels
 
  /* ---------------- fog of war / exploration ---------------- */
  const RS = 4, RW = MW / RS, RH = Math.ceil(MH / RS);                 // reveal canvas = map / 4
  const reveal = document.createElement('canvas'); reveal.width = RW; reveal.height = RH;
  const rctx = reveal.getContext('2d');
  const masked = document.createElement('canvas'); masked.width = MW; masked.height = MH;   // map picture * reveal
  const mctx = masked.getContext('2d');
  let maskedDirty = true, lastMasked = 0, saveDirty = false, lastSave = 0;
 
  /* points along every path - when the king gets near, that bit of road counts as "discovered" */
  const POINTS = [];
  for (const [ox, oy] of [[0, 0], [-90, 0], [90, 0], [0, -55], [0, 55]]) POINTS.push({ x: HUB.cx + ox, y: HUB.cy + oy, got: false });
  for (const p of Object.values(PATHS)) {
    for (let i = 0; i < p.length - 1; i++) {
      const [x1, y1] = p[i], [x2, y2] = p[i + 1], n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / 50));
      for (let k = 0; k < n; k++) POINTS.push({ x: x1 + (x2 - x1) * k / n, y: y1 + (y2 - y1) * k / n, got: false });
    }
    const e = p[p.length - 1]; POINTS.push({ x: e[0], y: e[1], got: false });
  }
  let complete = false;
 
  function paintReveal(mx, my, r) {
    const g = rctx.createRadialGradient(mx / RS, my / RS, 0, mx / RS, my / RS, r / RS);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.55, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    rctx.fillStyle = g; rctx.fillRect(mx / RS - r / RS, my / RS - r / RS, r * 2 / RS, r * 2 / RS);
    maskedDirty = true; saveDirty = true;
  }
  function progress() { return POINTS.filter(p => p.got).length / POINTS.length; }
  function updateExplore(dt) {
    if (G.leaving) return;
    if (P.moving || !G.exploredOnce) { paintReveal(rx(), ry(), 175); G.exploredOnce = true; }
    if (complete) return;
    let newFound = false;
    for (const p of POINTS) if (!p.got && Math.hypot(p.x - rx(), p.y - ry()) < 75) { p.got = true; newFound = true; }
    if (newFound) { sfx.discover(); saveDirty = true; }
    if (progress() >= 1) finishMap();
  }
  function finishMap() {
    complete = true; G.finishT = 0; G.banner = 3.2; sfx.complete(); saveDirty = true;
  }
  function revealAll() {
    POINTS.forEach(p => p.got = true);
    rctx.fillStyle = '#fff'; rctx.fillRect(0, 0, RW, RH); maskedDirty = true;
    if (!complete) { complete = true; G.finishT = 99; G.banner = 3.2; sfx.complete(); }
    saveDirty = true;
  }
  function refreshMasked(force) {
    const now = performance.now();
    if (!maskedDirty || (!force && now - lastMasked < 110)) return;
    lastMasked = now; maskedDirty = false;
    mctx.globalCompositeOperation = 'source-over'; mctx.clearRect(0, 0, MW, MH);
    if (IMG.map) mctx.drawImage(IMG.map, 0, 0, MW, MH);
    mctx.globalCompositeOperation = 'destination-in'; mctx.imageSmoothingEnabled = true;
    mctx.drawImage(reveal, 0, 0, MW, MH);
    mctx.globalCompositeOperation = 'source-over';
  }
  /* save / load progress so the map stays explored */
  const SAVE_KEY = 'cc_overworld_v3';
  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ r: reveal.toDataURL('image/png'), p: POINTS.map(p => p.got ? 1 : 0).join(''), c: complete }));
    } catch (e) {}
    saveDirty = false; lastSave = performance.now();
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (!s) return;
      if (s.p && s.p.length === POINTS.length) POINTS.forEach((p, i) => p.got = s.p[i] === '1');
      complete = !!s.c;
      if (s.r) { const i = new Image(); i.onload = () => { rctx.drawImage(i, 0, 0); maskedDirty = true; }; i.src = s.r; }
    } catch (e) {}
  }
  addEventListener('beforeunload', () => saveDirty && save());
 
  /* ---------------- player ---------------- */
  /* ---------------- attack (visual only: the overworld has no enemies) ----------------
     Z = slash, X = dash thrust, C = slam. Same sheet and frames as the level. */
  const ATK = { cur: null, cool: 0 };
  const ATK_KEYS = { KeyZ: 1, KeyX: 2, KeyC: 3 };
  const ATK_SP = { cw: 260, ch: 200, pad: 10 };                        // king-atk.png cells (feet on row 190)
  const ATK_FRAMES = { 1: [0, 1, 2, 3], 3: [4, 5, 6], 2: [7, 8, 9, 10] };
  function startAtk(n) {
    if (ATK.cur || ATK.cool > 0 || G.paused || G.mapOpen || G.leaving || G.suck || G.emerge) return;
    const dur = n === 1 ? .34 : n === 2 ? .3 : .75;
    ATK.cur = { n, t: 0, dur }; ATK.cool = dur + .1;
  }
  function updateAtk(dt) {
    if (ATK.cool > 0) ATK.cool -= dt;
    if (ATK.cur && (ATK.cur.t += dt) >= ATK.cur.dur) ATK.cur = null;
  }
  addEventListener('keydown', e => { if (!e.repeat && ATK_KEYS[e.code]) startAtk(ATK_KEYS[e.code]); });
 
  const SPEED = 300;                                                   // world px per second (was 430 - lower = slower walk)
  const FEET = 6;                                                      // half width of his feet (map px) - smaller = fits narrow bridges better
  function tryMove(nx, ny) {                                           // feet must stay on the road (3 sample points)
    const ax = nx / ZOOM, ay = ny / ZOOM;
    return walkable(ax, ay) && walkable(ax - FEET, ay) && walkable(ax + FEET, ay);
  }
  function updatePlayer(dt) {
    let dx = (isR() ? 1 : 0) - (isL() ? 1 : 0), dy = (isD() ? 1 : 0) - (isU() ? 1 : 0);
    if (G.leaving || G.suck || G.emerge || G.mapOpen || complete && G.finishT < 1) dx = dy = 0;
    const hasInput = dx !== 0 || dy !== 0;
    const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
    if (hasInput) {                                                    // speed up smoothly while a key is held
      const k = Math.min(1, dt * 18);
      P.vx += (dx * SPEED - P.vx) * k; P.vy += (dy * SPEED * .8 - P.vy) * k;   // a bit slower up/down (the view is tilted)
    } else P.vx = P.vy = 0;                                            // key released = stop at once (no sliding)
    const ox = P.x, oy = P.y;
    const n = Math.max(1, Math.ceil(Math.hypot(P.vx, P.vy) * dt / 4)); // tiny steps, so he can never jump over a wall
    const sx = P.vx * dt / n, sy = P.vy * dt / n;
    for (let i = 0; i < n; i++) {
      if (tryMove(P.x + sx, P.y + sy)) { P.x += sx; P.y += sy; }
      else if (tryMove(P.x + sx, P.y)) P.x += sx;                      // slide along the wall
      else if (tryMove(P.x, P.y + sy)) P.y += sy;
      else break;
    }
    const sp = Math.hypot(P.x - ox, P.y - oy) / Math.max(dt, 1e-4);    // real speed (small when he slides along a wall)
    if (hasInput && sp > 12) P.walkT = .18; else P.walkT = Math.max(0, (P.walkT || 0) - dt);   // short grace time: legs never flicker or freeze
    P.moving = hasInput && P.walkT > 0;
    if (hasInput) {
      if (Math.abs(dx) > .2) { P.dir = dx > 0 ? 'right' : 'left'; P.face = dx > 0 ? 1 : -1; }   // which sprite view: side / front / back
      else P.dir = dy > 0 ? 'down' : 'up';
      P.ang = Math.atan2(dy, dx) + Math.PI / 2;
    }
    if (P.moving) {
      P.anim += dt * 6.5;                                              // steady leg speed
      const f = Math.floor(P.anim) % 6;
      if (f !== P.frame && (f === 0 || f === 3)) sfx.step();
      P.frame = f;
    } else { P.frame = 0; P.anim = 0; }
  }
 
  /* ---------------- portals ---------------- */
  function nearPortal() {                                              // close to the middle of a portal's gate line
    let best = null, bd = 90;
    for (const p of PORTALS) { const [gx, gy] = gateCentre(p), d = Math.hypot(gx - rx(), gy - ry()); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  /* a level can need another one finished first (the progress is saved in the browser) */
  const cleared = id => { try { return !!JSON.parse(localStorage.getItem('cc_progress') || '{}')[id]; } catch (e) { return false; } };
  const LEVEL_ORDER = [{ id: 'lava', name: 'THE LAVA REALM' }, { id: 'snow', name: 'FROST PEAKS' }, { id: 'teal', name: 'SUNKEN RUINS' }, { id: 'purple', name: 'CRYSTAL CAVERN' }];
  /* a level is locked until EVERY level before it is cleared (not just the one right before) */
  const lockedBy = id => {
    const i = LEVEL_ORDER.findIndex(l => l.id === id);
    for (let k = 0; k < i; k++) if (!cleared(LEVEL_ORDER[k].id)) return LEVEL_ORDER[k];
    return null;
  };
  /* coming back from a level: the king steps OUT of the portal (animation in drawEmerge) */
  try {
    if (BACK && sessionStorage.getItem('cc_emerge')) {
      sessionStorage.removeItem('cc_emerge');
      const pp = PORTALS.find(q => q.id === BACK.id);
      if (pp) { G.emerge = { t: 0, dur: 2.4, p: pp, ok: cleared(pp.id) }; if (G.emerge.ok) { G.toast = pp.name + ' CLEARED!'; G.toastT = 4; } }
    }
  } catch (e) {}
  function interact() {
    if (G.paused || G.mapOpen || G.leaving || G.suck || G.emerge) return;
    const p = nearPortal(); if (!p) return;
    paintReveal(p.x, p.y, 330);
    const url = Overworld.levels[p.id];
    const need = lockedBy(p.id);
    if (need) { sfx.deny(); G.toast = 'LOCKED - CLEAR ' + need.name + ' FIRST'; G.toastT = 2.6; return; }
    if (cleared(p.id)) { sfx.deny(); G.toast = p.name + ' - ALREADY CLEARED!'; G.toastT = 2.6; return; }   // a finished level stays finished
    if (url) {
      G.suck = { p, t: 0, dur: 4.2, url };                 // simula ng vortex animation
      P.vx = P.vy = 0; P.moving = false;
      try { sessionStorage.setItem('cc_intro', p.id); sessionStorage.setItem('cc_emerge', '1'); sessionStorage.setItem('cc_return', JSON.stringify({ x: rx(), y: ry(), id: p.id })); } catch (e) {}   // remember where he stood   // sabihan ang game.html na ipakita ang intro
      sfx.enter(); beep(60, 900, 4.2, .12, 'sawtooth'); CC.vibrate && CC.vibrate(120);
    } else { sfx.deny(); G.toast = p.name + ' - COMING SOON'; G.toastT = 2.2; }
  }
 
  /* ---------------- inventory bag ----------------
     Click the bag (or press I). Right now it only shows a message.
     When the inventory screen is ready, set  Overworld.onBag = () => { ... }  or edit openBag(). */
  function openBag() {
    if (G.paused || G.mapOpen || G.leaving || G.emerge) return;
    CC.click && CC.click();
    CCBag.open();
  }
 
  /* ---------------- map overlay ---------------- */
  const MAPBOX = { x: 240, y: 190, w: 1440, h: Math.round(1440 * MH / MW) };   // smaller so the frame never touches the bag
  function openMap() { if (G.paused || G.leaving) return; G.mapOpen = true; G.mapT = 0; refreshMasked(true); CC.click && CC.click(); }
  function closeMap() { G.mapOpen = false; CC.click && CC.click(); }
  function toggleMap() { G.mapOpen ? closeMap() : openMap(); }
  const revealedAt = (mx, my) => rctx.getImageData(clamp(Math.floor(mx / RS), 0, RW - 1), clamp(Math.floor(my / RS), 0, RH - 1), 1, 1).data[3] > 140;
 
  /* leather frame in the same pixel style as the bag: dark outline, brown leather, stitches, metal studs + buckle.
     When the map is complete the leather turns gold. */
  function drawLeatherFrame(b, gold) {
    const pad = 38, x = b.x - pad, y = b.y - pad, w = b.w + pad * 2, h = b.h + pad * 2;
    const base = gold ? '#a8761c' : '#7a4b2a', hi = gold ? '#ffe27a' : '#a8703e', lo = gold ? '#6b4608' : '#4a2a16';
    ctx.fillStyle = '#080403'; ctx.fillRect(x - 8, y - 8, w + 16, h + 16);                 // black outline
    ctx.fillStyle = base; ctx.fillRect(x, y, w, h);                                         // leather
    ctx.fillStyle = hi; ctx.fillRect(x, y, w, 8); ctx.fillRect(x, y, 8, h);                 // light edge (top / left)
    ctx.fillStyle = lo; ctx.fillRect(x, y + h - 8, w, 8); ctx.fillRect(x + w - 8, y, 8, h); // dark edge (bottom / right)
    ctx.save(); ctx.strokeStyle = gold ? '#fff2b0' : '#d9a86a'; ctx.lineWidth = 3; ctx.setLineDash([12, 9]);
    ctx.strokeRect(x + 18, y + 18, w - 36, h - 36); ctx.restore();                          // stitches
    ctx.fillStyle = '#080403'; ctx.fillRect(b.x - 8, b.y - 8, b.w + 16, b.h + 16);          // inner outline
    for (const [sx0, sy0] of [[x + 20, y + 20], [x + w - 20, y + 20], [x + 20, y + h - 20], [x + w - 20, y + h - 20]]) {   // metal studs
      ctx.fillStyle = '#080403'; ctx.fillRect(sx0 - 11, sy0 - 11, 22, 22);
      ctx.fillStyle = '#9a9a9a'; ctx.fillRect(sx0 - 8, sy0 - 8, 16, 16);
      ctx.fillStyle = '#d8d8d8'; ctx.fillRect(sx0 - 8, sy0 - 8, 8, 8);
    }
    const bx = x + w / 2 - 36, by = y + h - 30;                                             // buckle at the bottom centre (like the bag)
    ctx.fillStyle = '#080403'; ctx.fillRect(bx - 4, by - 4, 80, 38);
    ctx.fillStyle = '#9a9a9a'; ctx.fillRect(bx, by, 72, 30);
    ctx.fillStyle = '#d8d8d8'; ctx.fillRect(bx, by, 72, 8);
    ctx.fillStyle = '#6b4126'; ctx.fillRect(bx + 18, by + 8, 36, 14);
  }
  function drawFullMap() {
    const k = clamp(G.mapT * 4, 0, 1), b = MAPBOX;
    ctx.save();
    ctx.fillStyle = `rgba(12,7,3,${.84 * k})`; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = k;
    drawLeatherFrame(b, complete);
    // parchment = the area you have not explored yet (+ faint ghost of the map)
    ctx.fillStyle = '#b99a68'; ctx.fillRect(b.x, b.y, b.w, b.h);
    if (IMG.map) { ctx.globalAlpha = k * .14; ctx.drawImage(IMG.map, b.x, b.y, b.w, b.h); ctx.globalAlpha = k; }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(masked, b.x, b.y, b.w, b.h);
    const vg = ctx.createRadialGradient(b.x + b.w / 2, b.y + b.h / 2, b.h * .35, b.x + b.w / 2, b.y + b.h / 2, b.w * .62);   // aged-paper shading
    vg.addColorStop(0, 'rgba(60,30,8,0)'); vg.addColorStop(1, 'rgba(60,30,8,.40)');
    ctx.fillStyle = vg; ctx.fillRect(b.x, b.y, b.w, b.h);
    const sc = b.w / MW, mx = x => b.x + x * sc, my = y => b.y + y * sc;
    for (const p of PORTALS) {                                           // portal markers
      const seen = complete || revealedAt(p.x, p.y), x = mx(p.x), y = my(p.y - 55), r = 15 + Math.sin(G.T * 4 + p.x) * 2;
      if (seen) {
        ctx.save(); ctx.shadowColor = `rgb(${p.col})`; ctx.shadowBlur = 18; ctx.fillStyle = `rgb(${p.col})`;
        ctx.strokeStyle = '#080403'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * .7, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * .7, y); ctx.closePath(); ctx.stroke(); ctx.fill();
        ctx.restore();
        ctx.font = "16px 'Press Start 2P', monospace"; ctx.textAlign = 'center';
        ctx.lineWidth = 6; ctx.strokeStyle = '#1a0e06'; ctx.strokeText(p.name, x, y - 28);
        ctx.fillStyle = '#fff3d6'; ctx.fillText(p.name, x, y - 28);
      }
    }
    ctx.save(); ctx.translate(mx(rx()), my(ry() - 20)); ctx.rotate(P.ang);   // king arrow
    ctx.shadowColor = '#00f0ff'; ctx.shadowBlur = 14; ctx.fillStyle = '#25e8ff'; ctx.strokeStyle = '#06303a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(14, 14); ctx.lineTo(0, 7); ctx.lineTo(-14, 14); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
    ctx.textAlign = 'center'; ctx.fillStyle = '#f6dca6'; ctx.font = "44px 'Press Start 2P', monospace";   // texts
    ctx.shadowColor = '#1a0e06'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 4; ctx.shadowOffsetY = 4;
    ctx.fillText('WORLD MAP', W / 2, b.y - 78);
    ctx.shadowOffsetX = ctx.shadowOffsetY = 0; ctx.font = "22px 'Press Start 2P', monospace";
    if (complete) { ctx.fillStyle = '#ffd24a'; ctx.fillText('MAP COMPLETE!', W / 2, b.y + b.h + 98); }
    else { ctx.fillStyle = '#f0d3a0'; ctx.fillText('EXPLORED ' + Math.round(progress() * 100) + '%  -  WALK EVERY ROAD TO REVEAL IT', W / 2, b.y + b.h + 98); }
    ctx.font = "16px 'Press Start 2P', monospace"; ctx.fillStyle = '#c9a06a'; ctx.fillText('M / ESC / CLICK TO CLOSE', W / 2, b.y + b.h + 136);
    ctx.restore();
  }
 
  /* ---------------- ambient particles ---------------- */
  const motes = Array.from({ length: 46 }, () => ({ x: rnd(0, W), y: rnd(0, H), vx: rnd(-14, 14), vy: rnd(-26, -6), r: rnd(1.2, 3), p: rnd(0, TAU) }));
  const cloudsFog = Array.from({ length: 24 }, () => ({ x: rnd(0, WW), y: rnd(0, WH), r: rnd(260, 520), v: rnd(5, 18), a: rnd(.10, .2), ph: rnd(0, TAU) }));
 
  /* ---------------- ANIMATED WATER ----------------
     The game finds the water by itself: when world.jpg loads it scans the picture once (at 1/6 size)
     and marks every blue / teal pixel as water. Only those pixels get the moving effect:
       1) wobble  - the picture is redrawn in thin rows that slide left/right (ripples)
       2) glints  - two layers of light streaks drift across at different speeds (sparkle)
       3) pulse   - a soft light that breathes over the whole water
     Tune it with WATER below. Press B in the game to see the detected water (white). */
  const WATER = { scale: 6, wobble: 2.4, glint: .32, pulse: .10, debug: false,
                  /* a pixel is water when blue beats red by at least `bOverR`, and isn't snow/white (r < maxR) */
                  bOverR: 24, minB: 60, maxR: 150 };
  let wMask = null, wLayer = null, wl = null, wPat = null;
  function buildWater() { try { buildWaterInner(); } catch (e) { console.warn('water effect off:', e); wMask = null; wPat = null; } }
  function buildWaterInner() {
    const img = IMG.world; if (!img) return;
    const s = WATER.scale, w = Math.ceil(WW / s), h = Math.ceil(WH / s);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const r = p[i], g = p[i + 1], b = p[i + 2];
      const isWater = b > WATER.minB && b > r + WATER.bOverR && g > r && b >= g * .85 && r < WATER.maxR;
      p[i] = p[i + 1] = p[i + 2] = 255; p[i + 3] = isWater ? 255 : 0;
    }
    x.putImageData(d, 0, 0);
    wMask = document.createElement('canvas'); wMask.width = w; wMask.height = h;     // blurred copy = soft edges
    const m = wMask.getContext('2d'); try { m.filter = 'blur(1.2px)'; } catch (e) {} m.drawImage(c, 0, 0);
    wLayer = document.createElement('canvas'); wLayer.width = W; wLayer.height = H; wl = wLayer.getContext('2d');
    // tileable glint pattern (short bright streaks)
    const pc = document.createElement('canvas'); pc.width = pc.height = 256; const px = pc.getContext('2d');
    px.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const x0 = rnd(0, 256), y0 = rnd(0, 256), len = rnd(8, 34);
      px.strokeStyle = `rgba(210,245,255,${rnd(.25, .9)})`; px.lineWidth = rnd(1.2, 2.6);
      for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { px.beginPath(); px.moveTo(x0 + ox, y0 + oy); px.lineTo(x0 + ox + len, y0 + oy + rnd(-1.5, 1.5)); px.stroke(); }
    }
    wPat = wl.createPattern(pc, 'repeat');
  }
  function drawWater() {
    if (!wMask || !wPat) return;
    const T = G.T, cx = Math.round(cam.x), cy = Math.round(cam.y), ROWS = 8;
    wl.globalCompositeOperation = 'source-over'; wl.globalAlpha = 1; wl.clearRect(0, 0, W, H);
    wl.imageSmoothingEnabled = false;
    for (let y = 0; y < H; y += ROWS) {                                   // 1) wobble rows
      const o = Math.sin(T * 1.8 + (y + cy) * .045) * WATER.wobble + Math.sin(T * .9 + (y + cy) * .013) * WATER.wobble * .6;
      wl.drawImage(IMG.world, cx + Math.round(o), cy + y, W, ROWS, 0, y, W, ROWS);
    }
    wl.globalCompositeOperation = 'lighter';                              // 2) glints (two drifting layers)
    wl.fillStyle = wPat;
    for (const [vx, vy, a] of [[16, 4, 1], [-11, 7, .7]]) {
      wl.save(); wl.globalAlpha = WATER.glint * a * (.75 + .25 * Math.sin(T * 1.3 + vx));
      wl.translate(-cx + T * vx, -cy + T * vy); wl.fillRect(cx - T * vx, cy - T * vy, W, H); wl.restore();
    }
    wl.globalCompositeOperation = 'source-over';                          // 3) slow breathing light
    wl.globalAlpha = WATER.pulse * (.5 + .5 * Math.sin(T * 1.1)); wl.fillStyle = '#7fe3ff'; wl.globalCompositeOperation = 'lighter'; wl.fillRect(0, 0, W, H);
    wl.globalCompositeOperation = 'destination-in'; wl.globalAlpha = 1;   // keep only the water pixels
    wl.imageSmoothingEnabled = true;
    const s = WATER.scale; wl.drawImage(wMask, cam.x / s, cam.y / s, W / s, H / s, 0, 0, W, H);
    ctx.drawImage(wLayer, 0, 0);
    if (WATER.debug) { ctx.save(); ctx.globalAlpha = .45; ctx.drawImage(wMask, cam.x / s, cam.y / s, W / s, H / s, 0, 0, W, H); ctx.restore(); }
  }
 
  /* ---------------- REALM EFFECTS (around every portal) ----------------
     lava = rising embers, snow = falling flakes, teal = bubbles, purple = crystal sparkles */
  const REALM = {
    lava:   { n: 26, col: '255,150,60',  vx: [-10, 10], vy: [-70, -25], r: [2, 4.5], life: [1.4, 2.8] },
    snow:   { n: 34, col: '235,245,255', vx: [-28, -6], vy: [30, 70],   r: [2, 4.5], life: [2.5, 4.5] },
    teal:   { n: 22, col: '120,255,235', vx: [-8, 8],   vy: [-45, -15], r: [3, 6],   life: [2, 3.6] },
    purple: { n: 24, col: '210,150,255', vx: [-14, 14], vy: [-30, -6],  r: [2, 4],   life: [1.6, 3.2] }
  };
  const realmFx = [];
  const spawnRealm = (p, cfg, first) => ({
    p, cfg, x: p.x * ZOOM + rnd(-380, 380), y: p.y * ZOOM + rnd(-300, 260),
    vx: rnd(...cfg.vx), vy: rnd(...cfg.vy), r: rnd(...cfg.r), life: rnd(...cfg.life), age: first ? rnd(0, cfg.life[0]) : 0, ph: rnd(0, TAU)
  });
  for (const p of PORTALS) { const cfg = REALM[p.id]; for (let i = 0; i < cfg.n; i++) realmFx.push(spawnRealm(p, cfg, true)); }
  function updateRealmFx(dt) {
    for (let i = 0; i < realmFx.length; i++) {
      const f = realmFx[i]; f.age += dt; f.x += (f.vx + Math.sin(G.T * 2 + f.ph) * 10) * dt; f.y += f.vy * dt;
      if (f.age >= f.life) realmFx[i] = spawnRealm(f.p, f.cfg, false);
    }
  }
  function drawRealmFx() {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const f of realmFx) {
      const x = sx(f.x), y = sy(f.y); if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
      const t = f.age / f.life, a = Math.sin(Math.PI * t) * .85;
      const g = ctx.createRadialGradient(x, y, 0, x, y, f.r * 3);
      g.addColorStop(0, `rgba(${f.cfg.col},${a})`); g.addColorStop(1, `rgba(${f.cfg.col},0)`);
      ctx.fillStyle = g; ctx.fillRect(x - f.r * 3, y - f.r * 3, f.r * 6, f.r * 6);
    }
    ctx.restore();
  }
 
  /* ---------------- drawing ---------------- */
  const sx = wx => wx - cam.x, sy = wy => wy - cam.y;                  // world -> screen
  function drawWorld() {
    if (IMG.world) { ctx.imageSmoothingEnabled = false; ctx.drawImage(IMG.world, Math.round(cam.x), Math.round(cam.y), W, H, 0, 0, W, H); }
    else { ctx.fillStyle = '#1a1030'; ctx.fillRect(0, 0, W, H); }
  }
  /* fog of war on the world itself (OFF by default - turn on with VIEW.darkness = true):
     you only see what is around the king. Places you already walked stay faintly visible. */
  const dark = document.createElement('canvas'); dark.width = W; dark.height = H; const dctx = dark.getContext('2d');
  const SIGHT = 620;                                                   // how far the king sees (world px)
  function drawDarkness() {
    const full = complete && G.finishT >= 90;                          // map complete -> whole world lit up
    if (full) return;
    dctx.globalCompositeOperation = 'source-over'; dctx.globalAlpha = 1; dctx.clearRect(0, 0, W, H);
    dctx.fillStyle = 'rgb(4,2,12)'; dctx.fillRect(0, 0, W, H);
    dctx.globalCompositeOperation = 'destination-out';
    dctx.globalAlpha = .45; dctx.imageSmoothingEnabled = true;          // remembered (already walked) areas
    dctx.drawImage(reveal, cam.x / ZOOM / RS, cam.y / ZOOM / RS, W / ZOOM / RS, H / ZOOM / RS, 0, 0, W, H);
    dctx.globalAlpha = 1;
    const px = sx(P.x), py = sy(P.y) - P.hm * ZOOM * .5, g = dctx.createRadialGradient(px, py, SIGHT * .35, px, py, SIGHT);   // light around the king
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = g; dctx.fillRect(0, 0, W, H);
    ctx.drawImage(dark, 0, 0);
  }
  function drawPortalsFx() {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const p of PORTALS) {
      const x = sx(p.x * ZOOM), y = sy((p.y - 48) * ZOOM); if (x < -500 || x > W + 500 || y < -500 || y > H + 500) continue;
      const pulse = .7 + .3 * Math.sin(G.T * 2.4 + p.x), r = 190 * pulse + 60, pc = cleared(p.id) ? '110,255,150' : p.col;   // green = cleared
      const g = ctx.createRadialGradient(x, y, 10, x, y, r); g.addColorStop(0, `rgba(${pc},${.30 * pulse})`); g.addColorStop(1, `rgba(${pc},0)`);
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
  }
  /* moving fog: big soft clouds of mist drift slowly across the world (flattened, so it looks like low mist) */
  function drawFogDrift() {
    ctx.save();
    for (const c of cloudsFog) {
      c.x += c.v * .016; if (c.x > WW + c.r) c.x = -c.r;
      const x = sx(c.x), y = sy(c.y) + Math.sin(G.T * .25 + c.ph) * 14; if (x < -c.r || x > W + c.r || y < -c.r || y > H + c.r) continue;
      ctx.save(); ctx.translate(x, y); ctx.scale(1, .55);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, c.r); g.addColorStop(0, `rgba(190,185,225,${c.a})`); g.addColorStop(1, 'rgba(190,185,225,0)');
      ctx.fillStyle = g; ctx.fillRect(-c.r, -c.r, c.r * 2, c.r * 2); ctx.restore();
    }
    ctx.restore();
  }
  /* DIM: the whole world is darker (night look). The king carries a soft light, so around him it stays brighter.
     Change DIM_A (0 = bright ... 1 = black) or DIM_LIGHT (size of the light around the king). */
  const DIM_A = .5, DIM_LIGHT = 760;
  function drawDim() {
    dctx.globalCompositeOperation = 'source-over'; dctx.globalAlpha = 1; dctx.clearRect(0, 0, W, H);
    dctx.fillStyle = `rgba(8,4,28,${DIM_A})`; dctx.fillRect(0, 0, W, H);
    dctx.globalCompositeOperation = 'destination-out';
    const px = sx(P.x), py = sy(P.y) - P.hm * ZOOM * .5, g = dctx.createRadialGradient(px, py, DIM_LIGHT * .2, px, py, DIM_LIGHT);
    g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = g; dctx.fillRect(0, 0, W, H);
    dctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(dark, 0, 0);
  }
  /* debug: shows every wall (your lines + portal gates) in red (press V) */
  function drawBlockDebug() {
    if (!blockDbg) return;
    ctx.save(); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(blockDbg, -Math.round(cam.x), -Math.round(cam.y), WW, WH);
    ctx.restore();
  }
  /* ---------------- THE KING ----------------
     assets/sprites/king-ow.png = 8 cells (205x177): 0 = front, 1 = back, 2..7 = side run cycle (facing right).
     His size is not fixed: it follows the scenery. Heights are in MAP pixels (feet to crown):
     44 on the roads around the crossroads, 33 up at the Frost Peaks (that portal is small), ~50-58 near the others. */
  const KOW = { cw: 205, ch: 177, pad: 4, ref: 169, base: 44, R: 230, sideFrames: true, run: 8, zone: { snow: 33, lava: 50, teal: 52, purple: 58 } };
  function kingHeight() {
    let w = 0, h = KOW.base;
    for (const p of PORTALS) {
      const d = Math.hypot(p.x - rx(), p.y - ry()), t = clamp(1 - d / KOW.R, 0, 1), k = t * t * (3 - 2 * t);
      if (k > w) { w = k; h = KOW.base + (KOW.zone[p.id] - KOW.base) * k; }
    }
    return h;
  }
  function drawPlayer() {
    const AT = ATK.cur, img = AT ? IMG.katk : IMG.kow; if (!img) return;
    const hw = P.hm * ZOOM, S = hw / KOW.ref;                          // hw = his height in world px, S = sheet px -> world px
    const x = sx(P.x), y = sy(P.y);
    ctx.save(); ctx.globalAlpha = .38; ctx.fillStyle = '#05020d'; ctx.beginPath(); ctx.ellipse(x, y - 1, hw * .24, hw * .07, 0, 0, TAU); ctx.fill(); ctx.restore();
    const side = P.dir === 'left' || P.dir === 'right';
    let idx, flip = 1, bob = 0, rot = 0, sq = 1, shift = 0;
    if (side) {
      idx = P.moving ? 2 + (P.frame % 6) : 3; flip = P.dir === 'left' ? -1 : 1;
      bob = P.moving ? -Math.abs(Math.sin(P.anim * Math.PI / 3)) * hw * .02 : 0;
    } else {
      idx = P.dir === 'up' ? 1 : 0;
      if (P.moving) { const ph = P.anim * Math.PI / 3; bob = -Math.abs(Math.sin(ph)) * hw * .05; rot = Math.sin(ph) * .08; sq = 1 + .03 * Math.abs(Math.cos(ph)); shift = Math.sin(ph) * hw * .014; }
    }
    if (!P.moving) sq = 1 + .012 * Math.sin(G.T * 2.2);                // gentle breathing when standing still
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.translate(x + shift, y + bob); ctx.rotate(rot); ctx.scale(flip * S, S * sq);
    const SP = AT ? ATK_SP : KOW, fr = AT ? ATK_FRAMES[AT.n] : null;
    const cell = AT ? fr[Math.min(fr.length - 1, Math.floor(AT.t / AT.dur * fr.length))] : idx;
    ctx.drawImage(img, cell * SP.cw, 0, SP.cw, SP.ch, -SP.cw / 2, -(SP.ch - SP.pad), SP.cw, SP.ch);
    ctx.restore();
    // tree tops that hang in front of him (he is behind that tree)
    drawTreeOcclusion(rx() + (-KOW.cw / 2 * S) / ZOOM, ry() + (-(KOW.ch - KOW.pad) * S + bob) / ZOOM, rx() + (KOW.cw / 2 * S) / ZOOM, ry() + (KOW.pad * S) / ZOOM, ry());
    // if the king is behind the pyramid, draw the pyramid over him
    if (ry() < PYR.cy && Math.abs(rx() - PYR.cx) < 90 && IMG.world) {
      ctx.save(); ctx.beginPath();
      PYR_POLY.forEach(([px, py], i) => { const X = sx(px * ZOOM), Y = sy(py * ZOOM); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
      ctx.closePath(); ctx.clip();
      ctx.drawImage(IMG.world, Math.round(cam.x), Math.round(cam.y), W, H, 0, 0, W, H); ctx.restore();
    }
  }
 
  /* ---------------- TREES ----------------
     Like the water, the game finds the trees by itself: it scans overworld.jpg once and marks every green pixel.
     For each vertical run of green, the bottom ~22px is the trunk / lowest branches = SOLID (he can't walk into it).
     The rest of the tree top is just "in front of the road": if he walks behind a tree (his feet are NORTH of that
     tree's base) the tree is drawn over him, so he never walks through a tree any more.
     Tune: TREE.BASE (how much of the tree bottom is solid). */
  /*TREES-BEGIN*/
  function computeTrees(d) {                                           // d = RGBA pixels of overworld.jpg (MW x MH)
    const N = MW * MH, green = new Uint8Array(N);
    for (let i = 0, j = 0; i < N; i++, j += 4) {
      const r = d[j], g = d[j + 1], b = d[j + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), dl = mx - mn;
      if (mx === 0 || dl * 255 / mx <= 55 || !(g >= r - 2 && g > b + 6)) continue;
      let h = mx === r ? 60 * (((g - b) / dl) % 6) : mx === g ? 60 * ((b - r) / dl + 2) : 60 * ((r - g) / dl + 4);
      if (h < 0) h += 360;
      if (h >= 62 && h <= 176) green[i] = 1;
    }
    const morph = (src, dil) => {                                      // 3x3 dilate (dil=1) / erode (dil=0), separable
      const tmp = new Uint8Array(N), out = new Uint8Array(N);
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
        const i = y * MW + x; let v = src[i];
        if (dil) { if ((x > 0 && src[i - 1]) || (x < MW - 1 && src[i + 1])) v = 1; }
        else if ((x > 0 && !src[i - 1]) || (x < MW - 1 && !src[i + 1])) v = 0;
        tmp[i] = v;
      }
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
        const i = y * MW + x; let v = tmp[i];
        if (dil) { if ((y > 0 && tmp[i - MW]) || (y < MH - 1 && tmp[i + MW])) v = 1; }
        else if ((y > 0 && !tmp[i - MW]) || (y < MH - 1 && !tmp[i + MW])) v = 0;
        out[i] = v;
      }
      return out;
    };
    const g2 = morph(morph(green, 1), 0);                              // close tiny gaps inside the foliage
    const bot = new Int16Array(N).fill(-1);                            // bottom row of the vertical green run each pixel belongs to
    for (let y = MH - 1; y >= 0; y--) for (let x = 0; x < MW; x++) {
      const i = y * MW + x;
      if (g2[i]) bot[i] = (y < MH - 1 && g2[i + MW]) ? bot[i + MW] : y;
    }
    const solid0 = new Uint8Array(N);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const i = y * MW + x; if (g2[i] && bot[i] - y <= TREE.BASE) solid0[i] = 1; }
    return { green: g2, bot, solid: morph(solid0, 1) };
  }
  /*TREES-END*/
  function buildTrees() {
    const img = IMG.map; if (!img) return;
    const c = document.createElement('canvas'); c.width = MW; c.height = MH;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, MW, MH);
    try { Object.assign(TREE, computeTrees(x.getImageData(0, 0, MW, MH).data), { ok: true }); } catch (e) {}
  }
  const occC = document.createElement('canvas'), octx = occC.getContext('2d');
  const occM = document.createElement('canvas'), omx = occM.getContext('2d');
  function drawTreeOcclusion(bx0, by0, bx1, by1, feetY) {              // box in MAP pixels around the king
    if (!TREE.ok || !IMG.world) return;
    bx0 = Math.max(0, Math.floor(bx0)); by0 = Math.max(0, Math.floor(by0)); bx1 = Math.min(MW, Math.ceil(bx1)); by1 = Math.min(MH, Math.ceil(by1));
    const w = bx1 - bx0, h = by1 - by0; if (w <= 0 || h <= 0) return;
    const id = omx.createImageData(w, h), px = id.data; let any = false;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (by0 + y) * MW + bx0 + x;
      if (TREE.green[i] && TREE.bot[i] > feetY + 3) { px[(y * w + x) * 4 + 3] = 255; any = true; }
    }
    if (!any) return;
    occM.width = w; occM.height = h; omx.putImageData(id, 0, 0);
    const Wd = Math.ceil(w * ZOOM), Hd = Math.ceil(h * ZOOM), X0 = bx0 * ZOOM - Math.round(cam.x), Y0 = by0 * ZOOM - Math.round(cam.y);
    occC.width = Wd; occC.height = Hd;
    octx.imageSmoothingEnabled = false; octx.drawImage(IMG.world, bx0 * ZOOM, by0 * ZOOM, Wd, Hd, 0, 0, Wd, Hd);
    octx.globalCompositeOperation = 'destination-in'; octx.imageSmoothingEnabled = true; octx.drawImage(occM, 0, 0, Wd, Hd);
    octx.globalCompositeOperation = 'source-over';
    ctx.drawImage(occC, X0, Y0);
  }
  /* ---------------- PORTAL SUCK-IN ----------------
     Pag pinindot ang E: wala nang king sa gitna. Ang swirl picture (assets/portal_swirl.jpg) ay umiikot
     at lumalaki palapit sa screen, habang lalong bumibilis ang pag-ikot, hanggang sakupin ang buong screen.
     Ang gilid ng picture ay laging nasa labas ng screen. */
  const suckW = t => 1.2 + 22 * Math.pow(clamp(t / 4.2, 0, 1), 2.5);    // bilis ng pag-ikot (rad/s), lumalakas
 
  function drawSuckFx() {
    const s = G.suck; if (!s) return;
    const img = IMG.vortex;
    const t = s.t, p = clamp(t / s.dur, 0, 1), a = s.a || 0;
 
    // madilim na background habang lumalaki ang swirl
    ctx.save(); ctx.fillStyle = `rgb(6,2,12)`; ctx.fillRect(0, 0, W, H); ctx.restore();
    if (!img) return;
 
    const HALF = img.width / 2;
    const need = Math.hypot(W, H) / 2 + 40;                              // kailangan para sakupin ang buong screen (kahit sa dulo)
    const Smax = need * 1.15 / HALF;                                     // laki sa dulo: lampas ang gilid
    const grow = Math.pow(p, 2.4);                                       // mabagal muna, tapos biglang papalapit
    const S = .14 + (Smax - .14) * grow;
 
    ctx.save();
    ctx.globalAlpha = clamp(t / .35, 0, 1);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.translate(W / 2, H / 2);
    ctx.rotate(a);
    ctx.scale(S, S);
    ctx.beginPath(); ctx.arc(0, 0, HALF * .97, 0, TAU); ctx.clip();   // laging bilog, hindi square
    ctx.drawImage(img, -HALF, -HALF, img.width, img.height);
    ctx.restore();
 
    // kumikinang na flash sa dulo bago lumipat ng page
    const flash = clamp((p - .85) / .15, 0, 1);
    if (flash > 0) { ctx.save(); ctx.fillStyle = `rgba(255,220,240,${flash * .6})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  }
 
  /* ---------------- COMING OUT OF THE PORTAL ----------------
     After a level the king steps out of the portal: a flash (leaving the vortex), a column of light, rings spreading on the
     ground, sparks, and he pops up from nothing with a little hop. Green light = the realm is cleared. */
  function drawEmerge() {
    const E = G.emerge, t = E.t, col = E.ok ? '110,255,150' : E.p.col;
    const x = sx(P.x), y = sy(P.y), hm = P.hm, py = P.y;
    const fade = clamp(1 - (t - 1.4) / 1.0, 0, 1) * clamp(t / .25, 0, 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {                                              // column of light
      const gy = y - i * 70 + 20, g = ctx.createRadialGradient(x, gy, 0, x, gy, 120);
      g.addColorStop(0, `rgba(${col},${.34 * fade})`); g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g; ctx.fillRect(x - 120, gy - 120, 240, 240);
    }
    ctx.lineWidth = 6;
    for (let j = 0; j < 3; j++) {                                              // rings spreading on the ground
      const ph = t * .9 - j * .3; if (ph < 0 || ph > 1) continue;
      ctx.strokeStyle = `rgba(${col},${(1 - ph) * .8})`; ctx.beginPath(); ctx.ellipse(x, y, 40 + ph * 240, (40 + ph * 240) * .32, 0, 0, TAU); ctx.stroke();
    }
    const tt = t - .35;
    if (tt > 0) for (let i = 0; i < 30; i++) {                                // sparks
      const a = i * 2.399, sp = 110 + (i % 5) * 45, px = x + Math.cos(a) * sp * tt, qy = y - 30 - tt * (70 + (i % 7) * 28) + 190 * tt * tt;
      ctx.fillStyle = `rgba(${col},${clamp(1 - tt / 1.3, 0, 1)})`; ctx.fillRect(px - 4, qy - 4, 8, 8);
    }
    ctx.restore();
    if (t > .3) {                                                              // the king pops out (small -> normal, with a hop)
      const k = clamp((t - .45) / 1.0, 0, 1), eb = 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2);
      ctx.save(); ctx.globalAlpha = clamp((t - .3) / .3, 0, 1);
      P.hm = hm * Math.max(.03, eb * k); P.y = py - Math.sin(k * Math.PI) * hm * ZOOM * .35;
      drawPlayer();
      P.hm = hm; P.y = py; ctx.restore();
    }
    const fl = clamp(1 - t / .9, 0, 1);                                         // flash when he leaves the vortex
    if (fl > 0) { ctx.save(); ctx.fillStyle = `rgba(255,220,240,${fl})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  }
  function drawMotes() {
    ctx.save(); ctx.fillStyle = '#cfe9ff';
    for (const m of motes) { ctx.globalAlpha = .18 + .3 * Math.sin(G.T * 1.6 + m.p); ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function drawPrompt() {
    const p = G.leaving || G.mapOpen || G.suck ? null : nearPortal(); if (!p) return;
    const x = sx(p.x * ZOOM), y = sy(p.y * ZOOM) - 400 + Math.sin(G.T * 4) * 5;
    ctx.save(); ctx.textAlign = 'center';
    ctx.font = "26px 'Press Start 2P', monospace"; const w = ctx.measureText(p.name).width + 70;
    ctx.fillStyle = 'rgba(14,6,36,.82)'; ctx.fillRect(x - w / 2, y - 40, w, 116);
    ctx.strokeStyle = `rgb(${p.col})`; ctx.lineWidth = 4; ctx.strokeRect(x - w / 2, y - 40, w, 116);
    ctx.fillStyle = '#fff'; ctx.fillText(p.name, x, y + 4);
    ctx.font = "16px 'Press Start 2P', monospace"; ctx.fillStyle = '#ffd24a';
    if (cleared(p.id)) { ctx.fillStyle = '#6dff9a'; ctx.fillText('CLEARED', x, y + 52); }
    else ctx.fillText(matchMedia('(pointer:coarse)').matches ? 'TAP ACT TO ENTER' : 'PRESS E TO ENTER', x, y + 52);
    ctx.restore();
  }
  /* ---------------- HUD (same as the one in game_3759df_1.js) ----------------
     Coin, hearts and gear are the same as in the levels. The scroll counter is per level,
     so it is hidden on the overworld unless SHOW_SCROLLS is set to true. */
  const SHOW_SCROLLS = false;
  const COIN_W = 200;                                                   // coin HUD width on screen (px), same as the levels
  const COIN_EXTRA = 80, COIN_SLICE = .8;                               // how far the coin plate stretches, and where
  const COIN_TEXT = { x: .5, y: .5 };                                   // where the coin number sits inside the coin picture (0-1)
  const hov = { gear: 0, gearOn: false, bag: 0, bagOn: false };
  function drawCoinPlate(im, x, y, s) {
    const sw = im.width, sh = im.height, cut = Math.round(sw * COIN_SLICE), mid = Math.max(2, Math.round(sw * .02));
    ctx.drawImage(im, 0, 0, cut, sh, x, y, cut * s, sh * s);
    ctx.drawImage(im, cut, 0, mid, sh, x + cut * s, y, mid * s + COIN_EXTRA, sh * s);
    ctx.drawImage(im, cut + mid, 0, sw - cut - mid, sh, x + (cut + mid) * s + COIN_EXTRA, y, (sw - cut - mid) * s, sh * s);
  }
  function drawHUD() {
    const hs = HUD.health;
    IMG.hud_health && ctx.drawImage(IMG.hud_health, hs.x, hs.y);
 
    // hearts: the health the king left the last level with (saved in localStorage 'cc_hp')
    let hp = HUD.maxHearts;
    try { const v = parseFloat(localStorage.getItem('cc_hp')); if (!isNaN(v)) hp = clamp(v, 0, HUD.maxHearts); } catch (e) {}
    const base = IMG.heart_empty || IMG.heart_full;
    for (let i = 0; i < HUD.maxHearts && base; i++) {
      const frac = clamp(hp - i, 0, 1);                                 // 0 = empty, 1 = full, between = partly drained
      let sc = 1;
      if (frac > 0 && hp <= 1 && i === 0) sc += .09 * Math.max(0, Math.sin(G.T * 7));   // last heart beats
      const cx = hs.x + HUD.slotX - HUD.pad + base.width / 2 + i * HUD.slotPitch, cy = hs.y + HUD.slotY - HUD.pad + base.height / 2;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
      if (IMG.heart_empty) ctx.drawImage(IMG.heart_empty, -base.width / 2, -base.height / 2);
      if (frac > 0 && IMG.heart_full) {
        ctx.beginPath(); ctx.rect(-base.width / 2, -base.height / 2, base.width * frac, base.height); ctx.clip();
        ctx.drawImage(IMG.heart_full, -base.width / 2, -base.height / 2);
      }
      ctx.restore();
    }
 
    // coin plate + coin total (collected in the levels, saved in localStorage 'cc_coins')
    const coinIm = IMG.hud_coin, coinS = coinIm ? COIN_W / coinIm.width : 1;
    const cw = coinIm ? coinIm.width * coinS : 260, ch = coinIm ? coinIm.height * coinS : 90;
    coinIm && drawCoinPlate(coinIm, HUD.coin.x, HUD.coin.y, coinS);
    if (SHOW_SCROLLS) {                                                 // scroll counter below the coin: [scroll] 0/6
      const sIm = IMG.hud_solved, iH = 56, iS = sIm ? iH / sIm.height : 1, iW = sIm ? sIm.width * iS : 0;
      const ix = HUD.coin.x + 6, iy = HUD.coin.y + ch + 10;
      if (sIm) ctx.drawImage(sIm, ix, iy, iW, iH);
      ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = "26px 'Press Start 2P', monospace";
      ctx.lineWidth = 6; ctx.strokeStyle = '#12082b'; ctx.fillStyle = '#fff';
      const txt = CCBag.solved() + '/' + CCBag.need, tx = ix + iW + 10, ty = iy + iH / 2;
      ctx.strokeText(txt, tx, ty); ctx.fillText(txt, tx, ty); ctx.restore();
    }
    {
      let n = 0; try { n = parseInt(localStorage.getItem('cc_coins') || '0', 10) || 0; } catch (e) {}
      ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = "30px 'Press Start 2P', monospace";
      ctx.lineWidth = 6; ctx.strokeStyle = '#12082b'; ctx.fillStyle = '#ffd24a';
      const tx = HUD.coin.x + cw * COIN_TEXT.x, ty = HUD.coin.y + ch * COIN_TEXT.y;
      if (n > 0) { ctx.strokeText(n, tx, ty); ctx.fillText(n, tx, ty); }   // at 0 the "0" already printed on hud_coin.png shows
      ctx.restore();
    }
 
    // settings gear (spins a little on hover)
    if (IMG.hud_gear) {
      const g = HUD.gear; hov.gear += ((hov.gearOn ? 1 : 0) - hov.gear) * .25;
      ctx.save(); ctx.translate(g.x + g.w / 2, g.y + g.h / 2); ctx.rotate(hov.gear * G.T * .8); ctx.scale(1 + hov.gear * .1, 1 + hov.gear * .1);
      ctx.drawImage(IMG.hud_gear, -g.w / 2, -g.h / 2); ctx.restore();
    }
 
    // inventory bag under the gear
    if (IMG.inventory_bag) {
      const b = HUD.bag;
      ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.drawImage(IMG.inventory_bag, -b.w / 2, -b.h / 2, b.w, b.h); ctx.restore();
    }
  }
  function drawOverlay() {
    if (G.toastT > 0) {
      ctx.save(); ctx.globalAlpha = clamp(G.toastT * 2, 0, 1); ctx.textAlign = 'center'; ctx.font = "28px 'Press Start 2P', monospace";
      const w = ctx.measureText(G.toast).width + 80; ctx.fillStyle = 'rgba(14,6,36,.88)'; ctx.fillRect(W / 2 - w / 2, 880, w, 90);
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 4; ctx.strokeRect(W / 2 - w / 2, 880, w, 90);
      ctx.fillStyle = '#fff'; ctx.fillText(G.toast, W / 2, 938); ctx.restore();
    }
    if (G.banner > 0 && !G.mapOpen) {
      ctx.save(); ctx.globalAlpha = clamp(G.banner, 0, 1); ctx.textAlign = 'center'; ctx.font = "56px 'Press Start 2P', monospace";
      ctx.shadowColor = '#ffb400'; ctx.shadowBlur = 30; ctx.fillStyle = '#ffd24a'; ctx.fillText('MAP COMPLETE!', W / 2, 300);
      ctx.shadowBlur = 0; ctx.font = "20px 'Press Start 2P', monospace"; ctx.fillStyle = '#fff'; ctx.fillText('THE WHOLE WORLD IS REVEALED', W / 2, 350); ctx.restore();
    }
    if (G.leaving) { ctx.fillStyle = `rgba(255,255,255,${clamp(G.fade, 0, 1)})`; ctx.fillRect(0, 0, W, H); }
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    drawWorld(); drawWater();
    if (VIEW.dim) drawDim();                        // darker world (portals + king are drawn after it, so they stay bright)
    if (VIEW.fogDrift) drawFogDrift();
    drawPortalsFx(); drawRealmFx();
    if (VIEW.darkness) drawDarkness();
    if (G.suck) drawSuckFx(); else if (!G.leaving) { G.emerge ? drawEmerge() : drawPlayer(); }
    drawMotes();
    if (VIEW.vignette) ctx.drawImage(vig, 0, 0, W, H);
    if (showBlock) drawBlockDebug();
    drawPrompt();
    if (G.mapOpen) drawFullMap();
    if (!G.suck) drawHUD();                        // drawn once, on top of the world map
    drawOverlay();
  }
  const vig = (() => {
    const c = document.createElement('canvas'); c.width = 960; c.height = 540; const x = c.getContext('2d');
    const g = x.createRadialGradient(480, 270, 240, 480, 270, 640);
    g.addColorStop(0, 'rgba(8,3,22,0)'); g.addColorStop(1, 'rgba(8,3,22,.7)'); x.fillStyle = g; x.fillRect(0, 0, 960, 540); return c;
  })();
 
  /* ---------------- update / frame ---------------- */
  function update(dt) {
    G.T += dt;
    updatePlayer(dt);
    updateAtk(dt);
    if (G.emerge) { G.emerge.t += dt; if (G.emerge.t >= G.emerge.dur) G.emerge = null; }
    if (G.suck) {                                          // vortex: pag tapos, fade out at load ng level
      G.suck.t += dt; G.suck.a = (G.suck.a || 0) + suckW(G.suck.t) * dt;
      if (G.suck.t >= G.suck.dur) { const u = G.suck.url; G.suck = null; G.leaving = u; G.fade = 0; }
    }
    P.hm += (kingHeight() - P.hm) * Math.min(1, dt * 8);               // smooth size change
    // camera follows the king (smooth), never shows outside the map
    const tx = clamp(P.x - W / 2, 0, WW - W), ty = clamp(P.y - 60 - H / 2, 0, WH - H);
    const k = Math.min(1, dt * 6); cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
    updateExplore(dt);
    if (complete && G.finishT < 90) {                                    // fill the rest of the map with a growing circle of light
      G.finishT += dt; const r = G.finishT * 700;
      paintReveal(rx(), ry(), r);
      if (G.finishT > 2.2) { rctx.fillStyle = '#fff'; rctx.fillRect(0, 0, RW, RH); maskedDirty = true; G.finishT = 99; setTimeout(openMap, 600); }
    }
    G.toastT = Math.max(0, G.toastT - dt); G.banner = Math.max(0, G.banner - dt);
    if (G.mapOpen) G.mapT += dt;
    for (const m of motes) { m.x += m.vx * dt; m.y += m.vy * dt; if (m.y < -5) { m.y = H + 5; m.x = rnd(0, W); } if (m.x < -5) m.x = W + 5; if (m.x > W + 5) m.x = -5; }
    updateRealmFx(dt);
    refreshMasked();
    if (saveDirty && performance.now() - lastSave > 1500) save();
    if (G.leaving) { G.fade += dt * 1.6; if (G.fade >= 1.1) { save(); location.href = G.leaving; G.leaving = null; } }
  }
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.033, (now - last) / 1000); last = now;
    if (!G.paused) update(dt);
    draw();
    requestAnimationFrame(frame);
  }
 
  /* ---------------- pause / pointer ---------------- */
  addEventListener('cc:pause', () => { G.paused = true; });
  addEventListener('cc:resume', () => { G.paused = false; last = performance.now(); });
  const toDesign = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  const inGear = (x, y) => { const g = HUD.gear; return x > g.x && x < g.x + g.w && y > g.y && y < g.y + g.h; };
  const inBag = (x, y) => { const b = HUD.bag; return x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h; };
  cv.addEventListener('pointermove', e => {
    const [x, y] = toDesign(e); hov.gearOn = inGear(x, y); hov.bagOn = inBag(x, y);
    cv.style.cursor = hov.gearOn || hov.bagOn || G.mapOpen ? 'pointer' : 'default';
  });
  cv.addEventListener('pointerdown', e => {
    const [x, y] = toDesign(e);
    if (G.mapOpen) { closeMap(); return; }
    if (inGear(x, y)) { CC.click(); window.CCPause && CCPause.toggle(); }
    else if (inBag(x, y)) openBag();
  });
 
  /* ---------------- touch controls (phones/tablets) ----------------
     Same layout as the level: a joystick on the left (walk in any direction), and on the right
     MAP (top), BAG (left), ACT (right). The bottom slot is left empty to keep the same diamond shape. */
  if (matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0 || 'ontouchstart' in window) {
    const css = document.createElement('style');
    css.textContent = `
      #ccTouch{position:fixed;inset:0;pointer-events:none;z-index:50;font-family:'Press Start 2P',monospace;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
      #ccTouch .ct-stick{position:absolute;left:max(3vw,env(safe-area-inset-left));bottom:max(3vh,env(safe-area-inset-bottom));
        width:clamp(120px,24vmin,200px);height:clamp(120px,24vmin,200px);border-radius:50%;box-sizing:border-box;
        background:radial-gradient(circle,rgba(20,10,50,.35) 55%,rgba(123,77,255,.22) 100%);
        border:3px solid rgba(255,210,74,.75);box-shadow:0 0 0 3px rgba(18,8,43,.6),0 0 18px rgba(123,77,255,.45);
        pointer-events:auto;touch-action:none}
      #ccTouch .ct-arrow{position:absolute;color:#ffd24a;opacity:.75;font-size:clamp(10px,2.2vmin,16px);pointer-events:none}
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
      #ccTouch .ct-act{background:rgba(255,210,74,.18);color:#ffd24a}`;
    document.head.appendChild(css);
 
    const root = document.createElement('div'); root.id = 'ccTouch';
    root.innerHTML =
      '<div class="ct-stick">' +
        '<span class="ct-arrow" style="top:12%;left:50%;transform:translateX(-50%)">&#9650;</span>' +
        '<span class="ct-arrow" style="bottom:12%;left:50%;transform:translateX(-50%)">&#9660;</span>' +
        '<span class="ct-arrow" style="left:9%;top:50%;transform:translateY(-50%)">&#9664;</span>' +
        '<span class="ct-arrow" style="right:9%;top:50%;transform:translateY(-50%)">&#9654;</span>' +
        '<div class="ct-knob"></div>' +
      '</div>' +
      '<div class="ct-cluster">' +
        '<button class="ct-btn" data-k="map" style="grid-row:1;grid-column:2">MAP</button>' +
        '<button class="ct-btn" data-k="bag" style="grid-row:2;grid-column:1">BAG</button>' +
        '<button class="ct-btn ct-act" data-k="act" style="grid-row:2;grid-column:3">ACT</button>' +
      '</div>';
    document.body.appendChild(root);
 
    /* joystick: drag the ring in any direction to walk */
    const stick = root.querySelector('.ct-stick'), knob = root.querySelector('.ct-knob');
    let stickId = null;
    const moveStick = e => {
      const r = stick.getBoundingClientRect(), R = r.width / 2;
      const dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
      const d = Math.min(R * .55, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
      knob.style.transform = 'translate(' + Math.cos(a) * d + 'px,' + Math.sin(a) * d + 'px)';
      const nx = dx / R, ny = dy / R;
      held.left = nx < -.22; held.right = nx > .22; held.up = ny < -.22; held.down = ny > .22;
    };
    const releaseStick = () => {
      stickId = null; held.left = held.right = held.up = held.down = false; knob.style.transform = '';
    };
    stick.addEventListener('pointerdown', e => { e.preventDefault(); stickId = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e); });
    stick.addEventListener('pointermove', e => { if (e.pointerId === stickId) { e.preventDefault(); moveStick(e); } });
    stick.addEventListener('pointerup', e => { if (e.pointerId === stickId) releaseStick(); });
    stick.addEventListener('pointercancel', e => { if (e.pointerId === stickId) releaseStick(); });
 
    /* MAP / BAG / ACT buttons */
    root.querySelectorAll('.ct-btn').forEach(b => {
      const k = b.dataset.k;
      const on = e => {
        e.preventDefault(); b.classList.add('down');
        if (k === 'act') interact(); else if (k === 'map') toggleMap(); else if (k === 'bag') CCBag.open();
      };
      const off = e => { e.preventDefault(); b.classList.remove('down'); };
      b.addEventListener('pointerdown', on);
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('pointerleave', off);
    });
  }
 
  document.addEventListener('visibilitychange', () => { if (document.hidden) { held.left = held.right = held.up = held.down = false; } });
 
  /* ---------------- FULL SCREEN ----------------
     The game goes full screen on your first click / key press (browsers only allow it after a click).
     Press F to turn full screen on / off. (Esc leaves full screen too.) */
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  function goFullscreen() {
    const d = document.documentElement, f = d.requestFullscreen || d.webkitRequestFullscreen; if (!f) return;
    try { const r = f.call(d); r && r.catch && r.catch(() => {}); } catch (e) {}
  }
  function toggleFullscreen() {
    if (!fsEl()) { goFullscreen(); return; }
    try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {}
  }
  let fsTried = false;
  const autoFullscreen = e => {
    const touch = matchMedia('(pointer:coarse)').matches;
    if ((fsTried && !touch) || e.code === 'Escape' || e.code === 'KeyF') return;
    fsTried = true; if (!fsEl()) goFullscreen();
  };
  addEventListener('pointerdown', autoFullscreen); addEventListener('keydown', autoFullscreen);
 
  CCBag.setOptions({
    canOpen: () => !G.paused && !G.mapOpen && !G.leaving,
    paused: () => G.paused
  });
  addEventListener('cc:bagopen', () => { for (const k in keys) keys[k] = false; held.left = held.right = held.up = held.down = false; });
 
  /* ---------------- go ---------------- */
  CCBag.clear();                                                      // unsolved scrolls stay in the level they came from
  load();
  paintReveal(START.x, START.y, 175);
  Promise.race([Promise.all([loadImg('map', 'assets/overworld.jpg'), loadImg('world', 'assets/world.jpg'), loadImg('kow', A + 'king-ow.png'), loadImg('katk', A + 'king-atk.png'),
               loadImg('block', 'assets/blockers.png'), loadImg('vortex', 'assets/portal_swirl.jpg'), ...NAMES.map(n => loadImg(n, A + n + '.png')),
               ]), new Promise(r => setTimeout(r, 12000))]).then(() => {
    cam.x = clamp(P.x - W / 2, 0, WW - W); cam.y = clamp(P.y - 60 - H / 2, 0, WH - H);
    try { buildMask(); } catch (e) { console.warn('mask off:', e); }
    buildWater(); buildTrees();
    P.hm = kingHeight();
    maskedDirty = true; refreshMasked(true);
    requestAnimationFrame(t => { last = t; frame(t); });
  });
})();
