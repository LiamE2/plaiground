/* PLAIGROUND · quiz engine: the two question-and-answer game modes. No DOM in here.
   - Prompt Pick (FD.prompts, data/prompts.json): a workplace scenario and four prompts that the player puts in order, from strongest to weakest. It trains Prompt it: how to prompt a feature.
     Every prompt has a `rank` (1 = the strongest ... 4 = the weakest, each used once; rank 1 is also the prompt marked `best`). The order is checked once: FD.prompts.score() gives
     each prompt its points (20 for every place, FD.config.promptPick.rankPoints), in full when it is in exactly the right place and in half when it is one place out. A round is solved
     when the strongest prompt is first and no more than 2 prompts are out of place; any other round is a miss: it still earns points but is not collected and goes to Brush Up.
     Without ranks in the file the order is worked out from the ingredients (normPrompt).
     The four ingredients come from Microsoft's own guidance on writing Copilot prompts: a goal, context, a source and expectations.
   - Scenario Match (FD.scenarios, data/scenarios.json): a first-person need ("I want to ...") and four Copilot features, one of them the best fit.
     It trains Use it: when to use a feature. Each scenario also shows up as an "Example scenario" in the Feature Library.
     Picking a weaker feature explains why and lets you try again for fewer points, up to three picks: after that the answer is shown, no points are earned and the puzzle goes to Brush Up.
   Both are a handful of rounds (the player picks how many). */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { shuffle, seeded, uid, selList, selHas } = FD.u;

  const ING = ['goal', 'context', 'source', 'expectations'];
  const ING_DEFAULT = {
    goal: { name: 'Goal', color: 'blue', text: 'What you want Copilot to do.', example: 'Summarise the decisions from Tuesday\'s project review.' },
    context: { name: 'Context', color: 'purple', text: 'Why you need it, and who it is for.', example: 'It\'s for my manager who missed the meeting.' },
    source: { name: 'Source', color: 'green', text: 'The files, meetings, emails or sites to use.', example: 'Use the meeting transcript and my notes.' },
    expectations: { name: 'Expectations', color: 'orange', text: 'The format, length and tone you want back.', example: 'Give me five friendly bullets, under 100 words.' }
  };
  const OPTIONS = 4; /* four options, exactly one of them best (in Prompt Pick every one of them has its own rank, 1 to 4) */
  const MAX_AGE = 14 * 24 * 3600 * 1000; /* a game left alone for two weeks is let go */
  const str = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
  const safeLink = (v) => { const s = String(v || '').trim(); return /^https:\/\/[^\s"'<>\\]+$/i.test(s) ? s : ''; };
  const ALL = Array.from({ length: OPTIONS }, (_, i) => i); /* [0, 1, 2, 3] */
  const perm = (a) => Array.isArray(a) && a.length === OPTIONS && ALL.every((i) => a.includes(i));
  const sameOrder = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]);
  /* a file with no ranks (or bad ones): the strongest is the one marked best, then the more ingredients a prompt has the stronger it is, ties in the order of the file. Returns each option's rank (1 to 4). */
  function deriveRanks(options) {
    const bi = options.findIndex((o) => o.best), idx = ALL.slice().sort((a, b) => (b === bi) - (a === bi) || options[b].has.length - options[a].has.length || a - b);
    const ranks = [];
    idx.forEach((oi, k) => { ranks[oi] = k + 1; });
    return ranks;
  }

  /* what a wrong feature is for, in one sentence, taken from its own description. It never repeats the feature's name: the name is the answer it sits under. A sentence that starts with the name
     ("Copilot Pages is a shareable, editable canvas ...") says "It" instead ("It is a shareable, editable canvas ..."). */
  function whatItIs(f) {
    const m = /^(.+?[.!?])(?:\s+[A-Z]|$)/.exec(f.description || '');
    const s = m ? m[1] : (f.description || '');
    if (!s) return f.name;
    const named = new RegExp('^(?:(?:the|a|an)\\s+)?(?:microsoft\\s+)?' + f.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b\\s*', 'i');
    const hit = named.exec(s);
    if (hit && hit[0].length < s.length) return 'It ' + s.slice(hit[0].length);
    return s;
  }

  function makeQuiz(kind) {
    const prompt = kind === 'prompt';
    const RUN_V = prompt ? 2 : 1; /* the saved game's version: a Prompt Pick game saved before the ordering game (v 1) is let go */
    const cfg = () => FD.config[prompt ? 'promptPick' : 'scenarioMatch'];
    const q = { kind, key: prompt ? 'prompt' : 'match', ready: false, scenarios: [], byId: {}, problems: [] };
    if (prompt) { q.ingredients = []; q.learn = null; }
    const statsOf = (p) => (p && (prompt ? p.prompts : p.match)) || null;

    /* ---------- the data ---------- */
    function normPrompt(s, i, problems) {
      const at = `scenario ${i + 1}${s && s.id ? ' (' + s.id + ')' : ''}`;
      const id = str(s && s.id, 60);
      if (!/^[a-z0-9-]{3,60}$/.test(id)) { problems.push(`${at}: the id must be 3 to 60 lowercase letters, numbers or dashes`); return null; }
      const situation = str(s.situation, 400);
      if (!situation) { problems.push(`${at}: no situation`); return null; }
      const raw = Array.isArray(s.options) ? s.options : [];
      if (raw.length !== OPTIONS) { problems.push(`${at}: needs exactly ${OPTIONS} prompts`); return null; }
      const options = raw.map((o) => ({
        text: str(o && o.text, 600), why: str(o && o.why, 400), best: !!(o && o.best === true),
        has: Array.from(new Set((Array.isArray(o && o.has) ? o.has : []).map((h) => String(h)).filter((h) => ING.includes(h))))
      }));
      if (options.some((o) => !o.text || !o.why)) { problems.push(`${at}: every prompt needs text and a "why"`); return null; }
      /* the ranks in the file are the truth (1 = strongest ... 4 = weakest, each used once). If they are missing or not a permutation the order is worked out from the ingredients. */
      const given = raw.map((o) => (o && o.rank != null && Number.isInteger(+o.rank) ? +o.rank : 0));
      const ranked = given.every((r) => r >= 1 && r <= OPTIONS) && new Set(given).size === OPTIONS;
      if (!ranked && raw.some((o) => o && o.rank != null)) problems.push(`${at}: the ranks must be 1 to ${OPTIONS}, each used once (the order is worked out from the ingredients instead)`);
      const flagged = options.filter((o) => o.best).length;
      if (!ranked && flagged !== 1) { problems.push(`${at}: exactly one prompt must be best`); return null; }
      if (ranked && flagged && !options[given.indexOf(1)].best) problems.push(`${at}: the prompt marked best is not rank 1 (the ranks are used)`);
      const ranks = ranked ? given : deriveRanks(options);
      options.forEach((o, i) => { o.rank = ranks[i]; o.best = ranks[i] === 1; });
      const order = ALL.slice().sort((a, b) => options[a].rank - options[b].rank);
      const f = s.feature && FD.lib && FD.lib.byId ? FD.lib.byId[String(s.feature)] : null;
      return { id, app: str(s.app, 24), feature: f ? f.id : '', situation, options, tip: str(s.tip, 240), bestIndex: order[0], order, ranked };
    }
    /* a Scenario Match scenario: the right feature is option 0 and the three wrong ones follow (the order shown to the player is shuffled) */
    function normMatch(s, i, problems) {
      const at = `scenario ${i + 1}${s && s.id ? ' (' + s.id + ')' : ''}`;
      const id = str(s && s.id, 60);
      if (!/^[a-z0-9-]{3,60}$/.test(id)) { problems.push(`${at}: the id must be 3 to 60 lowercase letters, numbers or dashes`); return null; }
      const f = FD.lib && FD.lib.byId ? FD.lib.byId[String(s.feature)] : null;
      if (!f) { problems.push(`${at}: the feature "${s && s.feature}" is not in features.json`); return null; }
      const need = str(s.need, 300);
      if (!need) { problems.push(`${at}: no need (the "I want to ..." line)`); return null; }
      const wrong = [];
      (Array.isArray(s.options) ? s.options : []).forEach((o) => {
        const fid = typeof o === 'string' ? o : o && o.feature, wf = FD.lib.byId[String(fid)];
        if (wf && wf.id !== f.id && !wrong.some((w) => w.f.id === wf.id)) wrong.push({ f: wf, why: typeof o === 'string' ? '' : str(o && o.why, 300) });
      });
      if (wrong.length < OPTIONS - 1) { problems.push(`${at}: needs ${OPTIONS - 1} different wrong features in "options"`); return null; }
      const text = str(s.text, 400);
      const mk = (w) => ({ feature: w.f.id, best: false, why: w.why || whatItIs(w.f) });
      const options = [{ feature: f.id, best: true, why: text }].concat(wrong.slice(0, OPTIONS - 1).map(mk));
      /* every wrong feature the file gives (not just the first three) is kept: fitOptions() picks the three a player can use */
      return { id, app: '', feature: f.id, title: str(s.title, 60) || 'Example scenario', need, situation: need, text, options, wrongAll: wrong.map(mk), tip: '', bestIndex: 0 };
    }
    /* A wrong option must never name a feature the player cannot use (FD.access). The options of a Scenario Match scenario are worked out here from the scenario's own id and
       the access the player has, so they are the same every time and the saved orders (a shuffle of 0 to 3) always fit. Everything available stays as the file wrote it; a hidden
       one is replaced by the next wrong feature in the file, then by a feature of the same learning pathway, then by any other available feature (never the right answer). */
    function fitOptions(s) {
      const A = FD.access, ok = (fid) => !A || !A.featureOk || A.featureOk(fid);
      const all = s.wrongAll || [], keep = all.filter((w) => ok(w.feature)).slice(0, OPTIONS - 1);
      if (keep.length < OPTIONS - 1) {
        const have = new Set(keep.map((w) => w.feature).concat(s.feature)), home = FD.lib.byId[s.feature] ? FD.lib.byId[s.feature].pathway : '';
        const spare = (FD.lib.features || []).filter((ft) => !have.has(ft.id));
        const near = shuffle(spare.filter((ft) => ft.pathway === home), seeded(s.id + ':d1')), far = shuffle(spare.filter((ft) => ft.pathway !== home), seeded(s.id + ':d2'));
        near.concat(far).slice(0, OPTIONS - 1 - keep.length).forEach((ft) => keep.push({ feature: ft.id, best: false, why: whatItIs(ft) }));
      }
      s.options = [s.options[0]].concat(keep.map((w) => ({ feature: w.feature, best: false, why: w.why })));
    }
    q.fit = () => { if (!prompt) (q.scenarios.__access ? q.allScenarios : q.scenarios).forEach((s) => { if (s.wrongAll) fitOptions(s); }); };
    /* takes the parsed file; whatever can't be used is left out and listed in q.problems, so a slip in the file never breaks the game */
    q.setData = function (raw) {
      const problems = [], seen = new Set();
      if (prompt) {
        const given = raw && Array.isArray(raw.ingredients) ? raw.ingredients : [];
        q.ingredients = ING.map((id) => {
          const g = given.find((x) => x && x.id === id) || {}, d = ING_DEFAULT[id];
          return { id, name: str(g.name, 24) || d.name, color: FD.data.BRAND_KEYS.includes(g.color) ? g.color : d.color, text: str(g.text, 120) || d.text, example: str(g.example, 140) || d.example };
        });
        const lm = raw && raw.learnMore;
        q.learn = lm && safeLink(lm.url) ? { url: safeLink(lm.url), label: str(lm.label, 80) || 'How to write Copilot prompts' } : null;
      }
      const norm = prompt ? normPrompt : normMatch;
      q.scenarios = (raw && Array.isArray(raw.scenarios) ? raw.scenarios : []).map((s, i) => norm(s || {}, i, problems)).filter((s) => {
        if (!s) return false;
        if (seen.has(s.id)) { problems.push(`the id "${s.id}" is used twice`); return false; }
        seen.add(s.id); return true;
      });
      q.byId = Object.fromEntries(q.scenarios.map((s) => [s.id, s]));
      q.problems = problems; q.ready = true;
      q.fit();
      if (!prompt) attachExamples();
      if (problems.length && typeof console !== 'undefined') console.warn(`${prompt ? 'Prompt Pick (data/prompts.json)' : 'Scenario Match (data/scenarios.json)'}: ${problems.join(' | ')}`);
      return q;
    };
    /* the Feature Library and the answer screen show a feature's scenarios as its "Example scenarios"
       (a feature from a community pack that has no scenarios of its own keeps the example scenarios written in its pack) */
    function attachExamples() {
      if (!FD.lib || !FD.lib.features || !q.scenarios.length) return;
      FD.lib.features.forEach((f) => {
        const mine = q.scenarios.filter((s) => s.feature === f.id);
        if (mine.length) f.useCases = mine.map((s) => ({ id: s.id, title: s.title, text: s.text, need: s.need }));
      });
    }
    const inject = (src) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); });
    /* embedded data (the single-file edition) -> data/<file>.json -> its script mirror data/<file>.js (for a folder opened from disk) */
    q.load = async function (o = {}) {
      const g = prompt ? 'FD_PROMPTS' : 'FD_SCENARIOS', base = prompt ? 'data/prompts' : 'data/scenarios';
      let raw = window[g] || null;
      if (!raw) { try { if (o.json) { const r = await fetch(o.json); if (r.ok) raw = await r.json(); } else raw = await FD.data.take(prompt ? 'prompts' : 'scenarios'); } catch (e) { /* try the script mirror */ } }
      if (!raw) { try { await inject(o.js || base + '.js'); raw = window[g] || null; } catch (e) { /* no scenarios */ } }
      return q.setData(raw);
    };

    /* ---------- scoring ---------- */
    /* Prompt Pick: what each prompt is worth by its true rank (strongest first), and the most a round can earn */
    q.rankPoints = () => { const w = prompt && cfg().rankPoints; return Array.isArray(w) && w.length === OPTIONS && w.every((n) => Number.isFinite(+n) && +n >= 0) ? w.map(Number) : [20, 20, 20, 20]; };
    q.maxRoundPoints = () => (prompt ? q.rankPoints().reduce((a, n) => a + n, 0) : cfg().points[0]);
    /* Scenario Match: the points for the pick it was found on. Prompt Pick has one check and no picks: this is the most a round can earn, for a check that is exactly right (and 0 for any other). */
    q.pointsFor = (tries) => (prompt ? (tries === 1 ? q.maxRoundPoints() : 0) : cfg().points[Math.min(cfg().points.length, Math.max(1, tries)) - 1] || 0);
    /* how many picks a question allows before the answer is shown (a miss). Prompt Pick checks an order once. */
    q.maxTries = () => (prompt ? 1 : Math.min(OPTIONS - 1, Math.max(1, cfg().maxTries || OPTIONS - 1)));
    /* Prompt Pick: score the player's order of a scenario's prompts. playerOrder: the option indexes, strongest first (the player's own order). Each prompt is worth rankPoints[its true rank - 1]
       (20 for every place): all of it when it sits in its true place, `halfCredit` of it (half) one place away, nothing further off. points = Math.round of the sum.
       THE solved RULE (the only place it is written): the strongest prompt is first AND no more than `maxWrong` (2) prompts are out of their exact place. Solved counts as found for the Feature
       Library, mastery and the stats; anything else is a miss (it still earns its points, goes to Brush Up and, in a Daily Challenge, is a revealed day with no Speed Bonus).
       wrong: how many prompts are out of their exact place (0, 2, 3 or 4 with four prompts). missReason: '' when solved, 'strongest' (the strongest prompt was not first, whatever else) or
       'many' (the strongest was first but more than maxWrong were out of place). exact: the whole order is right.
       positions[k] is the prompt the player put in position k + 1: { index, rank (true), at (the player's, 1 to 4), credit (1, the half credit or 0), points (as a number, before rounding) } */
    q.maxWrong = () => { const n = prompt ? Math.round(+cfg().maxWrong) : NaN; return Number.isFinite(n) && n >= 0 ? Math.min(OPTIONS, n) : 2; };
    q.score = function (scn, playerOrder) {
      const none = { points: 0, exact: false, solved: false, wrong: OPTIONS, missReason: 'strongest', positions: [] };
      if (!prompt || !scn || !perm(playerOrder)) return none;
      const w = q.rankPoints(), half = Math.min(1, Math.max(0, Number.isFinite(+cfg().halfCredit) ? +cfg().halfCredit : 0.5));
      const positions = playerOrder.map((oi, k) => {
        const rank = scn.options[oi].rank, at = k + 1, off = Math.abs(rank - at), credit = off === 0 ? 1 : off === 1 ? half : 0;
        return { index: oi, rank, at, credit, points: w[rank - 1] * credit };
      });
      const wrong = positions.filter((p) => p.credit !== 1).length, missReason = playerOrder[0] !== scn.bestIndex ? 'strongest' : wrong > q.maxWrong() ? 'many' : '';
      return { points: Math.round(positions.reduce((a, p) => a + p.points, 0)), exact: wrong === 0, solved: !missReason, wrong, missReason, positions };
    };
    /* the picks a round was answered with, in the order made, checked against a scenario and how the round ended (solved: true, false, or undefined when that is not known; tries: how many picks it took, or null).
       A round that was found ends on the best option and every pick before it was a weaker one, none repeated; a round that was missed used every try on weaker ones. Anything else is not trusted. */
    q.picksFit = function (scn, picks, solved, tries) {
      /* Prompt Pick: the "picks" are the one order the round was checked with (the four option indexes, strongest first) */
      /* a round saved as solved must have had the strongest prompt first (a round saved as a miss can be any order: the strongest first but three out of place is a miss too) */
      if (prompt) return !!scn && perm(picks) && (tries == null || tries === 1) && (solved !== true || picks[0] === scn.bestIndex);
      if (!scn || !Array.isArray(picks) || !picks.length || picks.length > q.maxTries()) return false;
      if (!picks.every((oi, k) => ALL.includes(oi) && picks.indexOf(oi) === k)) return false;
      const last = picks.length - 1, endsBest = picks[last] === scn.bestIndex;
      if (!picks.slice(0, endsBest ? last : picks.length).every((oi) => oi !== scn.bestIndex)) return false;
      if (endsBest) return solved !== false && (tries == null || picks.length === tries);
      return solved !== true && picks.length === q.maxTries();
    };
    /* a game plays between 1 and 10 rounds. With a filter (see q.pool) it can never be longer than the number of scenarios that match it, and with `prioritise` on (the default) only the ones not completed yet count (see q.openPool). */
    q.maxRounds = (filter) => (filter ? Math.max(cfg().rounds.min, Math.min(cfg().rounds.max, q.openPool(filter).length)) : cfg().rounds.max);
    q.clampRounds = (n, filter) => { const r = cfg().rounds; return Math.min(q.maxRounds(filter), Math.max(r.min, Math.round(+n || r.defaultRounds))); };
    q.maxPoints = (rounds = cfg().rounds.defaultRounds) => q.maxRoundPoints() * q.clampRounds(rounds);
    /* Scenario Match: 1st pick right = 50, 2nd = 30, 3rd = 10; three weaker picks and the answer is shown for no points. Prompt Pick: up to 80 a round, by where each prompt is put (see FD.config) */

    /* ---------- what a game can draw from ----------
       A filter is { pathway, feature } for Prompt Pick and { pathway } for Scenario Match. A pathway (or a feature) is a list of the ones allowed;
       an empty list, 'all' or nothing means no limit. A scenario belongs to the learning pathway of the Copilot feature it is about. */
    q.pool = function (filter) {
      const f = filter || {}, paths = selList(f.pathway), feats = selList(f.feature);
      return q.scenarios.filter((s) => {
        const ft = FD.lib.byId[s.feature];
        if (!ft) return !feats.length && !paths.length;
        if (feats.length && !feats.includes(s.feature)) return false;
        if (paths.length && !paths.includes(ft.pathway)) return false;
        return true;
      });
    };
    /* what a game can draw from when it should only offer what is not completed yet (the `prioritise` setting, on unless the filter says false): the scenarios never met and the ones in Brush Up (met, not solved).
       When every one that matches has been solved, all of them are on offer. */
    q.openPool = function (filter, p) {
      const pool = q.pool(filter);
      if (filter && filter.prioritise === false) return pool;
      let prof = p; try { prof = prof || FD.store.profile(); } catch (e) { prof = null; }
      const seen = (statsOf(prof) || {}).seen || {};
      const open = pool.filter((s) => !(seen[s.id] && seen[s.id].won > 0));
      return open.length ? open : pool;
    };
    /* whether any scenario the filter allows is not completed yet (when none is, the "only" tick box has nothing to hold back and is greyed out) */
    q.hasOpen = function (filter) {
      let prof = null; try { prof = FD.store.profile(); } catch (e) { prof = null; }
      const seen = (statsOf(prof) || {}).seen || {};
      return q.pool(filter).some((s) => !(seen[s.id] && seen[s.id].won > 0));
    };
    /* what the setup dropdowns offer: only pathways and features that have at least one scenario, in the library's own order */
    q.pathways = () => FD.lib.pathways.map((p) => p.id).filter((id) => q.pool({ pathway: [id] }).length);
    /* the features inside the given pathways (one or several) that have scenarios */
    q.features = (pathway) => { const ps = selList(pathway); return FD.lib.features.filter((ft) => ps.includes(ft.pathway) && q.scenarios.some((s) => s.feature === ft.id)); };
    /* a filter that can be trusted (it may come from a saved game or from this device's saved choices, or from an earlier version that saved categories):
       anything unknown is let go, every pathway ticked is the same as none, and a feature only counts inside a pathway that is chosen */
    q.cleanFilter = function (v) {
      const o = v && typeof v === 'object' ? v : {};
      const have = q.pathways(), picked = selList(o.pathway).filter((c) => have.includes(c)).sort((a, b) => have.indexOf(a) - have.indexOf(b));
      const pathway = picked.length >= have.length ? [] : picked;
      if (!prompt) return { pathway };
      const allowed = pathway.length ? q.features(pathway).map((ft) => ft.id) : [];
      return { pathway, feature: selList(o.feature).filter((id) => allowed.includes(id)) };
    };
    q.isFiltered = (filter) => { const f = q.cleanFilter(filter); return f.pathway.length > 0 || (prompt ? f.feature.length > 0 : false); };
    /* what to call a filter on screen: Prompt Pick names the feature(s) (or the pathways), Scenario Match the pathways. One or two are named; more are counted ("3 pathways"). */
    q.focusName = function (filter) {
      const f = q.cleanFilter(filter);
      const some = (list, noun, name) => (list.length <= 2 ? list.map(name).join(', ') : `${list.length} ${noun}`);
      const pname = (id) => FD.data.pathMeta(id).name;
      if (prompt) return f.feature.length ? some(f.feature, 'features', (id) => FD.lib.byId[id].name) : f.pathway.length ? some(f.pathway, 'pathways', pname) : '';
      return f.pathway.length ? some(f.pathway, 'pathways', pname) : '';
    };
    /* ---------- choosing a round: what you haven't met first, then what you met least and longest ago, a mix of apps (or of features) ---------- */
    q.pickIds = function (p, n = cfg().rounds.defaultRounds, rng = Math.random, filter) {
      let pool = q.openPool(filter, p);
      if (!pool.length) pool = q.scenarios.slice(); /* a filter that matches nothing falls back to everything */
      n = Math.min(q.clampRounds(n), pool.length);
      const st = statsOf(p), seen = (st && st.seen) || {};
      const unseenFirst = !filter || filter.prioritise !== false;
      const ranked = shuffle(pool, rng);
      if (unseenFirst) ranked.sort((a, b) => {
        const x = seen[a.id] || { n: 0, last: 0 }, y = seen[b.id] || { n: 0, last: 0 };
        return x.n - y.n || x.last - y.last;
      });
      const spread = prompt ? (s) => s.app : (s) => s.feature, cap = prompt ? 2 : 1;
      const picked = [], per = {};
      ranked.forEach((s) => { const k = spread(s); if (picked.length < n && (per[k] || 0) < cap) { picked.push(s); per[k] = (per[k] || 0) + 1; } });
      ranked.forEach((s) => { if (picked.length < n && !picked.includes(s)) picked.push(s); });
      return shuffle(picked, rng).map((s) => s.id);
    };

    /* ---------- a game in progress (kept in the player's saved game, so it can be picked up again) ---------- */
    /* a game remembers the learning pathway or feature it was set to ("focus"), so Resume and the results can say what it was about */
    q.newRun = function (p, rounds, filter) {
      const focus = q.cleanFilter(filter);
      const ids = q.pickIds(p, rounds, undefined, Object.assign({}, focus, filter && filter.prioritise === false ? { prioritise: false } : {})), id = uid('r_');
      /* a Prompt Pick game is v 2 (the order of the prompts is checked once, so there are no weaker picks): `picks` holds the order each answered round was checked with, `live` the order on screen for the current round */
      const run = { v: RUN_V, id, startedAt: Date.now(), savedAt: Date.now(), ids, orders: ids.map((sid) => shuffle(ALL, seeded(id + ':' + sid))), i: 0, wrong: [], done: false, items: [], points: 0, picks: [] };
      if (prompt) run.live = null;
      if (q.isFiltered(focus)) run.focus = focus;
      return run;
    };
    /* read the saved game, check it, and drop it if it isn't usable (a backup file could hold anything) */
    q.readRun = function (p) {
      const d = p && p.active && p.active[q.key];
      if (!d) return null;
      const drop = () => { delete p.active[q.key]; FD.store.save(); return null; };
      if (typeof d !== 'object' || d.v !== RUN_V || !Array.isArray(d.ids) || !d.ids.length || d.ids.length > Math.max(20, cfg().rounds.max) || Date.now() - (+d.savedAt || 0) > MAX_AGE) return drop();
      /* a game that holds a question about a feature the player can no longer use is let go (the options of a question follow the access too) */
      if (!d.ids.every((id) => q.byId[id] && (!q.byId[id].feature || !FD.access || FD.access.featureOk(q.byId[id].feature))) || !Array.isArray(d.orders) || d.orders.length !== d.ids.length || !d.orders.every(perm)) return drop();
      const i = Math.round(+d.i);
      if (!Number.isFinite(i) || i < 0 || i >= d.ids.length) return drop();
      const items = (Array.isArray(d.items) ? d.items : []).slice(0, d.ids.length).map((it) => ({ id: String(it && it.id), tries: Math.min(q.maxTries(), Math.max(1, Math.round(+(it && it.tries)) || 1)), points: Math.min(q.maxRoundPoints(), Math.max(0, Math.round(+(it && it.points)) || 0)), solved: !!(it && it.solved), exact: prompt && !!(it && it.exact),
        /* the XP a round gave when it was answered. A game saved by an older version has none (null), and its rounds are counted when the game ends. */
        xp: it && it.xp != null && Number.isFinite(+it.xp) ? Math.max(0, Math.round(+it.xp)) : null }));
      const done = d.done === true;
      if (items.length !== i + (done ? 1 : 0)) return drop(); /* a round that has been answered counts once it is done, and Next moves on */
      const wrong = prompt ? [] : (Array.isArray(d.wrong) ? d.wrong : []).filter((x, k, a) => ALL.includes(x) && a.indexOf(x) === k && x !== q.byId[d.ids[i]].bestIndex).slice(0, q.maxTries());
      const focus = q.cleanFilter(d.focus);
      /* what each answered round was picked with, kept for the answer review at the end of the game (a game saved without it, or with picks that don't fit the round, just has none for that round) */
      const picks = items.map((it, k) => { const a = Array.isArray(d.picks) ? d.picks[k] : null; return q.picksFit(q.byId[d.ids[k]], a, it.solved, it.tries) ? a.slice() : null; });
      if (prompt) items.forEach((it, k) => { if (picks[k]) it.exact = sameOrder(picks[k], q.byId[d.ids[k]].order); }); /* the order a round was checked with is the truth about it */
      const run = { v: RUN_V, id: String(d.id || 'r_x').slice(0, 20), startedAt: +d.startedAt || Date.now(), savedAt: +d.savedAt || Date.now(), ids: d.ids.slice(), orders: d.orders.map((o) => o.slice()), i, wrong: prompt ? [] : wrong, done, items, points: items.reduce((a, it) => a + it.points, 0), picks };
      if (prompt) run.live = !done && perm(d.live) ? d.live.slice() : null; /* the order on screen when the player left, until it is checked */
      if (q.isFiltered(focus)) run.focus = focus;
      return run;
    };
    return q;
  }

  FD.prompts = makeQuiz('prompt');
  FD.scenarios = makeQuiz('match');
  /* the one answer to "which engine?" for a question game mode: 'prompt' -> Prompt Pick, 'match' -> Scenario Match */
  FD.quiz = (kind) => (kind === 'match' ? FD.scenarios : FD.prompts);
  /* what a feature is for, in one sentence (used to explain a weaker pick in Scenario Match) */
  FD.whatItIs = whatItIs;
})();
