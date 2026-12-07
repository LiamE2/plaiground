/* PLAIGROUND · the player's learning pathway, and the gates that open the game up as they play.
   FD.pathway: where the player is on the journey (the stage the Knowledge Check-in found), and the helpers every game screen uses to start on it.
   FD.gates: Play opens after the first Daily Challenge has been tried; the Feature Library and the Leaderboard open after five puzzles. */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});

  const P = (FD.pathway = {});
  const lastStage = () => Math.max(0, (FD.lib.stages || []).length - 1);

  /* the stage reached (0 to 4); a player who has not done a Knowledge Check-in is at the start */
  P.stage = () => {
    const a = FD.store.profile().assessment, n = a ? Math.round(Number(a.stage)) : 0;
    return Number.isFinite(n) ? Math.max(0, Math.min(lastStage(), n)) : 0;
  };
  P.taken = () => !!FD.store.profile().assessment;
  P.current = () => ((FD.lib.stages || [])[P.stage()] || FD.lib.stages[0]).id;
  P.meta = (id) => FD.data.pathMeta(id || P.current());
  /* the kind of work the player does: any number of the types in `work` (js/05-config.js). FD.work.of puts several together as one description of their work, which is what the Knowledge Check-in
     and the packs read: the highest weight for each learning pathway, the most technical, every app, and a pathway beside the stages switched on if any of them switches it on. */
  const W = (FD.work = {});
  const NONE = { id: '', ids: [], name: '', pack: 'Your everyday toolkit', focus: 'your work', tech: 0.15, apps: ['outlook', 'word'], pathway: '', weights: { foundations: 1, everyday: 0.8, power: 0.6, agents: 0.4, studio: 0.2, it: 0 } };
  W.list = () => FD.config.work || [];
  W.get = (id) => W.list().find((w) => w.id === id) || null;
  /* only real types, each once, in the order of the list */
  W.clean = (ids) => { const set = new Set(Array.isArray(ids) ? ids : []); return W.list().filter((w) => set.has(w.id)).map((w) => w.id); };
  W.mine = () => W.clean(FD.store.profile().work);
  const listOf = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  W.of = (ids) => {
    const sel = W.clean(ids).map(W.get);
    if (!sel.length) return Object.assign({}, NONE, { ids: [], apps: NONE.apps.slice(), weights: Object.assign({}, NONE.weights) });
    const weights = {};
    Object.keys(NONE.weights).forEach((k) => { weights[k] = Math.max(...sel.map((w) => (w.weights && w.weights[k] != null ? w.weights[k] : 0))); });
    return {
      id: sel.length === 1 ? sel[0].id : sel.map((w) => w.id).join('+'), ids: sel.map((w) => w.id), name: listOf(sel.map((w) => w.name)),
      pack: sel.length === 1 ? sel[0].pack : 'Made for your work', focus: listOf(sel.map((w) => w.focus)), tech: Math.max(...sel.map((w) => w.tech || 0)),
      apps: Array.from(new Set(sel.flatMap((w) => w.apps || []))), pathway: sel.some((w) => w.pathway === 'it') ? 'it' : '', weights
    };
  };
  /* the optional IT, admin and security pathway that sits beside the stages is switched on by the work (the "Managing and securing technology" type) */
  P.itOn = () => W.of(FD.store.profile().work).pathway === 'it';
  /* how the player did on the Governance & Security questions of their last Knowledge Check-in, from the share they got right: 0 = not asked yet, then 1 Just starting, 2 Building up, 3 Confident
     (the same cut-offs as the stages: Confident at the pass mark, Just starting under the fail mark) */
  P.itLevels = ['Just starting', 'Building up', 'Confident'];
  P.itLevel = (it) => {
    const x = it === undefined ? (FD.store.profile().assessment || {}).it : it;
    if (!x || !(x.n > 0)) return 0;
    const share = x.s / x.n, ladder = (FD.config.assessment && FD.config.assessment.ladder) || {};
    return share >= (ladder.pass == null ? 0.75 : ladder.pass) ? 3 : share < (ladder.fail == null ? 0.3 : ladder.fail) ? 1 : 2;
  };
  /* what every game opens on until the player chooses otherwise: their own pathway */
  P.defaultFilter = () => [P.current()];
  P.options = () => FD.lib.pathways.map((p) => ({ value: p.id, label: p.name }));
  P.spec = (id, selected) => ({ id, label: 'Learning pathway', options: P.options(), selected, allLabel: 'All learning pathways', noun: 'pathways' });
  /* the saved choice of a game: a player who has never chosen starts on their own pathway, and a saved "all" stays all */
  P.start = (saved) => (saved === undefined ? P.defaultFilter() : FD.data.cleanPathways(saved));

  const G = (FD.gates = {});
  const cfg = () => FD.config.gates || {};
  /* the test page (and screenshots) open a game that is already unlocked with ?ns=<slot>&gates=off: it only works in a save slot of its own, never in a real player's */
  const hatch = (() => { try { const sp = new URLSearchParams(location.search); return !!sp.get('ns') && sp.get('gates') === 'off'; } catch (e) { return false; } })();
  G.enabled = () => !hatch && !!cfg().enabled;
  G.unlockAt = () => Math.max(1, Math.round(Number(cfg().unlockPuzzles)) || 5);
  G.puzzles = () => FD.scoring.totals(FD.store.profile()).puzzles;
  G.left = () => Math.max(0, G.unlockAt() - G.puzzles());
  G.dailyTried = () => {
    const p = FD.store.profile();
    return Object.keys((p.daily && p.daily.results) || {}).length > 0 || Object.keys(p.active || {}).some((k) => k.startsWith('daily:'));
  };
  /* Play waits for the first Daily Challenge. There is no Daily at the weekend, and a player who has already played keeps what they had, so neither is held back. */
  G.playLocked = () => G.enabled() && !G.dailyTried() && G.puzzles() === 0 && !FD.u.isWeekend(FD.u.dateKey());
  G.libraryLocked = () => G.enabled() && G.puzzles() < G.unlockAt();
  const PLAYS = /^\/(hunt|match|prompts|free|speed|packs|pack|team|play|c)(\/|$)/, LIBRARY = /^\/(library|book|ask)(\/|$)/, BOARD = /^\/leaderboard(\/|$)/;
  const words = (n) => (n === 1 ? '1 more puzzle' : `${n} more puzzles`);
  const LOCKS = {
    play: () => ({ id: 'play', to: '/daily', title: 'Play unlocks after the Daily Challenge', text: 'Try your first Daily Challenge to unlock the Play tab.' }),
    library: () => ({ id: 'library', to: '/', title: 'The Feature Library is locked for now', text: `Complete ${G.left() === G.unlockAt() ? G.unlockAt() + ' puzzles' : words(G.left())} to unlock the Feature Library.` }),
    leaderboard: () => ({ id: 'leaderboard', to: '/', title: 'The Leaderboard is locked for now', text: `Complete ${G.left() === G.unlockAt() ? G.unlockAt() + ' puzzles' : words(G.left())} to unlock the Leaderboard.` })
  };
  /* which area is closed right now: 'play', 'library' or 'leaderboard' (or '' when it is open) */
  G.areaOf = (path) => (PLAYS.test(path) ? 'play' : LIBRARY.test(path) ? 'library' : BOARD.test(path) ? 'leaderboard' : '');
  G.locked = (area) => (area === 'play' ? G.playLocked() : area === 'library' || area === 'leaderboard' ? G.libraryLocked() : false);
  /* the demo walks through every page, so it switches the locks off while it runs */
  G.bypass = false;
  G.lock = (area) => (!G.bypass && G.locked(area) ? LOCKS[area]() : null);
  G.lockFor = (path) => G.lock(G.areaOf(path));
  /* what a closed area says (the words of the toast), whether or not the demo has lifted the lock for now */
  G.message = (area) => (LOCKS[area] ? LOCKS[area]().text : '');
})();
