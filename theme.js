// Dark / Light theme, shared by every page. Load it first thing in <head>
// (<script src="/theme.js"></script>) so the right colors are there before the
// page paints. The choice is saved in localStorage ('2cw_theme': 'dark' |
// 'light') and carries to every page on this device. Default is dark.
//
// Pages define their colors as CSS variables on :root (--bg, --surface,
// --text, …). Light mode overrides those variables below; the selector
// html[data-theme="light"] outranks :root, so it wins whatever order the
// page's own <style> comes in. Colors a page hard-codes (not through a
// variable) are patched in LIGHT_FIXES.
(function () {
  var KEY = '2cw_theme';
  var root = document.documentElement;

  function getTheme() {
    try { return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'; }
    catch (e) { return 'dark'; }
  }

  var LIGHT_VARS = [
    '--bg:#e6e9ef', '--surface:#ffffff', '--surface2:#eef0f5', '--srf:#ffffff',
    '--border:#aab1c0', '--border2:rgba(0,0,0,.28)', '--line:#aab1c0', '--edge:#aab1c0',
    '--text:#1b1e26', '--fg:#1b1e26', '--muted:#5b6372', '--subtext:#3d4452',
    '--green:#16894f', '--green-dim:#16894f', '--green2:rgba(22,137,79,.12)',
    '--gold:#9a6f0c', '--gold2:rgba(154,111,12,.12)',
    '--blue:#2a74ad', '--blue2:rgba(42,116,173,.12)',
    '--purple:#6f4fc0', '--purple2:rgba(111,79,192,.12)',
    '--red:#c62828', '--red2:rgba(198,40,40,.1)',
    '--mendo:#6f4fc0', '--mendo2:rgba(111,79,192,.12)', '--mendo-dim:#6f4fc0',
    '--cyan:#17829a', '--teal:#17829a', '--teal2:rgba(23,130,154,.12)',
    '--orange:#c0661c', '--orange2:rgba(192,102,28,.12)', '--yellow:#9a6f0c', '--warn:#b8660a', '--bad:#c62828',
    '--bg2:#ffffff', '--bg3:#eef0f5', '--bg4:#dfe3ea',
    '--text2:#3d4452', '--text3:#5b6372',
    '--src-bg:#ffffff', '--accent:#9a6f0c', '--accent2:rgba(154,111,12,.13)',
    'color-scheme:light'
  ].join(';');

  // Hard-coded colors the variables don't reach.
  var LIGHT_FIXES = [
    'html[data-theme="light"] body::before{opacity:.5}',
    'html[data-theme="light"] .orb{opacity:.05}',
    'html[data-theme="light"] .login-wordmark,html[data-theme="light"] .wordmark{background:linear-gradient(135deg,#1b1e26 30%,#6b7280 100%);-webkit-background-clip:text;background-clip:text}',
    'html[data-theme="light"] input,html[data-theme="light"] select,html[data-theme="light"] textarea{background-color:#ffffff;border-color:#8f97a8}',
    'html[data-theme="light"] input:focus,html[data-theme="light"] select:focus,html[data-theme="light"] textarea:focus{border-color:var(--accent,#16894f)}',
    'html[data-theme="light"] .card,html[data-theme="light"] .login-card{box-shadow:0 1px 4px rgba(0,0,0,.12)}',
    'html[data-theme="light"] .hub-topbar{background:rgba(255,255,255,.85)}',
    'html[data-theme="light"] .card-ctrl-bar button{background:rgba(0,0,0,.04)}',
    'html[data-theme="light"] .badge-folder{background:rgba(0,0,0,.05)}',
    'html[data-theme="light"] .green .card-label{color:#16894f}',
    'html[data-theme="light"] .gold .card-label{color:#8a6a22}',
    'html[data-theme="light"] .blue .card-label{color:#2a5a80}',
    'html[data-theme="light"] .purple .card-label,html[data-theme="light"] .mendo .card-label{color:#5a3a90}',
    'html[data-theme="light"] .red .card-label{color:#8a3230}',
    'html[data-theme="light"] .actions{background:rgba(255,255,255,.97)}',
    'html[data-theme="light"] input,html[data-theme="light"] select,html[data-theme="light"] textarea{color-scheme:light}'
  ].join('\n');

  function apply(theme) {
    root.setAttribute('data-theme', theme);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', theme === 'light' ? '#e6e9ef' : '#0c0d0f');
  }

  var style = document.createElement('style');
  style.id = 'theme-light-css';
  style.textContent = 'html[data-theme="light"]{' + LIGHT_VARS + '}\n' + LIGHT_FIXES;
  (document.head || root).appendChild(style);
  apply(getTheme());
  // theme-color meta may not exist yet when this runs in <head>; set it again.
  document.addEventListener('DOMContentLoaded', function () { apply(getTheme()); });

  window.getTheme = getTheme;
  window.setTheme = function (theme) {
    try { localStorage.setItem(KEY, theme === 'light' ? 'light' : 'dark'); } catch (e) {}
    apply(getTheme());
  };

  // Dark / Light switch, styled like the EN / ES one (.lang). Applies live —
  // no reload needed, since it's only colors.
  window.mountThemeToggle = function (elId) {
    var el = document.getElementById(elId);
    if (!el) return;
    var es = (function () {
      try {
        var s = localStorage.getItem('2cw_lang');
        return s ? s === 'es' : (navigator.language || '').toLowerCase().indexOf('es') === 0;
      } catch (e) { return false; }
    })();
    var labels = { dark: es ? 'Oscuro' : 'Dark', light: es ? 'Claro' : 'Light' };
    function draw() {
      var cur = getTheme();
      el.innerHTML = ['dark', 'light'].map(function (t) {
        return '<button type="button" data-theme-opt="' + t + '" class="' + (t === cur ? 'on' : '') + '">' + labels[t] + '</button>';
      }).join('');
      Array.prototype.forEach.call(el.querySelectorAll('button'), function (b) {
        b.onclick = function () { window.setTheme(b.getAttribute('data-theme-opt')); draw(); };
      });
    }
    draw();
  };

  // Keep other open tabs in step.
  window.addEventListener('storage', function (e) { if (e.key === KEY) apply(getTheme()); });
})();
