/* PLAIGROUND · first thing in the page: the saved light or dark theme is applied before anything is painted, so a player on dark never sees a flash of white.
   (It reads the same save as js/50-store.js: Settings > Appearance, or Match my device.) */
(function () {
  'use strict';
  try {
    var ns = (new URLSearchParams(location.search).get('ns') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24);
    var raw = localStorage.getItem('plaiground.v1' + (ns ? '.' + ns : '')) || localStorage.getItem('copilot-feature-dle.v1' + (ns ? '.' + ns : ''));
    var s = raw ? JSON.parse(raw) : null, theme = (s && s.settings && s.settings.theme) || 'system';
    var dark = theme === 'dark' || (theme !== 'light' && !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches));
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  } catch (e) { /* the app sets the theme itself once it starts */ }
})();