/* Temporary: shows JavaScript errors ON THE SCREEN, so you can read them on the phone without a computer.
   Remove this file and its <script> line once the game works. */
(() => {
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;left:0;right:0;top:0;max-height:60vh;overflow:auto;margin:0;z-index:99999;' +
    'background:rgba(120,0,0,.92);color:#fff;font:12px/1.4 monospace;padding:8px;white-space:pre-wrap;display:none';
  const show = msg => {
    box.style.display = 'block';
    box.textContent += msg + '\n\n';
    (document.body || document.documentElement).appendChild(box);
  };
  addEventListener('error', e => show('ERROR: ' + e.message + '\n' + (e.filename || '') + ':' + (e.lineno || '') + ':' + (e.colno || '')));
  addEventListener('unhandledrejection', e => show('PROMISE ERROR: ' + (e.reason && (e.reason.stack || e.reason.message || e.reason))));
  const load = (u) => show('FAILED TO LOAD: ' + u);
  addEventListener('error', e => { if (e.target && e.target !== window && (e.target.src || e.target.href)) load(e.target.src || e.target.href); }, true);
})();
