/* victory.js - lumalabas kapag natapos ang isang map (tinatawag ng game.js). */
(() => {
  'use strict';
  const LAST = 'purple';                       // huling map sa pagkakasunod
  const css = document.createElement('style');
  css.textContent = `
    #victory{position:fixed;inset:0;z-index:700;background:#000;font-family:'Press Start 2P',monospace}
    #victory .vt-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    #victory .vt-menu{position:absolute;left:0;right:0;bottom:6%;display:flex;flex-direction:column;align-items:center;gap:2.5vh}
    #victory .vt-btn{font:inherit;font-size:clamp(12px,2.2vw,28px);background:none;border:none;color:#ffd24a;cursor:pointer;text-shadow:0 3px 0 #7a1c00}
    #victory .vt-btn:hover{transform:scale(1.08)}
    #victory .vt-exit{color:#ff5a2a}`;
  document.head.appendChild(css);

  window.showVictory = function (levelId) {
    if (document.getElementById('victory')) return;
    const hasNext = levelId !== LAST;
    const el = document.createElement('div');
    el.id = 'victory';
    el.innerHTML = `
      <img class="vt-bg" src="assets/victory.png" alt="">
      <div class="vt-menu">
        <button class="vt-btn" data-a="next">${hasNext ? 'CONTINUE TO THE NEXT LEVEL' : 'BACK TO THE OVERWORLD'}</button>
        <button class="vt-btn vt-exit" data-a="exit">EXIT</button>
      </div>`;
    window.dispatchEvent(new Event('cc:pause'));   // patigilin ang game sa likod ng victory screen
    document.body.appendChild(el);
    el.addEventListener('click', e => {
      const a = e.target.closest('button')?.dataset.a;
      if (!a) return;
      window.CC && CC.click();
      location.href = a === 'exit' ? 'index.html' : 'overworld.html';
    });
  };
})();
