/* =========================================================
   Calculus Adventure - MAIN MENU (home.js)
   Needs settings.js loaded first (CC). Used by index.html only.
   Start -> loading bar -> overworld.html
   Settings -> settings panel (#setov)
   Quit -> "thanks for playing" overlay (#quit), click to return
   ========================================================= */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const click = () => { if (window.CC && CC.click) CC.click(); };

  const startBtn = $('start'), settingsBtn = $('settings'), quitBtn = $('quitbtn');
  const loading = $('loading'), fill = $('fill'), setov = $('setov'), quit = $('quit');

  let starting = false;
  if (startBtn) startBtn.addEventListener('click', () => {
    if (starting) return;
    starting = true;
    click();
    if (!loading) { location.href = 'overworld.html'; return; }
    loading.classList.add('on');
    let p = 0;
    const iv = setInterval(() => {
      p = Math.min(100, p + 8);
      if (fill) fill.style.width = p + '%';
      if (p >= 100) { clearInterval(iv); location.href = 'overworld.html'; }
    }, 60);
  });

  if (settingsBtn && setov) settingsBtn.addEventListener('click', () => {
    click();
    setov.classList.add('on');
    if (window.CC && CC.settingsPanel) CC.settingsPanel(setov, () => setov.classList.remove('on'));
  });

  if (quitBtn && quit) quitBtn.addEventListener('click', () => {
    click();
    quit.classList.add('on');
  });
  if (quit) quit.addEventListener('click', () => quit.classList.remove('on'));
})();
