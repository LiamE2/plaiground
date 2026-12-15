/* PLAIGROUND · persistence (localStorage with in-memory fallback), the player profile, stats, XP, collection, pack progress */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const cfg = FD.config;
  const { storage, uid, dateKey, debounce, isWeekend, lastWeekday, prevWeekday } = FD.u;
  /* every project on a github.io address shares one storage area, so the key is specific to this game.
     ?ns=name gives tests and demos their own save slot, so they can never touch a real player's progress. */
  const ns = (new URLSearchParams(location.search).get('ns') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24);
  /* the storage key and the backup id are the game's name. A game saved before the game was renamed sits under its first id, and it is carried over (and left where it was) the first time the game opens. */
  const KEY = 'plaiground.v1' + (ns ? '.' + ns : '');
  const OLD_KEY = 'copilot-feature-dle.v1' + (ns ? '.' + ns : '');
  const APP_ID = 'plaiground', OLD_APP_ID = 'copilot-feature-dle';
  const bus = FD.u.emitter();

  const defaultSettings = () => ({ sound: true, motion: 'system', contrast: false, textScale: 1, showOnBoard: true, confetti: true, haptics: true, colourShift: true });
  const COLORS = ['blue', 'red', 'purple', 'orange', 'green', 'pink', 'yellow', 'navy'];
  /* what each question-and-answer game mode (Prompt Pick, Scenario Match) remembers: rounds answered, first-pick answers, points, games and best game, and which scenarios have been met.
     A scenario that has been met is { n: times played, firstTry, last: when, won: times solved, miss: 1 while the latest try was a miss (it is in Brush Up) }. */
  const newQuizStats = () => ({ questions: 0, firstTry: 0, correct: 0, points: 0, runs: 0, bestRun: 0, perfectRuns: 0, seen: {} });
  const newProfile = (name, color) => ({
    id: uid('p_'), name: name || 'Player', color: color || 'blue', created: Date.now(), xp: 0, avatar: null, seenHowTo: {}, unlocks: {}, assessment: null, assessHistory: [], assessXpMonth: '', access: null, checkin: dateKey().slice(0, 7),
    stats: { played: 0, won: 0, lost: 0, totalScore: 0, bestScore: 0, hist: [0, 0, 0, 0, 0], fails: 0, totalTimeMs: 0, fastestMs: null },
    daily: { streak: 0, max: 0, last: null, results: {}, pause: null, cool: '' },
    collection: {}, badges: {}, active: {}, counters: {}, packs: {}, history: [], roundsBest: 0, prompts: newQuizStats(), match: newQuizStats()
  });

  let state = null;

  const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, max);
  const whole = (v) => Math.max(0, Math.round(Number(v) || 0));

  function cleanQuiz(src, qcfg) {
    const ps = src && typeof src === 'object' && !Array.isArray(src) ? src : {}, out = newQuizStats();
    ['questions', 'firstTry', 'correct', 'points', 'runs', 'bestRun', 'perfectRuns'].forEach((k) => { out[k] = whole(ps[k]); });
    /* a best game can never be more than the most a game can score (an older scoring scale could have left a bigger number behind) */
    out.bestRun = Math.min(out.bestRun, (qcfg.rankPoints ? qcfg.rankPoints.reduce((a, n) => a + n, 0) : qcfg.points[0]) * qcfg.rounds.max);
    if (ps.seen && typeof ps.seen === 'object' && !Array.isArray(ps.seen)) {
      Object.keys(ps.seen).slice(0, 700).forEach((id) => {
        const e = ps.seen[id];
        if (/^[\w-]{1,60}$/.test(id) && id !== '__proto__' && e && typeof e === 'object') {
          const n = whole(e.n);
          /* an entry saved before a scenario could be missed has no "won": every time it was played it was solved */
          out.seen[id] = { n, firstTry: whole(e.firstTry), last: Number(e.last) || 0, won: e.won == null ? n : Math.min(n, whole(e.won)) };
          if (e.miss) out.seen[id].miss = 1;
        }
      });
    }
    return out;
  }
  /* What the Knowledge Check-in learned about the player (see js/67-assess.js): the stage of their Learning Pathway (0 to 4: the five pathways in order, see FD.lib.stages), the Copilot experiences they have used (the new ones the last check-in added, and the ones they asked to look at again: `again`, always among the ones they have used), how they use Copilot, what they want from it (only what they chose in that check-in: earlier goals do not
     carry over, and `focus` is kept only as an empty list), how each question went, why they were placed where they are (what the Feature Library shows), which questions were asked (so a later check-in
     leans towards new ones), how the IT questions went, and where the check-in before this one put them.
     It is read back from storage or a backup, so only what is expected survives, and nothing it does not understand can stop a save from loading. A record from an earlier version (v 2 or 3:
     a maturity from 0 to 4, categories, skills) is moved over rather than let go: its maturity becomes the stage, and what still means something (what they had tried, wanted and chose,
     the questions asked, the date) is kept. An experience that an earlier version listed and the short list no longer has is moved to the one that replaced it (`moved` in js/05-config.js), so an old tick is not lost. */
  const stageMax = () => { const L = FD.lib || {}, st = L.allStages && L.allStages.length ? L.allStages : L.stages; return st && st.length ? st.length - 1 : 4; }; /* every stage, even one the player cannot use, so a saved stage is never cut short */
  const OLD_EXP = { chat: 'chat', teams: 'teams-meet', outlook: 'word', word: 'word', ppt: 'powerpoint', excel: 'excel', onenote: 'word', agents: 'researcher', research: 'researcher', pages: 'chat', build: 'agent-builder', auto: 'agent-builder' };
  const oldStage = (theta) => [0.7, 1.5, 2.3, 3.1].filter((t) => (Number(theta) || 0) >= t).length;
  const stageOf = (x) => (x == null || x === '' || !Number.isFinite(Number(x)) ? null : Math.max(0, Math.min(stageMax(), Math.round(Number(x)))));
  function cleanAssessment(v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    const A = cfg.assessment, old = v.v === 2 || v.v === 3;
    if (!old && v.v !== 4 && v.v != null) return null;
    const stage = stageOf(old ? oldStage(v.theta) : v.stage);
    if (stage == null) return null;
    const ids = (list) => list.map((x) => x.id);
    const pickIds = (src, valid, max) => (Array.isArray(src) ? src : []).filter((x, i, a) => typeof x === 'string' && valid.includes(x) && a.indexOf(x) === i).slice(0, max);
    const pv = v.prev && typeof v.prev === 'object' && !Array.isArray(v.prev) ? v.prev : null, prevStage = pv ? stageOf(old ? oldStage(pv.theta) : pv.stage) : null;
    const it = v.it && typeof v.it === 'object' && !Array.isArray(v.it) && whole(v.it.n) ? { n: Math.min(12, whole(v.it.n)), s: Math.min(12, Math.max(0, Math.round((Number(v.it.s) || 0) * 100) / 100)), pass: v.it.pass === true } : null;
    const why = (Array.isArray(v.why) ? v.why : typeof v.why === 'string' ? [v.why] : []).filter((x) => typeof x === 'string').map((x) => clean(x, 240)).filter(Boolean).slice(0, 12);
    const res = old ? [] : (Array.isArray(v.res) ? v.res : []).filter((x) => x && typeof x === 'object' && typeof x.id === 'string' && /^[a-z0-9-]{1,40}$/.test(x.id)).slice(0, 40)
      .map((x) => ({ id: x.id, s: Math.round(Math.max(0, Math.min(1, Number(x.s) || 0)) * 100) / 100, u: x.u ? 1 : 0 }));
    const cap = stageOf(v.cap);
    /* the best mark for each question ever asked (see `known` in js/67-assess.js): at most 250, the newest kept */
    const knownSrc = v.known && typeof v.known === 'object' && !Array.isArray(v.known) ? v.known : {};
    const known = {};
    Object.keys(knownSrc).filter((id) => /^[a-z0-9-]{1,40}$/.test(id) && id !== '__proto__' && Number.isFinite(Number(knownSrc[id]))).slice(-250).forEach((id) => { known[id] = Math.round(Math.max(0, Math.min(1, Number(knownSrc[id]))) * 100) / 100; });
    /* an experience the short list no longer has is moved to the one that replaced it (each once, in the order they were ticked); one that is not anywhere in the list is let go */
    const expIds = (src) => pickIds((Array.isArray(src) ? src : []).map((x) => (typeof x === 'string' && A.moved && Object.prototype.hasOwnProperty.call(A.moved, x) ? A.moved[x] : x)), ids(A.exp), 60);
    const exp = expIds(old ? (Array.isArray(v.exp) && v.freq !== 'never' ? v.exp : []).map((x) => OLD_EXP[x]) : v.exp);
    /* a goal that was folded into another (`movedGoals`) keeps its tick on the one that replaced it */
    const goals = pickIds((Array.isArray(v.goals) ? v.goals : []).map((x) => (typeof x === 'string' && A.movedGoals && Object.prototype.hasOwnProperty.call(A.movedGoals, x) ? A.movedGoals[x] : x)), ids(A.goals), 12);
    return {
      v: 4, at: whole(v.at), redo: v.redo === true, stage, cap: cap == null ? stage : cap,
      exp, newExp: old ? [] : expIds(v.newExp), again: old ? [] : pickIds(expIds(v.again), exp, 7),
      self: ids(A.self).includes(v.self) ? v.self : '', goals, focus: [],
      res, known: old ? {} : known, asked: (Array.isArray(v.asked) ? v.asked : []).filter((x, i, a) => typeof x === 'string' && /^[a-z0-9-]{1,40}$/.test(x) && a.indexOf(x) === i).slice(0, 60),
      why, it, prev: pv && prevStage != null && whole(pv.at) ? { stage: prevStage, at: whole(pv.at) } : null
    };
  }
  /* where each check-in put the player, oldest first (the timeline on the Feature Library): the last 24 */
  const cleanHistory = (list) => (Array.isArray(list) ? list : []).filter((x) => x && typeof x === 'object' && whole(x.at) && stageOf(x.stage) != null).map((x) => ({ at: whole(x.at), stage: stageOf(x.stage) })).slice(-24);
  const monthOk = (m) => typeof m === 'string' && /^\d{4}-\d{2}$/.test(m);
  function ensureProfile(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) p = {};
    const d = newProfile(p.name, p.color);
    p.id = typeof p.id === 'string' && /^[\w-]{1,40}$/.test(p.id) && p.id !== '__proto__' ? p.id : d.id;
    p.name = String(p.name == null ? '' : p.name).trim().slice(0, 24) || 'Player';
    p.color = COLORS.includes(p.color) ? p.color : 'blue';
    p.avatar = FD.cleanPic(p.avatar); /* a ready-made avatar or a small photo of the player's own, or nothing (the initials) */
    delete p.work; delete p.role; /* the kinds of work (and, before them, the one job) that earlier versions asked for are gone: an old save simply drops them */
    p.seenHowTo = p.seenHowTo && typeof p.seenHowTo === 'object' ? Object.fromEntries(Object.keys(p.seenHowTo).filter((k) => p.seenHowTo[k] === true).slice(0, 12).map((k) => [String(k).slice(0, 24), true])) : {}; /* the game modes whose how-to has been shown */
    p.unlocks = Object.fromEntries(['play', 'library', 'leaderboard'].filter((k) => p.unlocks && (p.unlocks[k] === 1 || p.unlocks[k] === 2)).map((k) => [k, p.unlocks[k]])); /* what Pip has seen of the areas that open as you play: 1 = seen closed, 2 = Pip has said it is open */
    p.assessment = cleanAssessment(p.assessment); /* what the Knowledge Check-in learned, or nothing if it has not been taken */
    p.assessHistory = cleanHistory(p.assessHistory); /* where each check-in put the player, oldest first (the timeline on the Feature Library) */
    if (p.assessment && !p.assessHistory.length) p.assessHistory = [{ at: p.assessment.at || Number(p.created) || Date.now(), stage: p.assessment.stage }]; /* a check-in made before the timeline existed is its first point */
    p.assessXpMonth = monthOk(p.assessXpMonth) ? p.assessXpMonth : ''; /* the month its XP was last given: it is given once a month, however often it is taken */
    delete p.assessXp; /* the first versions gave their XP once, ever */
    p.access = FD.access && FD.access.clean ? FD.access.clean(p.access) : null; /* what the player said they can use at work ({ ids, at, by }), or null while they have not said (everything is available) */
    p.checkin = monthOk(p.checkin) ? p.checkin : ''; /* the month the monthly check-in popup was last dealt with (taken, started or put off) */
    p.xp = Math.max(0, Number(p.xp) || 0);
    p.stats = Object.assign(d.stats, p.stats && typeof p.stats === 'object' ? p.stats : {});
    delete p.stats.winStreak; delete p.stats.maxWinStreak; /* ordinary win streaks are gone: only the Daily streak counts */
    if (!Array.isArray(p.stats.hist) || p.stats.hist.length !== 5) p.stats.hist = [0, 0, 0, 0, 0];
    p.daily = Object.assign(d.daily, p.daily && typeof p.daily === 'object' ? p.daily : {});
    p.daily.results = p.daily.results && typeof p.daily.results === 'object' ? p.daily.results : {};
    /* a streak pause ({ start, end }: the first and last day it covers) and the last day of the cooling off after one (a new pause cannot start before the day after it) */
    p.daily.pause = pauseOf(p) ? { start: p.daily.pause.start, end: p.daily.pause.end } : null;
    p.daily.cool = keyOkD(p.daily.cool) ? p.daily.cool : '';
    ['collection', 'badges', 'active', 'counters', 'packs'].forEach((k) => { p[k] = p[k] && typeof p[k] === 'object' && !Array.isArray(p[k]) ? p[k] : {}; });
    Object.keys(p.packs).forEach((k) => {
      const e = p.packs[k];
      if (!e || typeof e !== 'object' || Array.isArray(e)) { delete p.packs[k]; return; }
      e.done = Array.isArray(e.done) ? e.done.filter((x) => typeof x === 'string') : [];
      if (e.since !== undefined) e.since = Number(e.since) || 0;
      if (e.opened !== undefined) e.opened = Number(e.opened) || 0;
      if (e.queue !== undefined) e.queue = Array.isArray(e.queue) ? e.queue.filter((x) => typeof x === 'string').slice(0, 80) : [];
    });
    p.history = Array.isArray(p.history) ? p.history : [];
    /* the best score in a game of rounds (Free Play or Feature Hunt) */
    p.roundsBest = Number(p.roundsBest) || 0;
    /* the timer is gone from Free Play: a timed round left unfinished, the best score and the counters it kept are let go, and so are the one-puzzle games older versions kept
       under 'free' and 'hunt' (a game of rounds is saved under 'rounds:free' and 'rounds:hunt') */
    delete p.speedBest;
    ['speedRounds', 'speedBestSolved', 'played_speed'].forEach((k) => { delete p.counters[k]; });
    ['speed', 'free', 'hunt'].forEach((k) => { delete p.active[k]; });
    delete p.badges['speed-demon']; delete p.badges['speed-5']; delete p.badges['speed-10'];
    /* badges that were retired (they overlapped others, or what they asked for is gone): they leave the save, so the count is always out of what the game has */
    ['daily-14', 'daily-flawless', 'prompt-5', 'review-run', 'hard-hero', 'expert-insider', 'night-owl'].forEach((k) => { delete p.badges[k]; });
    delete p.counters.darkMode;
    /* Prompt Pick and Scenario Match results (the same shape) */
    p.prompts = cleanQuiz(p.prompts, cfg.promptPick);
    p.match = cleanQuiz(p.match, cfg.scenarioMatch);
    /* Team Battle is gone: a game left unfinished in it is let go, and every other game mode is a hint game, a scenario or a prompt */
    delete p.active.team;
    p.history.forEach((h) => { if (h && typeof h === 'object' && !h.kind) h.kind = h.mode === 'prompt' ? 'prompt' : h.mode === 'match' ? 'match' : 'hunt'; });
    /* a Microsoft account belongs to the one profile that carries its id */
    if (p.account && typeof p.account === 'object' && !Array.isArray(p.account) && /^ms_[0-9a-f]{24}$/.test(p.id)) {
      const a = p.account;
      p.account = { provider: 'microsoft', name: clean(a.name, 120), email: clean(a.email, 160), tenant: clean(a.tenant, 64), at: Number(a.at) || Date.now() };
    } else delete p.account;
    return p;
  }
  function fresh() {
    const p = newProfile('Player', 'blue');
    return { v: 2, activeProfile: p.id, profiles: { [p.id]: p }, settings: defaultSettings(), meta: { created: Date.now(), onboarded: false } };
  }
  function load() {
    try { const raw = storage.get(KEY) || storage.get(OLD_KEY); state = raw ? JSON.parse(raw) : fresh(); } catch (e) { state = fresh(); }
    if (!state || typeof state !== 'object') state = fresh();
    const saved = state.settings && typeof state.settings === 'object' && !Array.isArray(state.settings) ? state.settings : {};
    state.settings = Object.assign(defaultSettings(), saved);
    ['relaxed', 'unlockAll', 'sampleBoard', 'theme'].forEach((k) => { delete state.settings[k]; }); /* settings from older versions that no longer exist */
    /* the leaderboard switch used to say "hide my profile" and now says "show my profile": an old choice carries over */
    if ('hideFromBoard' in saved) { if (!('showOnBoard' in saved)) state.settings.showOnBoard = !saved.hideFromBoard; delete state.settings.hideFromBoard; }
    delete state.community; /* community packs were retired */
    state.meta = state.meta || {};
    /* sounds are on from the start now: a device still on the old default (off) is switched on, once. After that the Settings switch is the player's own choice. */
    if (!state.meta.soundsOn) { state.meta.soundsOn = true; state.settings.sound = true; }
    delete state.meta.event; /* the live event code was retired */
    if (!state.profiles || !Object.keys(state.profiles).length) { const f = fresh(); state.profiles = f.profiles; state.activeProfile = f.activeProfile; }
    Object.values(state.profiles).forEach(ensureProfile);
    if (!state.profiles[state.activeProfile]) state.activeProfile = Object.keys(state.profiles)[0];
    state.v = 2;
    return state;
  }
  /* nothing is written until the save has been read: a page that only loads this file (a script check, a test page) must never replace a player's progress with an empty save */
  const saveNow = () => { if (!state || typeof state !== 'object') return; try { storage.set(KEY, JSON.stringify(state)); } catch (e) { /* quota */ } };
  const save = debounce(saveNow, 200);
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });

  const profile = () => state.profiles[state.activeProfile];
  const settings = () => state.settings;
  const changed = () => { save(); bus.emit('change'); };

  /* ---------- settings -> DOM ---------- */
  function applySettings() {
    const s = state.settings, root = document.documentElement;
    const sys = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.dataset.motion = s.motion === 'reduce' || (s.motion === 'system' && sys) ? 'reduce' : 'full';
    root.dataset.contrast = s.contrast ? 'high' : 'normal';
    root.dataset.shift = s.colourShift === false ? 'off' : 'on';
    root.style.fontSize = Math.round(100 * Math.min(2, Math.max(0.8, Number(s.textScale) || 1))) + '%';
  }
  function setSetting(k, v) { state.settings[k] = v; applySettings(); changed(); }

  /* ---------- who the player is: their name and picture (a name that comes from a Microsoft account is not changed here) ---------- */
  function updateProfile(o = {}) {
    const p = profile();
    if (Object.prototype.hasOwnProperty.call(o, 'name') && !p.account) { const n = clean(o.name, 24); if (n) p.name = n; }
    if (Object.prototype.hasOwnProperty.call(o, 'avatar')) {
      /* a ready-made avatar has to have been won (the one already in use stays, whatever it is) */
      const pic = FD.cleanPic(o.avatar), cur = FD.cleanPic(p.avatar);
      const won = !pic || pic.kind !== 'preset' || FD.avatarUnlocked(p).includes(pic.id) || (cur && cur.kind === 'preset' && cur.id === pic.id);
      if (won) p.avatar = pic;
    }
    changed();
    return { name: p.name, avatar: p.avatar };
  }

  /* ---------- Knowledge Check-in: finishing it saves what it learned and gives its XP, once a month (a retake in the same month gives none). It adds no Feature Library cards, stats or history,
     only a point on the timeline of where each check-in put the player. The packs made for the player are made from what it saved, so a later check-in starts them over. ---------- */
  function recordAssessment(result, today = dateKey()) {
    const p = profile(), month = String(today).slice(0, 7), rankBefore = FD.scoring.rank(p.xp).index;
    const a = cleanAssessment(result);
    if (!a) return null;
    const old = p.assessment;
    a.at = a.at || Date.now();
    a.prev = old ? { stage: old.stage, at: old.at } : null; /* the check-in before this one: what moved, for the result and the timeline */
    p.assessment = a; p.checkin = month;
    p.assessHistory = cleanHistory(p.assessHistory).concat([{ at: a.at, stage: a.stage }]).slice(-24);
    Object.keys(p.packs).filter((k) => k.startsWith('mfy-')).forEach((k) => { delete p.packs[k]; delete p.active['pack:' + k]; });
    delete p.active.assess;
    let xp = 0, levelUp = null;
    if (p.assessXpMonth !== month) { xp = a.redo ? cfg.assessment.xpRedo : cfg.assessment.xp; p.xp += xp; p.assessXpMonth = month; const after = FD.scoring.rank(p.xp); if (after.index > rankBefore) levelUp = after.rank; }
    /* the badges for it: finishing a check-in, and being placed on a higher stage than the check-in before */
    const up = !!old && a.stage > old.stage;
    p.counters.checkIns = (p.counters.checkIns || 0) + 1;
    if (up) p.counters.checkInUps = (p.counters.checkInUps || 0) + 1;
    const newBadges = FD.badges.evaluate(p, { event: 'assessment' }, FD.lib);
    changed();
    return { xp, levelUp, first: !old, month, newBadges, stage: a.stage, up };
  }
  /* the monthly check-in popup: asked once a month, on the first weekday the game is opened in it (a brand-new player is not asked until the month after they start) */
  const checkinDue = (today = dateKey()) => state.meta.onboarded === true && !isWeekend(today) && String(today).slice(0, 7) > (profile().checkin || '');
  function checkinHandled(today = dateKey()) { profile().checkin = String(today).slice(0, 7); changed(); }
  /* the XP a check-in earns: less for a player who has finished every pathway and is re-exploring (`redo`) */
  const checkinXp = (redo) => (redo ? cfg.assessment.xpRedo : cfg.assessment.xp);
  /* whether finishing the check-in now would earn its XP (it is given once a month) */
  const checkinXpDue = (today = dateKey()) => profile().assessXpMonth !== String(today).slice(0, 7);
  /* ---------- in-progress games (Daily Challenge, games of rounds in Free Play and Feature Hunt) ---------- */
  const getActive = (key) => profile().active[key] || null;
  function setActive(key, data) { profile().active[key] = data; save(); }
  function clearActive(key) { delete profile().active[key]; save(); }

  /* ---------- streaks: trying a Daily Challenge keeps the streak (solved or not). A weekday with no Daily, or a Daily that ran out of time (expired), ends it. Saturdays and Sundays have no challenge, so they neither extend nor break a streak.
     A pause (for a holiday or leave) covers the weekdays the player chose: those days neither break the streak nor add to it. ---------- */
  function keyOkD(k) { return typeof k === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(k); }
  /* the pause the player has set: { start, end } (the first and the last day it covers), or null */
  function pauseOf(p = profile()) { const z = p.daily && p.daily.pause; return z && keyOkD(z.start) && keyOkD(z.end) && z.start <= z.end ? z : null; }
  const isPaused = (key, p = profile()) => { const z = pauseOf(p); return !!z && key >= z.start && key <= z.end; };
  /* every weekday after `last`, up to and including `through`, was a day the player paused (so a streak that last played on `last` is still alive at `through`) */
  const covered = (p, last, through) => { for (let w = through; w > last; w = prevWeekday(w)) { if (!isPaused(w, p)) return false; } return true; };
  const streakHolds = (p, last, through) => { const l = lastWeekday(last); return l <= through && covered(p, l, through); };
  function dailyStreak(p = profile(), today = dateKey()) {
    const d = p.daily;
    if (!d.last) return 0;
    const alive = d.last === today || streakHolds(p, d.last, isWeekend(today) ? lastWeekday(today) : prevWeekday(today));
    return alive ? d.streak : 0;
  }
  const dailyResult = (key, p = profile()) => p.daily.results[key] || null;

  /* ---------- pausing the streak (a holiday, leave) ----------
     A pause is chosen for a run of dates (`start` and `end`, both included); only one is set at a time. Once a pause has started and then finished, or been stopped, a week of cooling off follows: a new pause cannot start until the day after it.
     Cancelling a pause before it starts costs nothing (no cooling off); stopping one that has started begins the cooling off from that day; extending one that is running pushes the cooling off back with it. */
  const COOL_DAYS = 7;
  /* where the pause is: 'none', 'scheduled' (it has not started), 'active' (today is one of its days) or 'cooling' (it is over, and a new one cannot start yet). start and end are its days (or ''), coolEnd the last day of the cooling off
     (or ''), and canStart the first day a new pause may start (today, or the day after the cooling off). */
  function pauseState(p = profile(), today = dateKey()) {
    const z = pauseOf(p), { addDays } = FD.u;
    let cool = keyOkD(p.daily.cool) ? p.daily.cool : '';
    if (z && z.start <= today) { const e = addDays(z.end, COOL_DAYS); if (e > cool) cool = e; }
    const kind = z && today < z.start ? 'scheduled' : z && today <= z.end ? 'active' : cool && cool >= today ? 'cooling' : 'none';
    return { kind, start: z ? z.start : '', end: z ? z.end : '', coolEnd: cool, canStart: cool && cool >= today ? addDays(cool, 1) : today };
  }
  const PAUSE_MAX_DAYS = 365;
  /* set a pause: { ok: true } or { error } ('dates': not two days in order, 'past': it starts before today, 'busy': one is already set, 'cool': it starts in the cooling off (canStart says when it can), 'long': more than a year) */
  function pauseStreak(start, end, today = dateKey()) {
    const p = profile(), st = pauseState(p, today), { addDays } = FD.u;
    if (!keyOkD(start) || !keyOkD(end) || end < start) return { error: 'dates' };
    if (start < today) return { error: 'past' };
    if (st.kind === 'scheduled' || st.kind === 'active') return { error: 'busy' };
    if (start < st.canStart) return { error: 'cool', canStart: st.canStart };
    if (end > addDays(start, PAUSE_MAX_DAYS)) return { error: 'long' };
    p.daily.cool = st.coolEnd; /* the cooling off of the pause that was set before is kept, even if this new one is cancelled */
    p.daily.pause = { start, end };
    changed();
    return { ok: true };
  }
  /* a pause that has not started can be cancelled at any time, with no cooling off */
  function cancelPause(today = dateKey()) {
    const p = profile();
    if (pauseState(p, today).kind !== 'scheduled') return { error: 'none' };
    p.daily.pause = null;
    changed();
    return { ok: true };
  }
  /* a pause that is running can be stopped: today is not paused any more, and the cooling off starts today */
  function stopPause(today = dateKey()) {
    const p = profile(), st = pauseState(p, today), { addDays } = FD.u;
    if (st.kind !== 'active') return { error: 'none' };
    const yesterday = addDays(today, -1), cool = addDays(today, COOL_DAYS - 1);
    if (yesterday >= p.daily.pause.start) p.daily.pause.end = yesterday; else p.daily.pause = null;
    if (!keyOkD(p.daily.cool) || cool > p.daily.cool) p.daily.cool = cool;
    changed();
    return { ok: true };
  }
  /* a pause that is running can be made longer (a later last day), and the cooling off moves back with it */
  function extendPause(end, today = dateKey()) {
    const p = profile(), st = pauseState(p, today);
    if (st.kind !== 'active') return { error: 'none' };
    if (!keyOkD(end) || end <= st.end) return { error: 'dates' };
    if (end > FD.u.addDays(st.start, PAUSE_MAX_DAYS)) return { error: 'long' };
    p.daily.pause.end = end;
    changed();
    return { ok: true };
  }

  /* ---------- the big one: record a finished game ---------- */
  function recordGame(r) {
    const p = profile(), s = p.stats, f = r.feature;
    const rankBefore = FD.scoring.rank(p.xp).index;
    const out = { won: !!r.won, expired: !!r.expired, feature: f, hints: r.hintsUsed, timeMs: r.timeMs, breakdown: null, xp: 0, levelUp: null, newBadges: [], firstTime: false, dailyStreak: null, bonusXp: [] };
    const entry = p.collection[f.id] || (p.collection[f.id] = { solved: 0, seen: 0, bestHints: null, first: null });
    const lookBefore = FD.scoring.needsLook(entry), packMiss = r.mode === 'pack' && !r.won;
    s.played++;
    if (r.mode) p.counters['played_' + r.mode] = (p.counters['played_' + r.mode] || 0) + 1; /* how many games in each way to play (daily, free, hunt, pack) */

    if (r.won) {
      if (isWeekend(dateKey())) tallyDay(p, 'weekendDays');
      const b = FD.scoring.compute({ hints: r.hintsUsed, ms: r.timeMs, mode: r.mode });
      out.breakdown = b;
      s.won++;
      s.totalScore += b.total; s.bestScore = Math.max(s.bestScore, b.total);
      s.hist[Math.min(4, Math.max(0, r.hintsUsed - 1))]++;
      if (r.timeMs != null) { s.totalTimeMs += r.timeMs; s.fastestMs = s.fastestMs == null ? r.timeMs : Math.min(s.fastestMs, r.timeMs); }
      out.firstTime = entry.solved === 0;
      entry.solved++; entry.bestHints = entry.bestHints == null ? r.hintsUsed : Math.min(entry.bestHints, r.hintsUsed);
      entry.first = entry.first || Date.now();
    } else {
      s.lost++; s.fails++; if (!packMiss) entry.seen++;
    }

    /* Brush Up follows the latest try: a miss puts the feature on the list, getting it right (in any number of hints) takes it off. A miss inside a pack does not touch it: the puzzle stays in the pack to be tried again. */
    if (!packMiss) entry.last = { won: !!r.won, hints: r.hintsUsed, t: Date.now() };
    const lookAfter = FD.scoring.needsLook(entry);
    out.review = lookAfter ? (lookBefore ? 'stays' : 'added') : (lookBefore ? 'cleared' : null);
    if (out.review === 'cleared') p.counters.reviewCleared = (p.counters.reviewCleared || 0) + 1;

    /* daily bookkeeping */
    if (r.mode === 'daily' && r.dateKey) {
      const d = p.daily;
      const continues = !!d.last && streakHolds(p, d.last, prevWeekday(r.dateKey));
      d.results[r.dateKey] = { id: f.id, won: !!r.won, hints: r.hintsUsed, score: out.breakdown ? out.breakdown.total : 0, timeMs: r.timeMs, expired: !!r.expired };
      if (!r.expired) { d.streak = d.last === r.dateKey ? d.streak : (continues ? d.streak + 1 : 1); d.max = Math.max(d.max, d.streak); }
      else d.streak = 0;
      d.last = r.dateKey;
      out.dailyStreak = d.streak;
      delete p.active['daily:' + r.dateKey];
    }

    /* XP: a correct answer earns its score plus bonuses; a live Daily streak lifts every correct answer */
    let xp = r.won ? out.breakdown.total : cfg.lossXp;
    if (r.won) {
      if (out.firstTime) { xp += cfg.newFeatureXp; out.bonusXp.push(['New feature collected', cfg.newFeatureXp]); }
      if (r.mode === 'daily') { xp += cfg.dailyBonusXp; out.bonusXp.push(['Daily Challenge bonus', cfg.dailyBonusXp]); }
      const days = r.mode === 'daily' ? p.daily.streak : dailyStreak(p);
      const pct = FD.scoring.streakXpPct(days);
      if (pct > 0) { const extra = Math.max(1, Math.round(xp * pct)); xp += extra; out.bonusXp.push([`${days}-day Daily streak +${Math.round(pct * 100)}%`, extra]); }
    }
    out.xp = xp; p.xp += xp;
    if (r.mode === 'daily' && r.dateKey && p.daily.results[r.dateKey]) {
      Object.assign(p.daily.results[r.dateKey], { breakdown: out.breakdown, xp, bonusXp: out.bonusXp, guesses: r.guesses || [] });
    }
    const rankAfter = FD.scoring.rank(p.xp);
    if (rankAfter.index > rankBefore) out.levelUp = rankAfter.rank;

    p.history.unshift({ t: Date.now(), mode: r.mode, kind: 'hunt', id: f.id, name: f.name, won: !!r.won, hints: r.hintsUsed, score: out.breakdown ? out.breakdown.total : 0, timeMs: r.timeMs });
    if (p.history.length > 60) p.history.length = 60;

    out.newBadges = FD.badges.evaluate(p, { won: !!r.won, hintsUsed: r.hintsUsed, timeMs: r.timeMs, mode: r.mode, feature: f }, FD.lib);
    changed();
    if (FD.board && FD.board.submit) FD.board.submit(r, out);
    return out;
  }

  /* a Daily Challenge that was started but not finished when its day ended is over: it is recorded as expired (no points, and the streak starts again).
     (Weekend keys can only come from older versions: they never touch a streak, so they are just cleared.) */
  function expireDailies(today = dateKey()) {
    const p = profile(), done = [];
    Object.keys(p.active).filter((k) => k.startsWith('daily:') && k.slice(6) < today).sort().forEach((k) => {
      const date = k.slice(6), saved = p.active[k];
      delete p.active[k];
      if (isWeekend(date) || p.daily.results[date] || isPaused(date, p)) return; /* a day the player paused is not a missed one */
      if (saved && (saved.kind === 'match' || saved.kind === 'prompt')) {
        const scn = FD.quiz(saved.kind).byId[saved.id], qf = scn && FD.lib.byId[scn.feature];
        if (qf) { recordDailyQuiz(saved.kind, { scn, feature: qf, tries: FD.quiz(saved.kind).maxTries(), timeMs: 0, dateKey: date, won: false, expired: true }); done.push(date); }
        return;
      }
      const g = FD.Game.restore(saved);
      if (!g) return;
      g.expire();
      recordGame({ mode: 'daily', dateKey: date, feature: g.f, won: false, expired: true, hintsUsed: g.max, timeMs: Math.round(g.activeMs), guesses: g.guesses });
      done.push(date);
    });
    if (!done.length) changed();
    return done;
  }

  /* counts a different calendar day for a badge (Pip's Friend, Weekend Wanderer): the counter goes up once for each day, however many times it happens that day */
  function tallyDay(p, name) {
    const day = FD.u.keyToDay(dateKey());
    if (p.counters[name + 'Last'] === day) return;
    p.counters[name + 'Last'] = day;
    p.counters[name] = (p.counters[name] || 0) + 1;
  }

  /* counters for engagement badges (prompt copies, doc opens...) */
  function bump(name, n = 1, max) {
    const p = profile();
    p.counters[name] = max ? Math.max(p.counters[name] || 0, n) : (p.counters[name] || 0) + n;
    if (name === 'pipHellos') tallyDay(p, 'pipDays');
    const earned = FD.badges.evaluate(p, { event: name }, FD.lib);
    changed();
    return earned;
  }

  /* ---------- pack and spotlight progress: a puzzle that is done is not offered again until the pack is finished ---------- */
  /* When the player last got a puzzle right anywhere (0 when it is not done): a Feature Hunt puzzle is its feature's id, a question is 'match:<id>' or 'prompt:<id>'. */
  function doneAt(p, key) {
    if (key.startsWith('match:') || key.startsWith('prompt:')) {
      const m = key.startsWith('match:'), e = ((m ? p.match : p.prompts).seen || {})[key.slice(m ? 6 : 7)];
      return e && FD.scoring.solvedIn((m ? p.match : p.prompts).seen, key.slice(m ? 6 : 7)) ? Math.max(1, Number(e.last) || 0) : 0;
    }
    const c = p.collection[key];
    return c && c.solved > 0 ? Math.max(1, (c.last && c.last.won ? c.last.t : c.first) || 0) : 0;
  }
  /* A pack's progress is every puzzle in it that is done: played in the pack, or got right anywhere else since the pack was last started again (Free Play, a game mode of its own,
     another pack, the Daily). Brush Up is the exception: it is only what it is playing right now.
     A pack counts as started once a puzzle is done, or while one is left half-played (that game waits for you, paused). */
  /* When a pack came to be, so a pack that has only just been added does not start part-finished: a pack made for you counts what is done after its Knowledge Check-in made it, and a monthly spotlight counts from the
     first day of its month. (Starting a pack again moves this on to that moment.) */
  function packBorn(p, id) {
    if (id.startsWith('mfy-')) return (p.assessment && Number(p.assessment.at)) || 0;
    if (id.startsWith('spot-')) { const th = (FD.lib.themes || []).find((x) => 'spot-' + x.id === id); return th ? new Date(th.year, th.month - 1, 1).getTime() : 0; }
    return 0;
  }
  function packProgress(id, ids) {
    const p = profile(), e = p.packs[id], review = id === 'review';
    const since = (e && e.since) || packBorn(p, id);
    const done = ids.filter((x) => (e && e.done.includes(x)) || (!review && doneAt(p, x) > since));
    /* opened: the player has opened this pack itself (Play took them into it), which is more than having done some of its puzzles elsewhere. A pack that already has a puzzle done in it, a finished run or a restart
       was opened, even in a save from before this was kept. */
    const opened = !!(e && (e.opened || e.finished || (e.runs || 0) > 0 || e.done.length));
    return { done, count: done.length, total: ids.length, pct: ids.length ? Math.round((done.length / ids.length) * 100) : 0, started: done.length > 0 || !!(ids.length && p.active['pack:' + id]), complete: ids.length > 0 && done.length >= ids.length, opened };
  }
  function packOpened(id) {
    const p = profile(), e = p.packs[id] || (p.packs[id] = { done: [], runs: 0, finished: null });
    if (e.opened) return;
    e.opened = Date.now();
    changed();
  }
  function packMarkDone(id, featureId, ids) {
    const p = profile(), e = p.packs[id] || (p.packs[id] = { done: [], runs: 0, finished: null });
    if (!e.done.includes(featureId)) e.done.push(featureId);
    const finished = packProgress(id, ids).complete && !e.finished;
    if (finished) e.finished = Date.now();
    changed();
    return finished;
  }
  function packRestart(id) {
    const p = profile(), e = p.packs[id] || (p.packs[id] = { done: [], runs: 0, finished: null });
    e.done = []; e.finished = null; e.since = Date.now(); e.runs = (e.runs || 0) + 1; /* puzzles done before now no longer count towards this pack */
    delete p.active['pack:' + id]; /* a half-played feature is let go too: the pack starts from the beginning */
    changed();
  }
  /* Brush Up is a pack that is made for you: each run plays what needs a brush up at that moment (its queue).
     The queue holds keys: a Feature Hunt puzzle is its feature's id, a question is 'match:<scenario id>' or 'prompt:<scenario id>'. */
  function reviewStart(keys) {
    const p = profile(), e = p.packs.review || (p.packs.review = { done: [], runs: 0, finished: null });
    e.queue = keys.filter((x) => typeof x === 'string').slice(0, 80); e.done = []; e.finished = null; e.runs = (e.runs || 0) + 1;
    delete p.active['pack:review'];
    changed();
  }

  /* ---------- Scenario Match and Prompt Pick: every round you answer is recorded straight away. Its points are XP one for one (like every other mode),
     it is added to your play history, and a finished game adds a bonus when every pick was right first time (Prompt Pick: every round's order exactly right).
     A Scenario Match question is solved when its best option is picked within the allowed picks (it.solved is true). Miss them all (it.solved is false) and it earns nothing and goes to
     Brush Up, until it is solved. A Prompt Pick round is checked once: it is solved when the strongest prompt was put first and no more than 2 prompts are out of place (FD.prompts.score), and a round that is not
     still earns the points for the prompts that were in (or next to) their right places (it.points) but goes to Brush Up. it.exact: the whole order was right, which is what "firstTry" (and the promptFirstTry counter) mean for Prompt Pick.
     ctx.mode says which way it was played: 'free', 'pack', 'daily' (see recordDailyQuiz), or the game mode's own name when it is played on its own page. ---------- */
  const statsFor = (p, kind) => (kind === 'match' ? p.match : p.prompts);
  const qcfg = (kind) => (kind === 'match' ? cfg.scenarioMatch : cfg.promptPick);
  const KIND_NAME = { hunt: 'Feature Hunt', match: 'Scenario Match', prompt: 'Prompt Pick' };
  /* note a question as played in its stats: met once more, solved or missed. Returns 'added', 'stays', 'cleared' or null (the Brush Up change). */
  function markSeen(p, s, id, solved, first, inPack) {
    const e = s.seen[id] || (s.seen[id] = { n: 0, firstTry: 0, last: 0, won: 0 });
    const missBefore = !!e.miss;
    e.n++; if (first) e.firstTry++; if (solved || !inPack) e.last = Date.now(); /* a miss inside a pack leaves the question as it was (it must not count as done) */
    /* a miss inside a pack is not added to Brush Up (the question stays in the pack until it is solved); one that was already there stays */
    if (solved) { e.won = (e.won || 0) + 1; delete e.miss; } else if (!inPack) e.miss = 1;
    const review = e.miss ? (missBefore ? 'stays' : 'added') : (missBefore ? 'cleared' : null);
    if (review === 'cleared') p.counters.reviewCleared = (p.counters.reviewCleared || 0) + 1;
    return review;
  }
  function recordQuizRound(kind, it, feature, ctx = {}) {
    const p = profile(), s = statsFor(p, kind);
    const rankBefore = FD.scoring.rank(p.xp).index;
    const pk = kind === 'prompt', solved = it.solved !== false, pts = solved || pk ? Math.max(0, it.points || 0) : 0, first = pk ? solved && !!it.exact : solved && it.tries === 1, way = ctx.mode || kind;
    const out = { kind, solved, points: pts, xp: pts, firstTry: first, review: null, levelUp: null, newBadges: [] };
    s.questions++; s.points += pts; if (solved) s.correct++; if (first) s.firstTry++;
    if (solved && isWeekend(dateKey())) tallyDay(p, 'weekendDays');
    out.review = markSeen(p, s, it.id, solved, first, ctx.mode === 'pack');
    p.xp += out.xp;
    if (first) { const c = kind === 'match' ? 'matchFirstTry' : 'promptFirstTry'; p.counters[c] = (p.counters[c] || 0) + 1; }
    p.counters['played_' + way] = (p.counters['played_' + way] || 0) + 1;
    p.history.unshift({ t: Date.now(), mode: way, kind, id: feature ? feature.id : '', name: feature ? feature.name : KIND_NAME[kind], won: solved, hints: it.tries, tries: it.tries, score: pts, timeMs: ctx.timeMs == null ? null : ctx.timeMs, sid: it.id });
    if (p.history.length > 60) p.history.length = 60;
    const after = FD.scoring.rank(p.xp);
    if (after.index > rankBefore) out.levelUp = after.rank;
    out.newBadges = FD.badges.evaluate(p, { event: kind }, FD.lib);
    changed();
    return out;
  }
  /* the end of a game: it counts as played, may be a new best, and a perfect one earns a bonus */
  function recordQuizGame(kind, items) {
    const p = profile(), s = statsFor(p, kind), pl = qcfg(kind), pre = kind === 'match' ? 'match' : 'prompt';
    const rankBefore = FD.scoring.rank(p.xp).index;
    const out = { kind, rounds: items.length, points: items.reduce((a, it) => a + (it.points || 0), 0), firstTry: items.filter((it) => it.solved !== false && (kind === 'prompt' ? it.exact : it.tries === 1)).length, missed: items.filter((it) => it.solved === false).length, perfect: false, best: false, bonusXp: 0, levelUp: null, newBadges: [] };
    out.perfect = items.length >= pl.perfectMinRounds && out.firstTry === items.length;
    out.best = out.points > s.bestRun;
    s.runs++; s.bestRun = Math.max(s.bestRun, out.points); if (out.perfect) s.perfectRuns++;
    out.bonusXp = out.perfect ? items.length * pl.perfectBonusPerRound : 0;
    p.xp += out.bonusXp;
    if (out.perfect) p.counters[pre + 'Perfect'] = (p.counters[pre + 'Perfect'] || 0) + 1;
    if (out.perfect && items.length >= pl.perfectBadgeRounds) p.counters[pre + 'PerfectLong'] = (p.counters[pre + 'PerfectLong'] || 0) + 1; /* a perfect game of 5 or more rounds (Perfect Match, Prompt Pro) */
    if (out.perfect && kind === 'prompt' && items.length >= pl.rounds.max) p.counters.promptPerfectTen = (p.counters.promptPerfectTen || 0) + 1; /* a perfect game of the longest length (Perfect Ten) */
    const after = FD.scoring.rank(p.xp);
    if (after.index > rankBefore) out.levelUp = after.rank;
    out.newBadges = FD.badges.evaluate(p, { event: kind }, FD.lib);
    changed();
    return out;
  }

  /* the end of a game of rounds in Free Play or Feature Hunt (every puzzle in it was recorded as it was answered, so this only adds the game itself): it may be a new best score,
     and a game of enough rounds counts towards the round badges. items: [{ won, points, ... }] */
  function recordRoundsGame(mode, items) {
    const p = profile();
    const solved = items.filter((it) => it.won).length, points = items.reduce((a, it) => a + (it.points || 0), 0);
    const out = { mode, rounds: items.length, solved, points, best: points > (p.roundsBest || 0), newBadges: [] };
    p.roundsBest = Math.max(p.roundsBest || 0, points);
    p.counters.roundBestSolved = Math.max(p.counters.roundBestSolved || 0, solved);
    if (items.length >= cfg.roundGameMin) p.counters.roundGames = (p.counters.roundGames || 0) + 1;
    out.newBadges = FD.badges.evaluate(p, { event: 'rounds' }, FD.lib);
    changed();
    return out;
  }

  /* The Daily Challenge can be a Scenario Match or Prompt Pick question. A Scenario Match scores the points for the pick it was found on (50, 30 or 10) plus the Speed Bonus, keeps the Daily
     streak, and adds the same Daily bonuses. Miss all the picks and the answer is revealed: no points, no Daily bonus, it goes to Brush Up, but the streak still carries on. Let the day end before it is finished and it is expired, which ends the streak.
     A Prompt Pick scores its rank points (r.points, up to 80) for the order it was checked with, and the Speed Bonus on top only when it is won (solved: the strongest prompt first and no more than 2 prompts out of place); any other order is a
     miss (no Speed Bonus, no Daily bonus, Brush Up, but the streak carries on) that still earns its points as XP, and a day that ran out of time earns nothing and ends the streak.
     r = { scn, feature, tries (always 1 for Prompt Pick), timeMs, dateKey, won, expired, points, exact, order (Prompt Pick: the points, whether it was exact and the order it was checked with) } */
  function recordDailyQuiz(kind, r) {
    const p = profile(), f = r.feature, s = statsFor(p, kind), d = p.daily;
    const rankBefore = FD.scoring.rank(p.xp).index, won = !!r.won;
    const pk = kind === 'prompt', exact = pk && won && !!r.exact, qz = FD.quiz(kind);
    const base = pk ? Math.min(qz.maxRoundPoints(), Math.max(0, Math.round(+r.points || 0))) : (won ? qz.pointsFor(r.tries) : 0);
    const out = { kind, won, expired: !!r.expired, feature: f, hints: r.tries, hintsUsed: r.tries, timeMs: r.timeMs, breakdown: null, xp: 0, levelUp: null, newBadges: [], firstTime: false, dailyStreak: null, bonusXp: [], mode: 'daily', dateKey: r.dateKey, review: null, exact };
    /* a question that was missed or ran out of time was still played (a missed hunt counts too), but it only counts as solved when it was */
    s.questions++;
    if (won || base > 0) {
      out.breakdown = FD.scoring.computeQuiz({ points: base, ms: r.timeMs, mode: won ? 'daily' : kind }); /* the Speed Bonus only on a win */
      s.points += out.breakdown.total; /* the score the player was shown, with the Speed Bonus */
    }
    if (won) {
      s.correct++;
      if (pk ? exact : r.tries === 1) { s.firstTry++; const c = kind === 'match' ? 'matchFirstTry' : 'promptFirstTry'; p.counters[c] = (p.counters[c] || 0) + 1; }
    }
    out.review = markSeen(p, s, r.scn.id, won, pk ? exact : won && r.tries === 1);
    p.counters.played_daily = (p.counters.played_daily || 0) + 1;
    const continues = !!d.last && streakHolds(p, d.last, prevWeekday(r.dateKey));
    d.results[r.dateKey] = { id: f.id, kind, sid: r.scn.id, won, hints: r.tries, score: out.breakdown ? out.breakdown.total : 0, timeMs: r.timeMs, grid: [], expired: !!r.expired };
    if (pk) Object.assign(d.results[r.dateKey], { points: base, exact, order: Array.isArray(r.order) ? r.order.slice(0, 4).map((x) => Math.max(0, Math.min(3, Math.round(+x) || 0))) : null });
    if (!r.expired) { d.streak = d.last === r.dateKey ? d.streak : (continues ? d.streak + 1 : 1); d.max = Math.max(d.max, d.streak); } else d.streak = 0;
    d.last = r.dateKey; out.dailyStreak = d.streak;
    delete p.active['daily:' + r.dateKey];
    let xp = won ? out.breakdown.total : (out.breakdown ? out.breakdown.total : cfg.lossXp);
    if (won) {
      xp += cfg.dailyBonusXp; out.bonusXp.push(['Daily Challenge bonus', cfg.dailyBonusXp]);
      const pct = FD.scoring.streakXpPct(d.streak);
      if (pct > 0) { const extra = Math.max(1, Math.round(xp * pct)); xp += extra; out.bonusXp.push([`${d.streak}-day Daily streak +${Math.round(pct * 100)}%`, extra]); }
    }
    out.xp = xp; p.xp += xp;
    Object.assign(d.results[r.dateKey], { breakdown: out.breakdown, xp, bonusXp: out.bonusXp });
    const after = FD.scoring.rank(p.xp);
    if (after.index > rankBefore) out.levelUp = after.rank;
    p.history.unshift({ t: Date.now(), mode: 'daily', kind, id: f.id, name: f.name, won, hints: r.tries, tries: r.tries, score: out.breakdown ? out.breakdown.total : 0, timeMs: r.timeMs, sid: r.scn.id });
    if (p.history.length > 60) p.history.length = 60;
    out.newBadges = FD.badges.evaluate(p, { event: kind + 'Daily', won, timeMs: r.timeMs, mode: 'daily' }, FD.lib);
    changed();
    if (FD.board && FD.board.submit) FD.board.submit({ mode: 'daily', dateKey: r.dateKey, hintsUsed: r.tries, timeMs: r.timeMs, won }, out);
    return out;
  }
  /* ---------- accounts: a Microsoft sign-in gives the player a profile of their own, in place of the guest ("Player") profile ---------- */
  const hasProgress = (p) => !!(p.stats.played || p.xp || Object.keys(p.collection).length || Object.keys(p.daily.results).length || (p.prompts && p.prompts.questions) || (p.match && p.match.questions));
  const guestProfile = () => Object.values(state.profiles).find((p) => !p.account) || null;
  const accountColor = (id) => COLORS[FD.u.hash(id) % COLORS.length];
  /* a = { id: 'ms_' + 24 hex, name, display, email, tenant }.  o.adopt: this device's guest progress moves into a brand-new account */
  function signIn(a, o = {}) {
    const cur = profile();
    let p = state.profiles[a.id], created = false, adopted = false;
    if (!p) {
      if (o.adopt && !cur.account) { p = cur; delete state.profiles[cur.id]; p.id = a.id; adopted = true; }
      else { p = newProfile(a.display, accountColor(a.id)); p.id = a.id; }
      p.color = accountColor(a.id);
      state.profiles[a.id] = p; created = true;
    }
    p.account = { provider: 'microsoft', name: clean(a.name, 120), email: clean(a.email, 160), tenant: clean(a.tenant, 64), at: p.account && p.account.at ? p.account.at : Date.now() };
    p.name = clean(a.display, 24) || 'Player';
    state.activeProfile = a.id;
    changed();
    return { created, adopted };
  }
  /* back to the guest profile (a new one if the guest's progress moved into an account). The account's progress waits for the next sign-in. */
  function signOut() {
    if (!profile().account) return false;
    let g = guestProfile();
    if (!g) { g = newProfile('Player', 'blue'); state.profiles[g.id] = g; }
    state.activeProfile = g.id;
    changed();
    return true;
  }

  /* ---------- backup / restore (one player per device: a backup replaces this player's progress, never who they are) ---------- */
  function exportJSON() {
    const p = JSON.parse(JSON.stringify(profile()));
    delete p.account; /* a backup file never carries a Microsoft identity */
    return JSON.stringify({ app: APP_ID, version: 2, exported: new Date().toISOString(), data: { activeProfile: state.activeProfile, profiles: { [state.activeProfile]: p }, settings: state.settings } }, null, 1);
  }
  function importJSON(text) {
    let j;
    try { j = JSON.parse(text); } catch (e) { return { ok: false, error: 'That does not look like a PLAIGROUND backup (not valid JSON).' }; }
    if (!j || (j.app !== APP_ID && j.app !== OLD_APP_ID) || !j.data || !j.data.profiles || typeof j.data.profiles !== 'object') return { ok: false, error: 'That file is not a PLAIGROUND backup.' };
    const id = j.data.activeProfile && j.data.profiles[j.data.activeProfile] ? j.data.activeProfile : Object.keys(j.data.profiles).find((k) => j.data.profiles[k] && typeof j.data.profiles[k] === 'object');
    if (!id) return { ok: false, error: 'That backup does not contain a player.' };
    const mine = state.activeProfile, cur = state.profiles[mine];
    const q = ensureProfile(j.data.profiles[id]);
    q.id = mine;
    if (cur && cur.account) { q.account = cur.account; q.name = cur.name; } else delete q.account;
    state.profiles[mine] = q;
    changed();
    return { ok: true };
  }
  function resetAll() { state = fresh(); applySettings(); saveNow(); bus.emit('change'); }

  /* ---------- first run + changelog ---------- */
  /* the first-time how-to of each game mode is shown once */
  const howtoSeen = (kind) => profile().seenHowTo[kind] === true;
  function setHowtoSeen(kind) { profile().seenHowTo[String(kind).slice(0, 24)] = true; changed(); }
  const unlockState = (area) => (profile().unlocks || {})[area] || 0;
  /* only ever goes up: 1 when the area was seen closed, 2 once Pip has said it is open */
  function setUnlockState(area, n) { const p = profile(); p.unlocks = p.unlocks || {}; if ((p.unlocks[area] || 0) >= n || !['play', 'library', 'leaderboard'].includes(area)) return; p.unlocks[area] = n; changed(); }
  function onboarded() { return !!state.meta.onboarded; }
  function setOnboarded() { state.meta.onboarded = true; changed(); }
  const changelogSeen = () => state.meta.changelogSeen || '';
  function setChangelogSeen(v) { state.meta.changelogSeen = String(v || ''); changed(); }

  FD.store = {
    load, save, saveNow, on: bus.on, emit: () => bus.emit('change'),
    key: KEY,
    get state() { return state; },
    profile, settings, setSetting, applySettings, profiles: () => Object.values(state.profiles),
    updateProfile, recordAssessment, cleanAssessment, checkinDue, checkinHandled, checkinXpDue, checkinXp, resetAll,
    getActive, setActive, clearActive, dailyStreak, dailyResult, pauseState, pauseStreak, cancelPause, stopPause, extendPause, isPaused, recordGame, expireDailies, bump,
    packProgress, packOpened, packMarkDone, packRestart, reviewStart, recordQuizRound, recordQuizGame, recordRoundsGame, recordDailyQuiz,
    account: () => profile().account || null, signIn, signOut, hasProgress, guestProfile,
    exportJSON, importJSON, onboarded, setOnboarded, howtoSeen, setHowtoSeen, unlockState, setUnlockState, changelogSeen, setChangelogSeen, COLORS
  };
})();
