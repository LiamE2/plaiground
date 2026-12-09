/* PLAIGROUND · "What's New" data loader.
   The words live in ONE place: data/changelog.json. tools\build.ps1 mirrors it to data/changelog.js (for file:// and the single-file edition).
   Everyone sees the "What's New" popup once, automatically, whenever the version OR the game / Microsoft updates in that file change. */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const cl = (FD.changelog = { data: null });

  /* "seen" is remembered as the version plus a fingerprint of what the popup says. Adding a Microsoft update or a game update
     therefore shows it once more to everyone, even if the version number was left alone. The earlier Microsoft updates are not news, so changing them shows nothing again. */
  /* The token has two halves joined by "~": the game's (the version and what the game updates say) and the Microsoft updates' (the latest month's list). Each is remembered separately, so Pip can tell what is new: only
     the game updates, only the Microsoft updates, or both (see cl.changed). */
  const hash = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
  /* a Microsoft update is a name, a short description and when (in the older wording: title, text and date), and a game update is a title and its text */
  const part = (a) => (Array.isArray(a) ? a : []).map((i) => [i && (i.name || i.title), i && (i.description || i.text), i && (i.when || i.date), i && i.link].map((x) => x || '').join('\u241F')).join('\u241E');
  cl.token = function token() {
    const d = cl.data;
    if (!d) return '';
    return d.version + '+' + hash([d.version, d.intro || '', part(d.game)].join('\u241D')) + '~' + hash(part(d.microsoft));
  };
  /* what is new since the token that was last seen: { game, microsoft }. A token from before the two were kept apart (no "~") counts as both being new. */
  cl.changed = function changed(seen) {
    const now = cl.token().split('~'), was = String(seen || '').split('~');
    if (!now[0]) return { game: false, microsoft: false };
    return { game: was.length < 2 || was[0] !== now[0], microsoft: was.length < 2 || was[1] !== now[1] };
  };
  /* A Microsoft update is only shown to someone it is relevant to. An update may name the feature it is about (`feature`, an id in data/features.json): it is left out when that feature is hidden because the player said
     they cannot use it (FD.access), or belongs to the Governance & Security pathway while that pathway is not switched on for them. An update that names no feature is for everyone. */
  cl.relevant = function relevant(item) {
    const id = item && item.feature;
    if (!id || !FD.lib || !FD.lib.byId) return true;
    const f = Object.prototype.hasOwnProperty.call(FD.lib.byId, id) ? FD.lib.byId[id] : null;
    if (!f) return true;
    try {
      if (FD.access && FD.access.featureOk && !FD.access.featureOk(f)) return false;
      if (f.pathway === 'it' && FD.pathway && FD.pathway.itOn && !FD.pathway.itOn()) return false;
    } catch (e) { /* when it cannot be told, the update is shown */ }
    return true;
  };

  const valid = (d) => !!d && typeof d === 'object' && typeof d.version === 'string' && Array.isArray(d.game);
  const inject = (src) => new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src));
    document.head.appendChild(s);
  });

  cl.load = async function load() {
    if (valid(window.FD_CHANGELOG)) { cl.data = window.FD_CHANGELOG; return cl.data; }
    try {
      const r = await fetch('data/changelog.json', { cache: 'no-cache' });
      if (r.ok) { const d = await r.json(); if (valid(d)) { cl.data = d; return d; } }
    } catch (e) { /* fall back to the script mirror */ }
    try { await inject('data/changelog.js'); if (valid(window.FD_CHANGELOG)) cl.data = window.FD_CHANGELOG; } catch (e) { /* the popup is a bonus */ }
    return cl.data;
  };
})();
