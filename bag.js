/* =========================================================
   Calculus Adventure - INVENTORY + SCROLL QUIZ (bag.js)
   Shared by the game and the overworld. Scrolls are saved in the browser,
   so the scrolls you pick up in the level are still in your bag on the overworld.
   Load this BEFORE game.js / overworld.js. Exposes window.CCBag.
   ========================================================= */
(() => {
  'use strict';
  const KEY = 'cc_bag', QUIZ_TIME = 60;                              // seconds per question
  const BAG_COLS = [202, 321, 440, 558, 677], BAG_ROWS = [296, 416], BAG_PX = 980;   // slots on assets/bag_window.png

  /* ---- calculus questions. c[0] is always the correct answer; the order is shuffled when shown ---- */
  const QUIZ = [
    /* ---- easy limits: plug in the number (or factor and cancel) ---- */
    { q: 'lim (x→2) of (x + 4) = ?', c: ['6', '4', '2', '8'], h: 'Plug in x = 2: 2 + 4.' },
    { q: 'lim (x→3) of (2x − 1) = ?', c: ['5', '6', '3', '2'], h: 'Plug in x = 3: 2(3) − 1.' },
    { q: 'lim (x→1) of (x² + 2) = ?', c: ['3', '1', '2', '4'], h: 'Plug in x = 1: 1² + 2.' },
    { q: 'lim (x→5) of 7 = ?', c: ['7', '5', '0', '35'], h: 'A constant stays the same no matter what x is.' },
    { q: 'lim (x→0) of (x + 3) = ?', c: ['3', '0', '1', 'x'], h: 'Plug in x = 0.' },
    { q: 'lim (x→3) of (x² − 9)/(x − 3) = ?', c: ['6', '0', '3', '9'], h: 'Factor x² − 9 = (x − 3)(x + 3), then cancel (x − 3).' },
    { q: 'lim (x→2) of (x² − 4)/(x − 2) = ?', c: ['4', '0', '2', 'Does not exist'], h: 'Factor x² − 4 = (x − 2)(x + 2), then cancel.' },
    { q: 'lim (x→1) of (x² − 1)/(x − 1) = ?', c: ['2', '0', '1', 'Does not exist'], h: 'x² − 1 = (x − 1)(x + 1).' },
    { q: 'lim (x→∞) of 1/x = ?', c: ['0', '1', '∞', '−1'], h: 'When x gets very big, 1 divided by it gets very small.' },

    /* ---- easy derivatives: power rule, constants, and adding terms ---- */
    { q: 'd/dx (x²) = ?', c: ['2x', 'x', '2', 'x²'], h: 'Power rule: bring the 2 down, then lower the power by 1.' },
    { q: 'd/dx (x³) = ?', c: ['3x²', '3x', 'x²', 'x³'], h: 'Bring the 3 down and lower the power by 1.' },
    { q: 'd/dx (x) = ?', c: ['1', 'x', '0', 'x²'], h: 'x is the same as x¹, so the power comes down as 1.' },
    { q: 'd/dx (5x) = ?', c: ['5', '5x', 'x', '0'], h: 'A number times x: the derivative is just that number.' },
    { q: 'd/dx (4) = ?', c: ['0', '4', '1', 'x'], h: 'A constant does not change, so its derivative is 0.' },
    { q: 'd/dx (x² + 5) = ?', c: ['2x', '2x + 5', 'x + 5', '5'], h: 'The 5 is a constant, so it disappears.' },
    { q: 'd/dx (x² + 3x) = ?', c: ['2x + 3', 'x + 3', '2x', 'x² + 3'], h: 'Differentiate each term separately.' },
    { q: 'd/dx (x³ + x) = ?', c: ['3x² + 1', '3x + 1', 'x² + 1', '3x²'], h: 'x³ gives 3x², and x gives 1.' },
    { q: 'd/dx (6x² − 2x) = ?', c: ['12x − 2', '6x − 2', '12x²', '6x'], h: '6x² gives 12x, and −2x gives −2.' },
    { q: 'What is the slope of f(x) = x² at x = 2?', c: ['4', '2', '2x', '8'], h: 'f′(x) = 2x. Plug in x = 2.' },
    { q: 'What is the slope of f(x) = 3x?', c: ['3', '3x', 'x', '0'], h: 'It is a straight line, so the slope is the number in front of x.' }
  ];

  /* ---- saved bag: [{ q: question index, missed: bool }] ---- */
  const load = () => {
    try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.filter(x => x && QUIZ[x.q]) : []; }
    catch (e) { return []; }
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {} };
  let items = load();
  let quizBag = [];
  const pickIndex = () => { if (!quizBag.length) quizBag = QUIZ.map((_, i) => i).sort(() => Math.random() - .5); return quizBag.pop(); };

  /* ---- page hooks (set with CCBag.setOptions) ---- */
  let opts = { canOpen: () => true, paused: () => false, onSolved: null, sfx: null };
  let isOpenFlag = false, state = null;                                // state = the question being answered (or null = inventory)

  /* ---- styles + DOM ---- */
  const css = document.createElement('style');
  css.textContent = `
    #quiz{position:fixed;inset:0;z-index:600;display:none;align-items:center;justify-content:center;background:rgba(6,2,16,.78);font-family:'Press Start 2P',monospace;color:#fff}
    #quiz.on{display:flex}
    #quiz .qz-box{width:min(92vw,980px);min-height:min(78vh,720px);box-sizing:border-box;padding:clamp(44px,8vh,80px) clamp(70px,10vw,130px);
                  background:url(assets/quiz_paper.png) center / 100% 100% no-repeat;border:none;box-shadow:none;color:#2a1608;text-align:center;max-height:94vh;max-height:94dvh;overflow:auto}
    #quiz .qz-box.shake{animation:qzShake .35s}
    @keyframes qzShake{20%{transform:translateX(-12px)}40%{transform:translateX(12px)}60%{transform:translateX(-8px)}80%{transform:translateX(8px)}}
    #quiz .qz-title{color:#2a1608;font-size:clamp(14px,2.4vw,26px);margin-bottom:10px}
    #quiz .qz-sub{color:#6b4a22;font-size:clamp(8px,1.1vw,12px);margin-bottom:clamp(12px,2vw,24px)}
    #quiz .qz-q{font-size:clamp(12px,2vw,22px);line-height:1.7;margin-bottom:clamp(12px,2vw,24px);padding:12px;background:rgba(255,255,255,.35);border:2px solid #b07a3a;color:#2a1608}
    #quiz .qz-ch{display:grid;grid-template-columns:1fr 1fr;gap:clamp(8px,1.4vw,16px)}
    @media (max-width:560px){#quiz .qz-ch{grid-template-columns:1fr}}
    #quiz button{font:inherit;font-size:clamp(10px,1.6vw,18px);padding:clamp(10px,1.6vw,18px);color:#2a1608;background:#f6e3b4;border:3px solid #8a5a2b;cursor:pointer;text-align:left;line-height:1.5}
    #quiz button b{color:#a0521a;margin-right:.6em}
    #quiz button:hover:not(:disabled){background:#ffe9bd}
    #quiz button.good{background:#1f8a3a;border-color:#9dffb0;color:#fff}
    #quiz button.bad{background:#7a1c2c;border-color:#ff6a85;color:#fff;opacity:.7;cursor:default}
    #quiz .qz-msg{min-height:3.6em;margin-top:clamp(10px,1.6vw,18px);font-size:clamp(8px,1.2vw,13px);line-height:1.8;color:#7a3b00}
    #quiz .qz-timer{position:fixed;left:2.5vw;top:2.5vh;padding:.6em 1em;background:#fff3f8;border:4px solid #7b4dff;box-shadow:0 0 0 3px #3a0f7a;color:#3a0f7a;font-size:clamp(16px,2.6vw,30px);pointer-events:none}
    #quiz .qz-fb{position:fixed;left:50%;top:50%;width:min(40vw,420px);transform:translate(-50%,-50%);pointer-events:none;animation:qzPop .45s ease-out}
    @keyframes qzPop{from{transform:translate(-50%,-50%) scale(.3);opacity:0}to{transform:translate(-50%,-50%) scale(1);opacity:1}}
    #quiz .bag-win{position:relative;width:min(74vh,760px);aspect-ratio:1/1}
    #quiz .bag-art{display:block;width:100%;height:100%;image-rendering:pixelated;user-select:none;pointer-events:none}
    #quiz .bag-slot{position:absolute;width:10.2%;height:9.9%;padding:0;border:none;background:transparent;cursor:pointer}
    #quiz .bag-slot img{width:78%;height:78%;margin:11%;image-rendering:pixelated;pointer-events:none}
    #quiz .bag-slot:hover{background:rgba(255,220,150,.18)}
    #quiz .bag-msg{position:absolute;left:22%;right:22%;top:56%;text-align:center;color:#fbe7c6;font-size:clamp(7px,1.05vw,12px);line-height:1.6}
    #quiz .bag-close{position:absolute;left:50%;top:66%;transform:translateX(-50%);font:inherit;font-size:clamp(8px,1.1vw,12px);padding:.5em 1em;color:#fff;background:#8a3a2a;border:3px solid #ffd9b0;cursor:pointer}`;
  css.textContent += `
    #quiz .inv-win{--u:min(92vw,165vh);position:relative;width:var(--u);aspect-ratio:16/9}
    #quiz .inv-art{display:block;width:100%;height:100%;user-select:none;pointer-events:none}
    #quiz .inv-tab,#quiz .inv-x,#quiz .inv-cell,#quiz .inv-buy{position:absolute;padding:0;border:none;background:transparent;cursor:pointer}
    #quiz .inv-tab,#quiz .inv-x,#quiz .inv-cell,#quiz .inv-buy{outline:none;-webkit-tap-highlight-color:transparent;box-shadow:none}
    #quiz button.inv-tab:hover:not(:disabled),#quiz button.inv-x:hover:not(:disabled),#quiz button.inv-buy:hover:not(:disabled),#quiz button.inv-cell:hover:not(:disabled),
    #quiz button.inv-tab:active,#quiz button.inv-x:active,#quiz button.inv-buy:active,#quiz button.inv-cell:active,
    #quiz button.inv-tab:focus,#quiz button.inv-x:focus,#quiz button.inv-buy:focus,#quiz button.inv-cell:focus{background:transparent;outline:3px solid #ff3b3b;outline-offset:-3px}
    #quiz .inv-cell{width:10.4%;height:15%;border-radius:calc(var(--u) * .014)}
    #quiz .inv-tab{border-radius:calc(var(--u) * .014)}
    #quiz .inv-x{border-radius:calc(var(--u) * .01)}
    #quiz .inv-buy{border-radius:calc(var(--u) * .018)}
    #quiz .inv-cell img{position:absolute;left:14%;top:14%;width:72%;height:72%;object-fit:contain;image-rendering:pixelated;pointer-events:none}
    #quiz .inv-cell b{position:absolute;right:6%;bottom:4%;color:#fff;font-weight:normal;font-size:clamp(9px,1.3vw,16px);text-shadow:0 2px 0 #000;pointer-events:none}
    #quiz .inv-buy{width:28.4%;height:32.7%}
    #quiz .inv-msg{position:absolute;left:0;right:0;top:100%;margin-top:1.4vh;text-align:center;color:#fbe7c6;font-size:clamp(8px,1.2vw,14px);line-height:1.8}`;
  document.head.appendChild(css);
  const qz = document.createElement('div'); qz.id = 'quiz'; document.body.appendChild(qz);

  /* ---- timer ---- */
  function clearTimer() { if (state && state.timer) { clearInterval(state.timer); state.timer = null; } }
  function renderTimer(sec) {
    const el = qz.querySelector('.qz-timer'); if (!el) return;
    el.textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  }
  function startTimer(Q) {
    Q.left = QUIZ_TIME; renderTimer(Q.left);
    Q.timer = setInterval(() => {
      if (opts.paused()) return;
      Q.left--; renderTimer(Q.left);
      if (Q.left <= 0) timeUp(Q);
    }, 1000);
  }
  function timeUp(Q) {                                                 // out of time = wrong; the scroll stays in the bag
    if (Q.done) return; Q.done = true; clearTimer();
    qz.querySelectorAll('button').forEach(b => b.disabled = true);
    Q.entry.missed = true; opts.sfx && opts.sfx.wrong && opts.sfx.wrong(); feedback(false);
    if (Q.direct) { const k = items.indexOf(Q.entry); if (k >= 0) items.splice(k, 1); save(); }          // solve-now scroll: out of time = it crumbles, find another
    const msg = qz.querySelector('.qz-msg'); if (msg) msg.textContent = Q.direct ? "TIME'S UP! THE SCROLL TURNED TO DUST. FIND ANOTHER ONE! HINT: " + Q.p.h : "TIME'S UP! HINT: " + Q.p.h;
    setTimeout(() => { if (state === Q) close(); }, 1500);
  }

  /* ---- check (right) / X (wrong) picture ---- */
  function feedback(ok) {
    qz.querySelectorAll('.qz-fb').forEach(f => f.remove());
    const fb = document.createElement('img');
    fb.className = 'qz-fb'; fb.src = ok ? 'assets/feedback_correct.png' : 'assets/feedback_wrong.png';
    qz.appendChild(fb);
    setTimeout(() => fb.remove(), ok ? 1100 : 900);
  }

  /* ---- potions + shop. Coins are shared with the level through localStorage 'cc_coins' ---- */
  const POT_KEY = 'cc_potions';
  const SHOP = [
    { id: 'hs', name: 'HEALTH POTION (S)', price: 50,  icon: 'assets/potions/potion_hs.png', kind: 'health', amt: 1 },
    { id: 'hl', name: 'HEALTH POTION (L)', price: 100, icon: 'assets/potions/potion_hl.png', kind: 'health', amt: 2 },
    { id: 'ss', name: 'SPEED POTION (S)',  price: 50,  icon: 'assets/potions/potion_ss.png', kind: 'speed',  amt: 6 },
    { id: 'sl', name: 'SPEED POTION (L)',  price: 100, icon: 'assets/potions/potion_sl.png', kind: 'speed',  amt: 10 }
  ];
  const SHOP_CARDS = [[19.5, 20.8], [52.7, 20.8], [19.5, 56.7], [52.7, 56.7]];        // top-left of each card on shop_window.png (%)
  const INV_COLS = [24.5, 37.2, 50.0, 62.7, 75.4], INV_ROWS = [27.5, 46.5, 65.5, 83.1];  // slot centres on inventory_window.png (%)
  const loadPots = () => { try { const v = JSON.parse(localStorage.getItem(POT_KEY) || '{}'); return { hs: +v.hs || 0, hl: +v.hl || 0, ss: +v.ss || 0, sl: +v.sl || 0 }; } catch (e) { return { hs: 0, hl: 0, ss: 0, sl: 0 }; } };
  let pots = loadPots();
  const savePots = () => { try { localStorage.setItem(POT_KEY, JSON.stringify(pots)); } catch (e) {} };
  const getCoins = () => { try { return Math.max(0, parseInt(localStorage.getItem('cc_coins') || '0', 10) || 0); } catch (e) { return 0; } };
  const setCoins = n => {
    try { localStorage.setItem('cc_coins', String(n)); } catch (e) {}
    window.dispatchEvent(new CustomEvent('cc:coinsset', { detail: { coins: n } }));   // the level page updates its own coin count
  };
  let view = 'inv', msg = '';

  /* ---- scrolls solved per level (the exit needs SOLVE_NEED of them). Saved in localStorage 'cc_solved' ---- */
  const DEFAULT_NEED = 3;                                               // each level file sets its own: CC_LEVEL.need (lava 3, frost 5, sunken 7, crystal 8)
  const needNow = () => Math.max(1, (window.CC_LEVEL && CC_LEVEL.need) || DEFAULT_NEED);
  const levelKey = () => (window.CC_LEVEL && CC_LEVEL.id) || 'lava';
  const solvedAll = () => { try { return JSON.parse(localStorage.getItem('cc_solved') || '{}') || {}; } catch (e) { return {}; } };
  const solvedCount = () => solvedAll()[levelKey()] || 0;
  const resetSolved = () => { const o = solvedAll(); o[levelKey()] = 0; try { localStorage.setItem('cc_solved', JSON.stringify(o)); } catch (e) {} };
  const bumpSolved = () => {
    const o = solvedAll(), k = levelKey(); o[k] = (o[k] || 0) + 1;
    try { localStorage.setItem('cc_solved', JSON.stringify(o)); } catch (e) {}
  };

  function render(inner, info) {
    const art = view === 'shop' ? 'assets/shop_window.png' : 'assets/inventory_window.png';
    qz.innerHTML = '<div class="inv-win"><img class="inv-art" src="' + art + '" alt="">' +
      '<button class="inv-tab" data-tab="inv" style="left:17.2%;top:3.2%;width:26%;height:12.2%"></button>' +
      '<button class="inv-tab" data-tab="shop" style="left:44.5%;top:3.2%;width:21.9%;height:10.6%"></button>' +
      '<button class="inv-x" data-close="1" style="left:78.6%;top:4.6%;width:5.7%;height:9.3%"></button>' +
      inner + '<div class="inv-msg">' + (msg || info) + '</div></div>';
  }

  function showBag() {                                                 // inventory tab: scrolls first, then potions
    view = 'inv'; clearTimer(); state = null;
    const cells = items.map((x, i) => ({ s: i })).concat(SHOP.filter(p => pots[p.id] > 0).map(p => ({ p })));
    const inner = cells.slice(0, INV_COLS.length * INV_ROWS.length).map((c, k) => {
      const pos = 'left:' + (INV_COLS[k % INV_COLS.length] - 5.2) + '%;top:' + (INV_ROWS[Math.floor(k / INV_COLS.length)] - 7.5) + '%';
      if (c.s !== undefined) return '<button class="inv-cell" data-s="' + c.s + '" style="' + pos + '"><img src="assets/sprites/hud_scroll.png" alt=""></button>';
      return '<button class="inv-cell" data-p="' + c.p.id + '" style="' + pos + '"><img src="' + c.p.icon + '" alt=""><b>' + pots[c.p.id] + '</b></button>';
    }).join('');
    const info = 'COINS: ' + getCoins() + '   -   ' + (items.length ? items.length + ' UNSOLVED SCROLL' + (items.length > 1 ? 'S' : '') + ' (TAP TO SOLVE)' : 'NO SCROLLS YET');
    render(inner, info);
  }

  function showShop() {
    view = 'shop'; clearTimer(); state = null;
    const inner = SHOP.map((p, i) => '<button class="inv-buy" data-buy="' + p.id + '" style="left:' + SHOP_CARDS[i][0] + '%;top:' + SHOP_CARDS[i][1] + '%"></button>').join('');
    render(inner, 'COINS: ' + getCoins() + '   -   TAP A POTION TO BUY');
  }

  function buy(id) {
    const p = SHOP.find(x => x.id === id); if (!p) return;
    const c = getCoins();
    if (c < p.price) msg = 'NOT ENOUGH COINS! YOU NEED ' + p.price + '.';
    else {
      setCoins(c - p.price); pots[p.id]++; savePots();
      msg = 'BOUGHT ' + p.name + '!';
      opts.sfx && opts.sfx.right && opts.sfx.right();
    }
    showShop();
  }

  function usePotion(id) {                                             // potions work inside a level (the page sets opts.usePotion)
    const p = SHOP.find(x => x.id === id); if (!p || pots[p.id] <= 0) return;
    const r = opts.usePotion ? opts.usePotion(p) : null;
    if (!r) msg = 'POTIONS CAN ONLY BE USED INSIDE A LEVEL.';
    else { msg = r.msg; if (r.ok) { pots[p.id]--; savePots(); } }
    showBag();
  }

  /* ---- one scroll: the calculus question ---- */
  function openQuiz(idx, direct) {
    const entry = items[idx]; if (!entry) return;
    clearTimer();
    const p = QUIZ[entry.q], order = p.c.map((t, i) => ({ t, ok: i === 0 })).sort(() => Math.random() - .5);
    state = { entry, p, order, done: false, timer: null, left: QUIZ_TIME, direct: !!direct };
    qz.innerHTML = '<div class="qz-box"><div class="qz-title">ANCIENT SCROLL</div><div class="qz-sub">SOLVE THE PROBLEM TO UNSEAL IT</div>' +
      '<div class="qz-q">' + p.q + '</div><div class="qz-ch">' + order.map((o, i) => '<button data-i="' + i + '"><b>' + (i + 1) + '</b>' + o.t + '</button>').join('') +
      '</div><div class="qz-msg">Tap an answer (or press 1-4)' + (direct ? ' - ANSWER BEFORE THE TIME RUNS OUT!' : '') + '</div>' + (direct ? '' : '<div class="qz-ch"><button data-back="1">BACK TO BAG (B)</button></div>') + '</div>' +
      '<div class="qz-timer">01:00</div>';
    startTimer(state);
  }
  function answer(i) {
    const Q = state; if (!Q || Q.done || !Q.order[i]) return;
    const btns = qz.querySelectorAll('.qz-ch button[data-i]'), msg = qz.querySelector('.qz-msg'), box = qz.querySelector('.qz-box');
    if (!btns[i] || btns[i].disabled) return;
    if (Q.order[i].ok) {
      Q.done = true; clearTimer(); btns[i].classList.add('good'); btns.forEach(b => b.disabled = true); bumpSolved();
      const first = !Q.entry.missed;
      opts.sfx && opts.sfx.right && opts.sfx.right(); feedback(true);
      const extra = first && opts.onSolved ? opts.onSolved(true) : '';
      msg.textContent = first ? 'CORRECT!' + extra : 'CORRECT! (NO BONUS - YOU MISSED ONCE)';
      setTimeout(() => {
        const k = items.indexOf(Q.entry); if (k >= 0) items.splice(k, 1);   // solved: the scroll leaves the bag
        save();
        if (state === Q) { (Q.direct || !items.length) ? close() : showBag(); }
      }, 1300);
    } else {
      Q.entry.missed = true; btns[i].classList.add('bad'); btns[i].disabled = true;
      opts.sfx && opts.sfx.wrong && opts.sfx.wrong(); feedback(false);
      msg.textContent = 'WRONG! TRY AGAIN.  HINT: ' + Q.p.h;
      box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
    }
  }

  /* ---- open / close ---- */
  function open() {
    if (isOpenFlag || !opts.canOpen()) return;
    isOpenFlag = true; state = null; qz.classList.add('on'); showBag();
    window.dispatchEvent(new Event('cc:bagopen'));
  }
  function close() {
    if (!isOpenFlag) return;
    clearTimer(); isOpenFlag = false; state = null;
    qz.classList.remove('on'); qz.innerHTML = '';
    window.dispatchEvent(new Event('cc:bagclose'));
  }

  qz.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; b.blur();
    const d = b.dataset;
    if (d.tab !== undefined) { msg = ''; d.tab === 'shop' ? showShop() : showBag(); }
    else if (d.buy !== undefined) buy(d.buy);
    else if (d.p !== undefined) usePotion(d.p);
    else if (d.s !== undefined) openQuiz(+d.s);
    else if (d.back !== undefined) showBag();
    else if (d.close !== undefined) close();
    else if (d.i !== undefined) answer(+d.i);
  });

  /* keys: B / I opens the bag (when the page allows it); while it is open, 1-4 answer and B / I go back / close */
  addEventListener('keydown', e => {
    if (isOpenFlag) {
      const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 }[e.code];
      if (n !== undefined) answer(n);
      if ((e.code === 'KeyB' || e.code === 'KeyI') && !e.repeat && !(state && state.direct)) { state ? showBag() : close(); }
      e.preventDefault();
    } else if ((e.code === 'KeyB' || e.code === 'KeyI') && !e.repeat && opts.canOpen()) {
      e.preventDefault(); open();
    }
  });

  window.CCBag = {
    add() { items.push({ q: pickIndex(), missed: false }); save(); return items.length; },
    /* a scroll was picked up: the question opens RIGHT AWAY (no trip to the bag). Out of time = the scroll is gone. */
    solveNew() {
      const entry = { q: pickIndex(), missed: false }; items.push(entry); save();
      if (!isOpenFlag) { isOpenFlag = true; qz.classList.add('on'); window.dispatchEvent(new Event('cc:bagopen')); }
      openQuiz(items.indexOf(entry), true);
    },
    resetSolved,
    count: () => items.length,
    solved: () => solvedCount(),
    get need() { return needNow(); },
    clear() { items.length = 0; save(); },
    isOpen: () => isOpenFlag,
    open,
    close,
    setOptions(o) { Object.assign(opts, o); }
  };
})();