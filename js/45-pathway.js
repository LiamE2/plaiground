/* PLAIGROUND · the player's learning pathway, and the gates that open the game up as they play.
   FD.pathway: where the player is on the journey (the stage the Knowledge Check-in found), and the helpers every game screen uses to start on it.
   FD.gates: Play opens after the first Daily Challenge has been tried; the Feature Library and the Leaderboard open after five puzzles. */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});

  const P = (FD.pathway = {});

  /* A stage number is saved in the Knowledge Check-in (and in its timeline) counting from the FULL list of learning pathways (FD.lib.allStages). The player only sees the pathways they can use (FD.lib.stages, see js/21-access.js),
     so a saved number is read onto those: { index, past }. A pathway they can use is itself. A pathway they cannot use (Copilot Studio, once they say they cannot use it) is read as the next one they can use, or, when it was the
     last of them, as the END of the last one they can use: they were placed past it, so they have finished it (past: true). That keeps them on the bar, and on the timeline, instead of off the end of it. */
  P.slot = (saved) => {
    const open = FD.lib.stages || [], full = FD.lib.allStages && FD.lib.allStages.length ? FD.lib.allStages : open;
    if (!open.length) return { index: 0, past: false };
    const n = Math.round(Number(saved)), s = Number.isFinite(n) ? Math.max(0, Math.min(full.length - 1, n)) : 0, own = full[s] ? open.findIndex((x) => x.id === full[s].id) : -1;
    if (own >= 0) return { index: own, past: false };
    const next = open.findIndex((x) => full.indexOf(x) > s);
    return next >= 0 ? { index: next, past: false } : { index: open.length - 1, past: true };
  };
  const place = () => { const a = FD.store.profile().assessment; return P.slot(a ? a.stage : 0); };
  /* the stage reached, as a position among the pathways the player can use (0 for the first); a player who has not done a Knowledge Check-in is at the start */
  P.stage = () => place().index;
  P.taken = () => !!FD.store.profile().assessment;
  /* how far through the content of the stage the player is on (0 to 1). It starts where the Knowledge Check-in left them and grows with the puzzles they do: most of it comes from the questions of that pathway they have answered well in the Knowledge Check-in (how many different ones, out of `ladder.fill`, across every check-in, so a few right answers do not fill a pathway and a player who sits the check-in again is asked new ones), and a quarter from the share of that learning pathway's puzzles they have
     done, the same count the Feature Library shows for the pathway. Reaching a stage means starting its content, and 1 means it is finished and the player is ready for the next stage (or, on the last stage, is done). A player placed on a
     pathway they can no longer use is at the end of the last one they can use. */
  P.progressOf = (a) => {
    const lib = FD.lib, pl = P.slot(a ? a.stage : 0), st = (lib.stages || [])[pl.index];
    if (!st || !FD.badges) return 0;
    if (pl.past) return 1;
    const full = (lib.allStages && lib.allStages.length ? lib.allStages : lib.stages).indexOf(st);
    const credit = a && FD.assess && FD.assess.answeredWell ? FD.assess.answeredWell(full, a) : 0;
    const row = FD.badges.masterStatus(FD.store.profile(), lib).rows.find((r) => r.pathway.id === st.id);
    const done = row && row.puzzleTotal ? Math.max(0, Math.min(1, row.done / row.puzzleTotal)) : 0;
    return Math.max(0, Math.min(1, credit + 0.25 * done));
  };
  P.progress = () => P.progressOf(FD.store.profile().assessment);
  /* whether the learning pathway is complete for a saved check-in (): placed past the last pathway the player can use, or on the last one with its bar full. This is when the end of the pathway bubble is reached, and the only time the Knowledge Check-in becomes a re-explore. */
  P.endedFor = (a) => { if (!a) return false; const pl = P.slot(a.stage), n = (FD.lib.stages || []).length; return pl.past || (n > 0 && pl.index === n - 1 && P.progressOf(a) >= 1); };
  P.ended = () => P.endedFor(FD.store.profile().assessment);  P.current = () => ((FD.lib.stages || [])[P.stage()] || FD.lib.stages[0]).id;
  P.meta = (id) => FD.data.pathMeta(id || P.current());
  /* the optional IT, admin and security pathway that sits beside the stages (Governance & Security) is switched on by the player's access: it is on once the player has said (in the Knowledge Check-in or the Feature Library) that they can use the Admin Centres.
     Until they have chosen it stays off (its features are in the games, but the check-in does not test it and the Library journey does not show it). When they say they cannot, FD.access locks the pathway the way it locks Copilot Studio. */
  P.itOn = () => { const A = FD.access; return !!A && A.isSet() && A.get().includes('admin'); };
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

  /* Pip says so (once, in a speech bubble on Home) when an area opens: Play after the first Daily Challenge, the Feature Library and the Leaderboard after the first few puzzles. Only an area that was
     seen closed is ever announced, so a player who had it open before this (or a game with the locks off) hears nothing. FD.store keeps 1 (seen closed) and 2 (Pip has said it is open) for each. */
  const AREAS = ['play', 'library', 'leaderboard'], NAMES = { play: 'Free Play', library: 'the Feature Library', leaderboard: 'the Leaderboard' };
  G.watch = () => { AREAS.forEach((a) => { if (G.locked(a) && FD.store.unlockState(a) < 1) FD.store.setUnlockState(a, 1); }); };
  /* the areas that have opened since the player saw them closed, and that Pip has not mentioned yet */
  G.opened = () => AREAS.filter((a) => !G.locked(a) && FD.store.unlockState(a) === 1);
  G.told = (areas) => { areas.forEach((a) => FD.store.setUnlockState(a, 2)); };
  /* what Pip says: "You unlocked Free Play! Find it in the Play tab." */
  G.openedText = (areas) => {
    const names = areas.map((a) => NAMES[a]), list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
    return `You unlocked ${list}!${areas.includes('play') ? ' Find it in the Play tab.' : ''}`;
  };
})();
