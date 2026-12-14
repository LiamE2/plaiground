/* PLAIGROUND · scoring, XP, ranks and achievement badges */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const cfg = FD.config;
  const { slug, weekdayOfKey, addDays } = FD.u;

  /* ---------- points (never multiplied: everyone plays on the same scale) ---------- */
  const base = (hints) => cfg.points[Math.min(cfg.points.length, Math.max(1, hints)) - 1];
  /* the Speed Bonus starts at 40 for an instant answer and drops 1 point every 3 seconds, so it is 0 from 2 minutes on */
  const speedWindowMs = cfg.speedBonus.max * cfg.speedBonus.secondsPerPoint * 1000;
  function speed(ms) {
    if (ms == null) return 0;
    return Math.max(0, cfg.speedBonus.max - Math.floor(Math.max(0, ms) / (cfg.speedBonus.secondsPerPoint * 1000)));
  }
  /* the Speed Bonus belongs to the Daily Challenge (whichever game mode the day is); every other way to play scores the answer alone */
  const speedApplies = (mode) => mode === 'daily';
  const withSpeed = (b, ms, mode) => { const s = speedApplies(mode) ? speed(ms) : 0; return { base: b, speed: s, total: b + s }; };
  /* a Feature Hunt answer: the points for the hint it was solved on, plus the Speed Bonus on a Daily Challenge */
  const compute = ({ hints, ms, mode }) => withSpeed(base(hints), ms, mode);
  /* a Scenario Match answer (the points for the pick it was found on) or a Prompt Pick answer (its rank points, up to 80), plus the Speed Bonus on a Daily Challenge */
  const computeQuiz = ({ points, ms, mode }) => withSpeed(Math.max(0, points || 0), ms, mode);
  /* what the score would be right now if the player nailed it (for the live score panel) */

  /* a live Daily Challenge streak earns extra XP on every correct answer */
  const streakXpPct = (days) => Math.min(cfg.streakXpMax, Math.max(0, days) * cfg.streakXpPerDay);

  /* ---------- ranks ---------- */
  function rank(xp) {
    const r = cfg.ranks;
    let i = 0;
    for (let k = 0; k < r.length; k++) if (xp >= r[k].xp) i = k;
    const cur = r[i], next = r[i + 1] || null;
    const pct = next ? Math.min(100, Math.round(((xp - cur.xp) / (next.xp - cur.xp)) * 100)) : 100;
    return { index: i, rank: cur, next, pct, toNext: next ? next.xp - xp : 0 };
  }

  /* ---------- what a player has done with a feature ----------
     Every feature has up to three layers of puzzles: KNOW it (its Feature Hunt, always one), USE it (its Scenario Match scenarios) and PROMPT it (its Prompt Pick scenarios,
     which not every feature has yet). A puzzle is done once it has been solved (a Feature Hunt solved, the best option picked within the allowed picks, or a Prompt Pick order with the strongest prompt first and no more than 2 prompts out of place). A puzzle that was
     missed is not done: it waits in Brush Up until it is solved.
       known      its Feature Hunt is solved
       collected  at least one of its puzzles is done (the Feature Library colours it)
       mastered   every one of its puzzles is done (the Feature Library fills it with colour)
       (a feature with nothing done is Not collected) */
  const known = (p, f) => !!(p.collection[f.id] && p.collection[f.id].solved > 0);
  const byFeature = new WeakMap();
  /* a quiz engine's scenarios grouped by the feature they are about (worked out once per load of the scenarios) */
  const scenariosOf = (eng) => {
    if (!eng || !eng.ready) return {};
    let m = byFeature.get(eng.scenarios);
    if (!m) { m = {}; eng.scenarios.forEach((s) => { (m[s.feature] = m[s.feature] || []).push(s); }); byFeature.set(eng.scenarios, m); }
    return m;
  };
  /* a scenario counts as done once it has been solved (an entry saved by an earlier version has no "won" count, and every scenario it holds was solved) */
  const solvedIn = (seen, id) => { const e = seen && seen[id]; return !!e && (e.won != null ? e.won : e.n) > 0; };
  function layers(p, f) {
    const have = (eng, seen) => { const all = scenariosOf(eng)[f.id] || []; return { total: all.length, done: all.filter((s) => solvedIn(seen, s.id)).length, met: all.filter((s) => seen && seen[s.id]).length }; };
    const use = have(FD.scenarios, p.match && p.match.seen), prompt = have(FD.prompts, p.prompts && p.prompts.seen);
    const know = known(p, f), done = (know ? 1 : 0) + use.done + prompt.done, total = 1 + use.total + prompt.total;
    return {
      know, use, prompt, done, total,
      any: done > 0,
      /* every puzzle this feature has is done (a layer with nothing to play in it is simply not asked) */
      mastered: done === total,
      /* a puzzle done in each of the three layers (so only a feature that has Prompt Pick prompts can be one) */
      triple: know && use.done > 0 && prompt.done > 0
    };
  }
  const collected = (p, f) => layers(p, f).any;
  /* Not collected, Collected or Mastered: how the Feature Library shows a feature */
  function bookState(p, f) {
    const L = layers(p, f);
    if (L.mastered) return 'mastered';
    return L.any ? 'collected' : 'new';
  }

  /* ---------- Brush Up: the puzzles you missed. A Feature Hunt you missed (revealed, or out of hints), or a Scenario Match or Prompt Pick question you missed (a Scenario Match with three
     picks and no best one, or a Prompt Pick where the strongest prompt was not first or more than 2 prompts were out of place). Get one right, in any number of hints, picks or checks, and it comes off the list. The rule reads the latest try.
     A Feature Hunt save from before that was tracked is judged on what the Feature Library already knew (seen, but never solved). ---------- */
  const needsLook = (e) => {
    if (!e) return false;
    if (e.last) return !e.last.won;
    return e.solved === 0 && e.seen > 0;
  };
  /* the features whose Feature Hunt needs a brush up, the most recent miss first */
  function lookList(p, lib) {
    return lib.features
      .filter((f) => needsLook(p.collection[f.id]))
      .sort((a, b) => { const x = p.collection[a.id], y = p.collection[b.id]; return ((y.last && y.last.t) || 0) - ((x.last && x.last.t) || 0) || (a.name < b.name ? -1 : 1); });
  }
  /* everything that needs a brush up, from all three game modes, the most recent miss first:
     { key, kind: 'feature' | 'match' | 'prompt', id, feature }. A pack stores a Feature Hunt puzzle under its feature's id, and a question as 'match:<id>' or 'prompt:<id>'. */
  function lookItems(p, lib) {
    const out = lookList(p, lib).map((f) => ({ key: f.id, kind: 'feature', id: f.id, feature: f.id, t: (p.collection[f.id].last && p.collection[f.id].last.t) || 0 }));
    [['match', FD.scenarios, p.match], ['prompt', FD.prompts, p.prompts]].forEach(([kind, eng, st]) => {
      const seen = (st && st.seen) || {};
      if (!eng || !eng.ready) return;
      eng.scenarios.forEach((s) => { const e = seen[s.id]; if (e && e.miss && lib.byId[s.feature]) out.push({ key: kind + ':' + s.id, kind, id: s.id, feature: s.feature, t: e.last || 0 }); });
    });
    return out.sort((a, b) => b.t - a.t || (a.key < b.key ? -1 : 1));
  }

  /* ---------- badges ---------- */
  const byPathway = (lib, id) => lib.features.filter((f) => f.pathway === id);
  /* When the player has hidden features (see js/21-access.js) a badge that asks for a number of features asks for no more than are left, so it can still be earned. With nothing hidden these are the plain numbers. */
  const cap = (lib, n) => (lib.hidden ? Math.max(1, Math.min(n, lib.features.length)) : n);
  const capPathway = (lib, id) => (lib.hidden ? Math.max(1, Math.min(5, byPathway(lib, id).length)) : 5);
  const earnedBadge = (id) => { try { const p = FD.store && FD.store.state ? FD.store.profile() : null; return !!(p && p.badges && p.badges[id]); } catch (e) { return false; } };
  /* a badge that is about one learning pathway: it goes while that pathway is hidden, unless it was already earned */
  const PATHWAY_BADGE = { 'expert-10': 'studio' };
  const solvedCount = (p, lib, pred) => lib.features.filter((f) => (!pred || pred(f)) && collected(p, f)).length;
  const dailyWins = (p) => Object.values(p.daily.results).filter((r) => r && r.won);
  /* the different calendar months in which a Knowledge Check-in was finished (the last 24 check-ins are kept) */
  const checkInMonths = (p) => new Set((p.assessHistory || []).filter((h) => h && h.at).map((h) => FD.u.dateKey(new Date(h.at)).slice(0, 7))).size;
  /* puzzles to play in each game mode for Mode Explorer */
  const EXPLORE_EACH = 15;
  /* every weekday of a Monday-to-Friday week won (a weekend never matters) */
  const perfectWeek = (p) => Object.keys(p.daily.results).some((k) => weekdayOfKey(k) === 1 && [0, 1, 2, 3, 4].every((n) => { const r = p.daily.results[addDays(k, n)]; return !!(r && r.won); }));
  const masteredCount = (p, lib) => lib.features.filter((f) => layers(p, f).mastered).length;
  const tripleCount = (p, lib) => lib.features.filter((f) => layers(p, f).triple).length;

  /* everything played across the three game modes: Feature Hunt games, then Scenario Match and Prompt Pick questions (each counts when it is answered) */
  function totals(p) {
    const h = p.stats, m = p.match || {}, l = p.prompts || {};
    const hunt = { played: h.played || 0, solved: h.won || 0 };
    const match = { played: m.questions || 0, solved: m.correct || 0, firstTry: m.firstTry || 0 };
    const prompt = { played: l.questions || 0, solved: l.correct || 0, firstTry: l.firstTry || 0 };
    return { hunt, match, prompt, puzzles: hunt.played + match.played + prompt.played, solved: hunt.solved + match.solved + prompt.solved };
  }

  /* which of the game modes and ways to play this player has tried (older saves are read from what they already hold) */
  const modesTried = (p) => ({
    hunt: (p.stats.played || 0) > 0 || (p.counters.played_hunt || 0) > 0 || p.history.some((h) => h.kind === 'hunt'),
    match: (p.match.questions || 0) > 0 || (p.match.runs || 0) > 0,
    prompt: (p.prompts.runs || 0) > 0 || (p.prompts.questions || 0) > 0,
    free: (p.counters.played_free || 0) > 0 || p.history.some((h) => h.mode === 'free'),
    pack: (p.counters.played_pack || 0) > 0 || Object.values(p.packs).some((e) => e && Array.isArray(e.done) && e.done.length > 0)
  });
  const STATIC = [
    { id: 'first-spark', name: 'First Spark', desc: 'Solve your very first feature.', color: 'yellow', icon: 'sparkle', check: (p) => p.stats.won >= 1 },
    { id: 'one-hint', name: 'One-Hint Wonder', desc: 'Guess 5 features from the very first hint.', color: 'pink', icon: 'bulb', check: (p) => (p.stats.hist[0] || 0) >= 5 },
    { id: 'quick-draw', name: 'Quick Draw', desc: `Solve a Daily Challenge in under ${cfg.quickDrawMs / 1000} seconds, in any game mode.`, color: 'green', icon: 'bolt', check: (p, c) => c.won && c.mode === 'daily' && c.timeMs != null && c.timeMs < cfg.quickDrawMs },
    { id: 'comeback', name: 'Comeback Kid', desc: 'Solve 3 features on your very last hint.', color: 'blue', icon: 'refresh', check: (p) => (p.stats.hist[p.stats.hist.length - 1] || 0) >= 3 },
    { id: 'daily-3', name: 'Daily Devotee', desc: 'Keep a Daily streak going for 7 days in a row. Trying the Daily counts, solved or not.', color: 'blue', icon: 'calendar', check: (p) => p.daily.max >= 7 },
    { id: 'daily-7', name: 'Fortnight Warrior', desc: 'Keep a Daily streak going for 14 days in a row.', color: 'orange', icon: 'flame', check: (p) => p.daily.max >= 14 },
    { id: 'daily-30', name: 'Month Maestro', desc: 'Keep a Daily streak going for 30 days in a row.', color: 'red', icon: 'crown', check: (p) => p.daily.max >= 30 },
    { id: 'daily-10', name: 'Daily Regular', desc: 'Solve 40 Daily Challenges.', color: 'green', icon: 'calendar', check: (p) => dailyWins(p).length >= 40 },
    { id: 'collector-10', name: 'Collector', desc: 'Collect 25 features in your Feature Library.', color: 'yellow', icon: 'book', check: (p, c, lib) => solvedCount(p, lib) >= cap(lib, 25) },
    { id: 'collector-25', name: 'Curator', desc: 'Collect 50 features in your Feature Library.', color: 'orange', icon: 'book', check: (p, c, lib) => solvedCount(p, lib) >= cap(lib, 50) },
    { id: 'feature-master', name: 'Feature Master', desc: 'Master every feature in the library: complete every one of its puzzles.', color: 'purple', icon: 'crown', check: (p, c, lib) => { const all = lib.features; return all.length > 0 && all.every((f) => layers(p, f).mastered); } },
    { id: 'prompt-pilot', name: 'Prompt Pilot', desc: 'Copy 25 example prompts to try in Copilot.', color: 'pink', icon: 'copy', check: (p) => (p.counters.promptCopies || 0) >= 25 },
    { id: 'doc-diver', name: 'Doc Diver', desc: 'Open 20 Microsoft Learn links to dig deeper.', color: 'blue', icon: 'external', check: (p) => (p.counters.docOpens || 0) >= 20 },
    { id: 'rounds-5', name: 'Lucky Seven', desc: 'Solve 7 puzzles in one game of Free Play or Feature Hunt.', color: 'pink', icon: 'target', check: (p) => (p.counters.roundBestSolved || 0) >= 7 },
    { id: 'match-first', name: 'Scenario Regular', desc: 'Answer 50 Scenario Match questions.', color: 'purple', icon: 'puzzle', check: (p) => (p.match.questions || 0) >= 50 },
    { id: 'prompt-first', name: 'Prompt Practice', desc: 'Answer 25 Prompt Pick questions.', color: 'blue', icon: 'flask', check: (p) => (p.prompts.questions || 0) >= 25 },
    { id: 'check-in', name: 'Checked In', desc: 'Finish your first Knowledge Check-in.', color: 'green', icon: 'check', check: (p) => (p.counters.checkIns || 0) >= 1 || !!p.assessment },
    { id: 'check-in-up', name: 'Moving Up', desc: 'Reach a higher learning pathway in a Knowledge Check-in than the one before it.', color: 'purple', icon: 'up', check: (p) => (p.counters.checkInUps || 0) >= 1 },
    { id: 'pack-leader', name: 'Pack Leader', desc: 'Finish 3 whole packs made for you.', color: 'orange', icon: 'package', check: (p) => (p.counters.packsFinished || 0) - (p.counters.spotlightsFinished || 0) >= 3 },
    { id: 'second-look', name: 'Second Look', desc: 'Clear 10 puzzles from Brush Up.', color: 'orange', icon: 'refresh', check: (p) => (p.counters.reviewCleared || 0) >= 10 },
    { id: 'prompt-crafter', name: 'Prompt Crafter', desc: 'Put the four prompts in exactly the right order, 25 times in Prompt Pick.', color: 'blue', icon: 'pencil', check: (p) => (p.counters.promptFirstTry || 0) >= 25 },
    { id: 'prompt-pro', name: 'Prompt Pro', desc: `Put the prompts in exactly the right order in every round of a Prompt Pick game of ${cfg.promptPick.perfectBadgeRounds} or more rounds.`, color: 'purple', icon: 'flask', check: (p) => (p.counters.promptPerfectLong || 0) >= 1 },

    /* A badge's id is its original name, so the number in an id (collector-10, match-50...) is not always the number it asks for now: the numbers moved up when the badges were made harder, and anyone who had earned one keeps it. */
    /* ----- the harder ones, and the badges for the newer ways to play (rounds in Free Play and Feature Hunt, Packs, Brush Up, Scenario Match, Prompt Pick).
       There are exactly 50 badges (the game never has more than 50): 44 like these, and one Pathway Master for each of the 6 learning pathways. ----- */
    { id: 'daily-perfect-week', name: 'Perfect Week', desc: 'Solve all five Daily Challenges in one week, Monday to Friday.', color: 'green', icon: 'calendar', check: (p) => perfectWeek(p) },
    { id: 'perfect-score', name: 'Perfect Score', desc: `Solve a Daily Challenge Feature Hunt from the first hint in under ${cfg.perfectScoreMs / 1000} seconds, for the full Speed Bonus and the most points a feature can earn.`, color: 'yellow', icon: 'star', check: (p, c) => c.won && c.mode === 'daily' && c.hintsUsed === 1 && c.timeMs != null && c.timeMs < cfg.perfectScoreMs },
    { id: 'level-climber', name: 'Pathway Climber', desc: 'Collect at least 5 features in each of the first five learning pathways.', color: 'blue', icon: 'up', check: (p, c, lib) => lib.stages.every((pw) => solvedCount(p, lib, (f) => f.pathway === pw.id) >= capPathway(lib, pw.id)) },
    { id: 'collector-50', name: 'Bookworm', desc: 'Collect 80 features in your Feature Library.', color: 'green', icon: 'book', check: (p, c, lib) => solvedCount(p, lib) >= cap(lib, 80) },
    { id: 'expert-10', name: 'Maker Mode', desc: 'Collect 10 features from Copilot Studio & Extensibility.', color: 'navy', icon: 'medal', check: (p, c, lib) => solvedCount(p, lib, (f) => f.pathway === 'studio') >= 10 },
    { id: 'mode-explorer', name: 'Mode Explorer', desc: `Play ${EXPLORE_EACH} puzzles in each game mode (Feature Hunt, Scenario Match and Prompt Pick), and try Free Play and Packs too.`, color: 'orange', icon: 'shuffle', check: (p) => { const t = totals(p), m = modesTried(p); return t.hunt.played >= EXPLORE_EACH && t.match.played >= EXPLORE_EACH && t.prompt.played >= EXPLORE_EACH && m.free && m.pack; } },
    { id: 'rounds-games', name: 'Round Regular', desc: `Finish 20 games of ${cfg.roundGameMin} or more rounds in Free Play or Feature Hunt.`, color: 'pink', icon: 'shuffle', check: (p) => (p.counters.roundGames || 0) >= 20 },
    { id: 'rounds-10', name: 'Clean Sweep', desc: 'Solve all 10 puzzles in a 10-round game of Free Play or Feature Hunt.', color: 'red', icon: 'star', check: (p) => (p.counters.roundBestSolved || 0) >= 10 },
    { id: 'match-10', name: 'Good Instincts', desc: 'Match the right feature first time, 40 times in Scenario Match.', color: 'orange', icon: 'target', check: (p) => (p.counters.matchFirstTry || 0) >= 40 },
    { id: 'match-50', name: 'Scenario Sage', desc: 'Match the right feature first time, 150 times in Scenario Match.', color: 'green', icon: 'bulb', check: (p) => (p.counters.matchFirstTry || 0) >= 150 },
    { id: 'match-pro', name: 'Perfect Match', desc: `Get every pick right first time in a Scenario Match game of ${cfg.scenarioMatch.perfectBadgeRounds} or more rounds.`, color: 'pink', icon: 'puzzle', check: (p) => (p.counters.matchPerfectLong || 0) >= 1 },
    { id: 'spotlight', name: 'Spotlight Seeker', desc: 'Finish 3 monthly spotlights.', color: 'yellow', icon: 'sparkle', check: (p) => (p.counters.spotlightsFinished || 0) >= 3 },
    { id: 'review-10', name: 'Redemption Arc', desc: 'Clear 25 puzzles from Brush Up.', color: 'red', icon: 'shield', check: (p) => (p.counters.reviewCleared || 0) >= 25 },
    { id: 'prompt-50', name: 'Prompt Master', desc: 'Put the four prompts in exactly the right order, 100 times in Prompt Pick.', color: 'pink', icon: 'pencil', check: (p) => (p.counters.promptFirstTry || 0) >= 100 },
    { id: 'prompt-ten', name: 'Perfect Ten', desc: 'Put the prompts in exactly the right order in all 10 rounds of a 10-round Prompt Pick game.', color: 'purple', icon: 'crown', check: (p) => (p.counters.promptPerfectTen || 0) >= 1 },
    { id: 'triple-threat', name: 'Triple Threat', desc: 'Know it, Use it and Prompt it: for 8 features, solve the Feature Hunt, match one of its scenarios and solve one of its Prompt Pick puzzles (the strongest prompt first, no more than 2 out of place).', color: 'blue', icon: 'crown', check: (p, c, lib) => tripleCount(p, lib) >= cap(lib, 8) },
    { id: 'toolkit-10', name: 'Toolkit Builder', desc: 'Master 20 features: complete every puzzle they have, in every game mode.', color: 'red', icon: 'medal', check: (p, c, lib) => masteredCount(p, lib) >= cap(lib, 20) },
    { id: 'pip-friend', name: 'Pip\u2019s Friend', desc: 'Click Pip on the home page to say hello on 3 different days.', color: 'green', icon: 'sparkle', check: (p) => (p.counters.pipDays || 0) >= 3 },
    { id: 'check-in-3', name: 'Steady Progress', desc: 'Finish a Knowledge Check-in in 3 different months.', color: 'green', icon: 'target', check: (p) => checkInMonths(p) >= 3 },
    { id: 'weekend-play', name: 'Weekend Wanderer', desc: 'Solve a puzzle on 3 different weekend days (Saturdays or Sundays).', color: 'pink', icon: 'sun', check: (p) => (p.counters.weekendDays || 0) >= 3 },
    { id: 'fresh-face', name: 'Fresh Face', desc: 'Change your profile picture.', color: 'pink', icon: 'user', check: (p) => (p.counters.pictureChanges || 0) >= 1 },
    { id: 'champion', name: 'Copilot Champion', desc: 'Reach the Copilot Champion rank.', color: 'purple', icon: 'crown', check: (p) => rank(p.xp).index >= cfg.ranks.length - 1 }
  ];

  /* one "Pathway Master" per learning pathway (this is the Feature Master status): every feature in it mastered */
  function masterBadges(lib) {
    /* a pathway the player cannot use has no badge, unless they had already earned it (it stays) */
    const every = (lib.allPathways && lib.allPathways.length ? lib.allPathways : lib.pathways), allF = lib.allFeatures || lib.features;
    return every
      .filter((pw) => (lib.pathways.includes(pw) ? byPathway(lib, pw.id).length >= 2 : allF.filter((f) => f.pathway === pw.id).length >= 2 && earnedBadge('master-' + pw.id)))
      .map((pw) => ({
        id: 'master-' + pw.id, name: pw.name + ' Master', desc: `Master every ${pw.name} feature: complete all of its puzzles.`, color: pw.color, icon: pw.icon || 'crown', master: true, pathway: pw.id,
        check: (p, ctx, l) => { const fs = byPathway(l, pw.id); return fs.length >= 2 && fs.every((f) => layers(p, f).mastered); }
      }));
  }
  /* the order the badges are shown in: from the easiest to the hardest, with the badges that are steps of the same thing kept together (the Check-in ones, the Round ones, the Scenario Match ones, the Prompt Pick ones,
     the Feature Library ones, the Daily streak ones...). A group sits where its badges are about as hard as the ones around it, and the easiest step of it comes first. The Pathway Masters ('masters') come as one group, before
     Copilot Champion and Feature Master. */
  const ORDER = [
    'first-spark', 'fresh-face',
    'check-in', 'check-in-up', 'check-in-3',
    'pip-friend', 'one-hint', 'weekend-play', 'comeback', 'prompt-pilot', 'doc-diver', 'quick-draw', 'mode-explorer',
    'second-look', 'review-10',
    'rounds-5', 'rounds-games', 'rounds-10',
    'match-first', 'match-10', 'match-50', 'match-pro',
    'prompt-first', 'prompt-crafter', 'prompt-50', 'prompt-pro', 'prompt-ten',
    'collector-10', 'collector-25', 'collector-50',
    'daily-perfect-week',
    'spotlight', 'pack-leader',
    'daily-3', 'daily-7', 'daily-30', 'daily-10',
    'level-climber', 'expert-10', 'perfect-score', 'triple-threat', 'toolkit-10',
    'masters', 'champion', 'feature-master'
  ];
  const slotOf = (b) => { const i = ORDER.indexOf(b.master ? 'masters' : b.id); return i < 0 ? ORDER.length : i; };
  const all = (lib) => STATIC.filter((b) => { const pw = PATHWAY_BADGE[b.id]; return !pw || !lib.allPathways || !lib.allPathways.some((x) => x.id === pw) || lib.pathways.some((x) => x.id === pw) || earnedBadge(b.id); }).concat(masterBadges(lib)).sort((a, b) => slotOf(a) - slotOf(b));

  /* award anything newly earned; returns the badge definitions that were just unlocked */
  function evaluate(p, ctx, lib) {
    const earned = [];
    all(lib).forEach((b) => {
      if (p.badges[b.id]) return;
      let ok = false;
      try { ok = b.check(p, ctx || {}, lib); } catch (e) { ok = false; }
      if (ok) { p.badges[b.id] = Date.now(); earned.push(b); }
    });
    return earned;
  }

  /* Feature Master status = learning pathways with every feature mastered. Each row also says how many features are collected, and how many of the pathway's puzzles are done in each game mode. */
  function masterStatus(p, lib) {
    const rows = lib.pathways.filter((pw) => byPathway(lib, pw.id).length >= 2).map((pw) => {
      const fs = byPathway(lib, pw.id);
      const ls = fs.map((f) => layers(p, f));
      const have = ls.filter((L) => L.any).length, mastered = ls.filter((L) => L.mastered).length;
      const sum = (pick) => ls.reduce((a, L) => ({ done: a.done + pick(L).done, total: a.total + pick(L).total }), { done: 0, total: 0 });
      const puzzles = { know: sum((L) => ({ done: L.know ? 1 : 0, total: 1 })), use: sum((L) => L.use), prompt: sum((L) => L.prompt) };
      const done = puzzles.know.done + puzzles.use.done + puzzles.prompt.done, total = puzzles.know.total + puzzles.use.total + puzzles.prompt.total;
      return { pathway: pw, have, mastered, total: fs.length, master: mastered === fs.length, puzzles, done, puzzleTotal: total, features: fs, layers: ls };
    });
    return { rows, mastered: rows.filter((r) => r.master).length, total: rows.length };
  }

  /* how far along a badge is, for the ones that count something up: { now, goal } (now never goes past goal), or null for a badge that is earned in one go */
  const PROGRESS = {
    'daily-3': (p) => [p.daily.max, 7], 'daily-7': (p) => [p.daily.max, 14], 'daily-30': (p) => [p.daily.max, 30], 'daily-10': (p) => [dailyWins(p).length, 40],
    'collector-10': (p, l) => [solvedCount(p, l), cap(l, 25)], 'collector-25': (p, l) => [solvedCount(p, l), cap(l, 50)], 'collector-50': (p, l) => [solvedCount(p, l), cap(l, 80)],
    'level-climber': (p, l) => [l.stages.reduce((a, pw) => a + Math.min(capPathway(l, pw.id), solvedCount(p, l, (f) => f.pathway === pw.id)), 0), l.stages.reduce((a, pw) => a + capPathway(l, pw.id), 0)],
    'expert-10': (p, l) => [solvedCount(p, l, (f) => f.pathway === 'studio'), 10],
    'feature-master': (p, l) => [masteredCount(p, l), l.features.length], 'toolkit-10': (p, l) => [masteredCount(p, l), cap(l, 20)], 'triple-threat': (p, l) => [tripleCount(p, l), cap(l, 8)],
    'prompt-pilot': (p) => [p.counters.promptCopies, 25], 'doc-diver': (p) => [p.counters.docOpens, 20],
    'rounds-5': (p) => [p.counters.roundBestSolved, 7], 'rounds-10': (p) => [p.counters.roundBestSolved, 10], 'rounds-games': (p) => [p.counters.roundGames, 20],
    'match-10': (p) => [p.counters.matchFirstTry, 40], 'match-50': (p) => [p.counters.matchFirstTry, 150],
    'one-hint': (p) => [p.stats.hist[0], 5], 'comeback': (p) => [p.stats.hist[p.stats.hist.length - 1], 3],
    'match-first': (p) => [p.match.questions, 50], 'prompt-first': (p) => [p.prompts.questions, 25],
    'prompt-crafter': (p) => [p.counters.promptFirstTry, 25], 'prompt-50': (p) => [p.counters.promptFirstTry, 100],
    'second-look': (p) => [p.counters.reviewCleared, 10], 'review-10': (p) => [p.counters.reviewCleared, 25],
    'pack-leader': (p) => [(p.counters.packsFinished || 0) - (p.counters.spotlightsFinished || 0), 3], 'spotlight': (p) => [p.counters.spotlightsFinished, 3],
    'check-in-3': (p) => [checkInMonths(p), 3], 'pip-friend': (p) => [p.counters.pipDays, 3], 'weekend-play': (p) => [p.counters.weekendDays, 3]
  };
  function progress(b, p, lib) {
    let f = PROGRESS[b.id];
    if (!f && b.master) f = (pp, l) => { const fs = byPathway(l, b.pathway); return [fs.filter((x) => layers(pp, x).mastered).length, fs.length]; };
    if (!f) return null;
    try { const [now, goal] = f(p, lib); return goal > 0 ? { now: Math.max(0, Math.min(goal, Math.floor(now || 0))), goal } : null; } catch (e) { return null; }
  }
  /* a player's total score: every point scored in Feature Hunt, Scenario Match and Prompt Pick. The Stats page, the leaderboard, a player's profile and the shared board all use this one sum. */
  const totalScore = (p) => (p.stats.totalScore || 0) + ((p.match && p.match.points) || 0) + ((p.prompts && p.prompts.points) || 0);

  /* a player's headline numbers, used by the leaderboard profile and the stats page */
  function summary(p, lib) {
    const badgeDefs = all(lib);
    const rk = rank(p.xp);
    return {
      played: totals(p).puzzles, maxStreak: p.daily.max, bestScore: p.stats.bestScore, xp: p.xp, rank: rk,
      collected: lib.features.filter((f) => collected(p, f)).length, collectedTotal: lib.features.length,
      achievements: badgeDefs.filter((b) => p.badges[b.id]).length, achievementsTotal: badgeDefs.length
    };
  }

  FD.scoring = { base, speed, speedWindowMs, speedApplies, compute, computeQuiz, streakXpPct, rank, known, collected, bookState, solvedIn, solvedCount, summary, needsLook, lookList, lookItems, modesTried, layers, masteredCount, tripleCount, totals, totalScore };
  FD.badges = { all, evaluate, masterStatus, progress, order: ORDER };
})();
