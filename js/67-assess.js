/* PLAIGROUND Â· Knowledge Check-in: the engine (the screens are in js/98-view-assess.js, the questions in js/67-assess-bank.js, the setup in `assessment` in js/05-config.js).
   The check-in places the player on the Learning Pathway: a stage from 0 to 4, which are the five learning pathways in order (FD.lib.stages). Nothing is typed, and nothing says whether an answer is right
   while it is being answered (the result screen has a review, FD.assess.review, for looking back).
   The questions, in order (the kind of work the player does is not asked at all). Only the questions that tell something NEW are asked, so which ones come first depends
   on the player (see `flow`):
     exp    the Copilot experiences they have used, as seven GROUPS that between them cover the five learning pathways (the first check-in), what is new since the last (a later check-in: nothing has to be ticked,
            what was ticked before stays ticked and greyed, and a group ticked before can be picked for another look, which is `again`: it stays in their experiences and counts as a topic to revisit), the same
            question worded "Do you want to relook at any specific Copilot experiences again?" when every group was ticked before, or, for a player who has finished every learning pathway, "Do you want to look back
            at any Copilot learning pathways?" (each pathway is a choice, and it asks more of its questions).
     self   how they use Copilot at the moment: ONLY in a FIRST check-in whose player ticks "I haven't used Copilot yet" (the experiences already say it for everyone else). Two answers, "I haven't really used
          Copilot yet" and "I've tried Copilot a few times", each with a `cap` (ceiling) and a `start` (the stage the questions begin at). The answers of earlier versions (s3 to s5, a to e) read as the
          one that replaced them (`into`). A LATER check-in never asks it: it is a test of the pathway the player is on and of whether they are ready for the next.
   access what they can use at work (FD.access, js/21-access.js): ONLY in a FIRST check-in, after the experiences (and `self`), before the goals. One short screen of the access options, none ticked to start with (or exactly what the player already set): the player turns on what they can use, and may turn on nothing. The answer is applied (FD.access.set) the moment it is given, and everything after it (the ladder, the look back, the packs) leaves out
          what the player cannot use: a pathway that is closed is never asked about, never needed to finish, and never where they are placed, and a question about a feature they cannot use is never asked.
   goals  what they want most from it: ONLY in the player's first check-in (never more than `maxOffered` are shown, see goalsFor). Later check-ins keep the goals chosen then.
     then scenarios from the bank, as many as it takes, and none about the stages for someone who is just getting started. Whoever says they can use the Admin Centres (which switches on the IT pathway) is also asked a few about
     Governance & Security, whatever the cap: how they did is its own result, and it never moves the stage. A player who has finished every learning pathway ("done": see isDone) is asked the HARDER questions of
     the bank (the ones marked `hard`), and a few more about every pathway they chose to look back at.
   The experiences (or how they use Copilot) set a ceiling, the "cap": a group has a gate (the stage it is evidence of having done), a player can be placed one stage past the highest gate they
   have shown, and each way of using Copilot has a cap of its own (when it is the one asked, it is the cap). Correct answers can never lift a player above it. Whoever cannot move (the cap is where they already are)
   is asked no scenario about the stages. Everyone else is on a ladder: a stage is tested with three questions about that stage (`ladder.ask`) and passed or failed (a pass with a wrong answer in it is a narrow pass that keeps the player on that stage), and the player is placed one stage past the highest stage
   they pass cleanly, never past the cap. The first check-in starts a stage under the cap and moves up or down. A later one starts a stage under the player's own (the test of their own stage and the one below it) and moves up;
   its cap is never under the stage after the player's own (so passing the questions of their own pathway places them on the next: they are ready to move on), and goes higher when they tick new experiences.
   THE STAGE NEVER GOES DOWN: the stage that is saved is the better of the earlier one and the result, and so is the Governance & Security level. What a question that was missed shows on a pathway that is below the
   stage (or the level that is kept) becomes a "Touch up" pack instead of a lower stage. Everything is worked out again from the list of answers, so a half-finished check-in can go Back and carry on, and the same
   answers always give the same next question.
   What comes out is the stage, the "why" (only from what was asked) and, from it, the packs under "Made for you": one to four, from the gaps the answers showed. Nothing is recorded in the stats. */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { seeded, shuffle, clamp, uid, plural } = FD.u;

  const cfg = () => FD.config.assessment;
  const bank = () => (Array.isArray(FD.assessBank) ? FD.assessBank : []);
  const byId = (list, id) => list.find((x) => x.id === id) || null;
  const MAX_AGE = 14 * 24 * 3600 * 1000;     /* a check-in left alone for two weeks is let go */
  const LETTERS = 'abcdefghijkl';            /* a scenario's options are a, b, c... in the order they are written in the bank */
  const NONE = 'none';                       /* the choice that stands for no experience */
  const ALL = 'notsure';                     /* the old choice of the access question that ticked everything (still read from a check-in saved before it was removed) */
  const r2 = (n) => Math.round(n * 100) / 100;
  const uniq = (list) => Array.from(new Set(list));
  const idList = (v, n) => (Array.isArray(v) ? uniq(v.filter((x) => typeof x === 'string' && /^[a-z0-9-]{1,40}$/.test(x))).slice(0, n || 80) : []);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  /* "a, b and c", with a comma before the last "and" when a name has an "and" in it, and semicolons between three or more when a name has a comma in it, so the list can still be read */
  const names = (list) => {
    const l = list.filter(Boolean), head = l.slice(0, -1), last = l[l.length - 1];
    if (l.length <= 1) return l.join('');
    if (l.length > 2 && l.some((x) => x.indexOf(',') >= 0)) return head.join('; ') + '; and ' + last;
    if (l.some((x) => / and /.test(x))) return head.join(', ') + ', and ' + last;
    return l.length === 2 ? l.join(' and ') : head.join(', ') + ' and ' + last;
  };
  const ready = () => !!(FD.lib && FD.lib.ready && FD.scenarios && FD.scenarios.ready && FD.prompts && FD.prompts.ready);
  const bankMap = () => { const b = bank(); if (!bankMap.m || bankMap.n !== b.length) { bankMap.m = {}; b.forEach((q) => { bankMap.m[q.id] = q; }); bankMap.n = b.length; } return bankMap.m; };
  /* the name a "which feature" option shows: the library's own, so it can never drift from the Feature Library */
  const optName = (o) => (o.f && FD.lib && FD.lib.byId && FD.lib.byId[o.f] ? FD.lib.byId[o.f].name : o.t || o.f || '');

  /* ---------- the stages and the experiences ---------- */
  /* the full list of stages, whatever the player can use (FD.lib.stages holds only the open ones, once FD.access has applied): the numbers in the bank and in a saved check-in count from the full list */
  const stageList = () => (FD.lib && (FD.lib.allStages || FD.lib.stages)) || [];
  const lastStage = () => Math.max(0, stageList().length - 1);
  const stageName = (i) => (stageList()[i] ? stageList()[i].name : 'Copilot');
  const stageId = (i) => (stageList()[i] ? stageList()[i].id : '');
  const pathOf = (id) => (FD.lib && FD.lib.pathById && FD.lib.pathById[id]) || { id, name: 'Copilot', color: 'blue', icon: 'sparkle', blurb: '' };
  /* what the player can use (FD.access, js/21-access.js): with no FD.access nothing is hidden. Re-read every time (a player can change it in the Feature Library), and the check-in's own
     answer to `access` is applied (FD.access.set) the moment it is given, so the rest of that check-in already leaves out what the player said they cannot use. */
  const acc = () => (FD.access && typeof FD.access.featureOk === 'function' && typeof FD.access.pathwayOk === 'function' ? FD.access : null);
  const featOk = (id) => { const a = acc(); return !a || a.featureOk(id) !== false; };
  const pathOk = (p) => { const a = acc(); return !a || a.pathwayOk(p) !== false; };
  const accessKey = () => { const a = acc(); try { return a ? String(typeof a.get === 'function' ? a.get() : '') : ''; } catch (e) { return ''; } };
  /* the options of a question that can be shown: a "which feature" option for a feature the player cannot use is left out (the others keep their letters, so the marking is the same) */
  const shown = (q) => q.o.map((o, i) => (!o.f || featOk(o.f) ? i : -1)).filter((i) => i >= 0);
  /* whether a question can be asked: none of its features is hidden, and a "which feature" question still has the best answer and at least two others */
  const qOk = (q) => (q.f || []).every(featOk) && (!q.feat || shown(q).length >= 3);
  /* the stages (by number) the player can be tested on: the pathway is open to them and at least `ladder.min` of its questions can be asked. Worked out once for each state of the access. */
  const openStages = () => {
    const key = accessKey() + '|' + bank().length + '|' + stageList().length + '|' + ((FD.lib && (FD.lib.allFeatures || FD.lib.features)) || []).length;
    if (!openStages.m || openStages.k !== key) {
      const min = cfg().ladder.min;
      openStages.m = stageList().map((s, i) => pathOk(s.id) && bank().filter((q) => q.st === i && qOk(q)).length >= min);
      if (!openStages.m.some(Boolean)) openStages.m[0] = true;
      openStages.k = key;
    }
    return openStages.m;
  };
  const stOk = (i) => !!openStages()[i];
  /* the highest stage the player can be placed on (the last pathway when everything is open), and the next / one stage they can be tested on after or before a stage (-1 when there is none) */
  const lastOk = () => { const m = openStages(); for (let i = m.length - 1; i >= 0; i--) if (m[i]) return i; return 0; };
  const nextOk = (i) => { const m = openStages(); for (let k = i + 1; k < m.length; k++) if (m[k]) return k; return -1; };
  const prevOk = (i) => { const m = openStages(); for (let k = i - 1; k >= 0; k--) if (m[k]) return k; return -1; };
  const govOk = () => pathOk('it');
  /* how much each learning pathway matters to the packs made for the player. The pathway beside the stages (Governance & Security) counts fully once the player can use the Admin Centres, and not at all before. */
  const WEIGHTS = { foundations: 1, everyday: 0.8, power: 0.6, agents: 0.4, studio: 0.2 };
  const adminOn = () => !!(FD.pathway && FD.pathway.itOn && FD.pathway.itOn() && govOk());
  /* a list of experiences, moved over to the ones that replaced the ids an earlier version had (`moved` in the config), each once */
  const moveExp = (x) => (Object.prototype.hasOwnProperty.call(cfg().moved || {}, x) ? cfg().moved[x] : x);
  const expIds = (v) => uniq((Array.isArray(v) ? v : []).filter((x) => typeof x === 'string').map(moveExp).filter((x) => expOf(x)));
  const expOf = (id) => byId(cfg().exp, id);
  const selfOf = (id) => byId(cfg().self, id);
  /* an answer an earlier version offered (a to e) reads as the one that replaced it; anything else that is not an answer is nothing */
  const selfNorm = (id) => { const o = selfOf(id); return o ? (o.legacy ? o.into : o.id) : ''; };
  /* the highest gate among the experiences ticked (-1 when none has one) */
  const gateOf = (ids) => ids.reduce((g, id) => { const e = expOf(id); return e && e.gate != null && e.gate > g ? e.gate : g; }, -1);
  /* the stage the experiences allow: the first stage whose experiences have not all been used. A player is only placed past a stage when they have used everything that belongs to it (Everyday Copilot, say, covers both
     Outlook or Teams and Word, PowerPoint or Excel), so the early learning is never skipped just because later things were ticked. With none ticked they stay at the start. */
  const capOfExp = (ids) => {
    const open = groupsOpen(), cov = coveredOf(ids), end = lastOk();
    for (let k = 0; k < end; k++) if (open.some((e) => e.gate === k && !cov.includes(e.id))) return k;
    return end;
  };
  /* how much of a stage's experiences have been used (0 to 1): the groups of that stage (counting from the full list of stages) that are ticked, of the ones the player is offered */
  const coverage = (st, exp) => { const gs = groupsOpen().filter((e) => e.gate === st); if (!gs.length) return 0; const cov = coveredOf(Array.isArray(exp) ? exp : []); return gs.filter((e) => cov.includes(e.id)).length / gs.length; };
  const capOf = (exp, self) => Math.min(capOfExp(exp || []), (selfOf(self) || { cap: lastStage() }).cap);
  /* the groups offered as choices (not the legacy experiences of the earlier list, and not the "look back" entries) */
  const groupList = () => cfg().exp.filter((e) => !e.legacy && !e.look);
  /* a group is offered only while the player can use something in it: a group whose features all need what they cannot use (Copilot Cowork, Copilot Studio) is left out. The first check-in asks what the player can use
     BEFORE the experiences, so this holds for every check-in. */
  const groupHas = (e) => !(e.feats || []).length || e.feats.some(featOk);
  /* the groups a check-in offers: not the ones whose pathway the player cannot use, nor the ones with nothing in them they can use */
  const groupsOpen = () => groupList().filter((e) => (e.gate == null || stOk(Math.min(e.gate, lastStage()))) && groupHas(e));
  const groupsFor = () => groupsOpen();
  /* a group that has another face for a player who cannot use what it names: "Agent Builder or Copilot Studio" is just "Agent Builder" without Copilot Studio */
  const faceOf = (e) => { const a = e.alt, ac = acc(); return a && ac && typeof ac.isSet === 'function' && ac.isSet() && typeof ac.get === 'function' && !ac.get().includes(a.without) ? a : null; };
  /* the groups an earlier check-in already covered: a group is ticked when its own id was saved, or a legacy experience that goes into it was ("any", not "all": having met one thing of a group is enough
     to count the group as met, so a player is never asked again about what they said they have used) */
  const coveredOf = (exp) => groupList().filter((e) => exp.includes(e.id) || cfg().exp.some((l) => l.legacy && exp.includes(l.id) && (l.into || []).includes(e.id))).map((e) => e.id);
  /* the pathways a player who has finished them all can choose to look back at (the stages they can use, and Governance & Security when they can use the Admin Centres), as their `look` entries of the config */
  const lookList = (itOn) => stageList().map((s, i) => (stOk(i) ? s.id : '')).filter(Boolean).concat(itOn && govOk() ? ['it'] : []).map((p) => cfg().exp.find((e) => e.look === p)).filter(Boolean);
  const stOfPath = (p) => (p === 'it' ? 'it' : stageList().findIndex((s) => s.id === p));
  const itLv = (t) => (t && t.n > 0 && FD.pathway && FD.pathway.itLevel ? FD.pathway.itLevel(t) : 0);
  /* whether the player has finished every learning pathway they can use: they were placed on the last of them, they got the questions of that stage right (on average, at the pass mark, in the check-in that put them there or the
     last one), and, when they can use the Admin Centres (Governance & Security), they are Confident there. Such a player is asked the harder questions, and is offered a look back at the pathways. */
  function isDone(b, itOn) {
    const end = lastOk();
    if (!b || b.stage < end || !Array.isArray(b.res)) return false;
    const L = cfg().ladder, rows = b.res.filter((r) => { const q = bankMap()[r.id]; return q && q.st === end; });
    if (rows.length < L.min || rows.reduce((s, r) => s + r.s, 0) / rows.length < L.pass) return false;
    return !itOn || itLv(b.it) >= 3;
  }
  /* the highest stage worth testing: one under the cap, since passing it is what earns the cap, and one the player can use. A later check-in always tests the player's own stage (to confirm it), so it never has less than that.
     null: nothing to test (a first check-in capped at the start). */
  function topOf(cap, floor, first) {
    /* a first check-in tests the stages under the cap (passing the highest earns the cap); a later one also looks ahead: once the player's own stage is passed cleanly the stage they are heading for is asked about too, which never moves them past the cap but starts the next pathway's bar */
    let top = first ? Math.min(cap - 1, lastOk() - 1) : Math.min(cap, lastOk());
    while (top >= 0 && !stOk(top)) top--;
    return first ? (top >= 0 ? top : null) : Math.max(floor, top);
  }
  /* where a goal that an earlier version offered went (`movedGoals` in the config), so an old saved tick is kept on the goal that replaced it */
  const moveGoal = (x) => (Object.prototype.hasOwnProperty.call(cfg().movedGoals || {}, x) ? cfg().movedGoals[x] : x);
  /* The goals offered, never more than `maxOffered` (the question must fit a screen). A goal is offered when its access option, if it has one (`needs`), is one the player has said they can use, and their cap is inside its window (`min` to `max`),
     which cuts out agents for someone just starting out and so on. When that is still too many, the rest are ranked by how well they fit: the nearer the cap is to the middle of the goal's own window, and the more its pathways matter
     (WEIGHTS), the better. A tie goes to the goal that comes first in the config. The same player at the same cap is always offered the same goals, in the order of the config. */
  function goalsFor(S) {
    const A = cfg(), end = lastStage(), max = Math.max(1, A.maxOffered || 8), wt = Object.assign({}, WEIGHTS, { it: S.itOn ? 1 : 0 });
    const has = (g) => !g.needs || (g.needs === 'admin' ? !!S.itOn : !!(FD.access && FD.access.isSet() && FD.access.get().includes(g.needs)));
    const all = A.goals.filter((g) => has(g) && (g.min == null || S.cap >= g.min) && (g.max == null || S.cap <= g.max));
    if (all.length <= max) return all;
    const care = (g) => (g.paths || []).reduce((s, p) => s + (wt[p] != null ? wt[p] : 0.5), 0) / Math.max(1, (g.paths || []).length);
    const fit = (g) => 1 - Math.abs(S.cap - ((g.min == null ? 0 : g.min) + (g.max == null ? end : g.max)) / 2) / (end + 1) + 0.5 * care(g);
    const keep = new Set(all.map((g, i) => ({ g, i, s: fit(g) })).sort((x, y) => y.s - x.s || x.i - y.i).slice(0, max).map((x) => x.g.id));
    return all.filter((g) => keep.has(g.id));
  }

  /* ---------- the questions ---------- */
  /* what a question looks like: the wording, whether it is one choice or several, and the options (in the order they are written, before they are shuffled). In a later check-in a group that an earlier
     check-in already had is marked `prev` (the screen shows it ticked and greyed, and offers it separately for another look: an answer that holds a `prev` id asks for another look at it, which is the same data as ever).
     When every group is `prev` the question is about that alone (`again`: "Do you want to relook at any specific Copilot experiences again?"). For a player who has finished every learning pathway the options are
     the pathways themselves (`paths`: "Do you want to look back at any Copilot learning pathways?"). The question about what they can use at work (`access`, the first check-in only)      lists FD.access.OPTIONS and     nothing else (none ticked to start with, none needed); `dflt` is what is ticked when it opens: exactly what is already saved, or nothing when the player has never chosen. */
  function spec(qid, S) {
    const A = cfg();
    if (qid === 'access') {
      const AC = FD.access, all = AC.OPTIONS.map((o) => o.id);
      const set = typeof AC.isSet === 'function' && AC.isSet() && typeof AC.get === 'function';
      /* nothing is ticked to start with (the player turns on what they can use, and may turn on nothing); what they already set is shown exactly as they set it */
      const dflt = set ? uniq(AC.get()).filter((id) => all.includes(id)) : [];
      const opts = AC.OPTIONS.map((o) => ({ id: o.id, name: o.label, text: o.desc || '', exclusive: false }));
      return { kind: 'profile', topic: 'about', q: A.ask.access.q, hint: A.ask.access.hint, sentences: false, type: 'multi', optional: true, keepNext: true, opts, access: true, dflt };
    }
    if (qid === 'exp' || qid === 'self' || qid === 'goals') {
      if (qid === 'exp' && S.done) {
        const opts = lookList(S.itOn).map((e) => ({ id: e.id, name: pathOf(e.look).name, text: pathOf(e.look).blurb || '', exclusive: false, prev: false }));
        opts.push({ id: NONE, name: A.none.paths, text: '', exclusive: true, prev: false });
        return { kind: 'profile', topic: 'about', q: A.ask.expPaths.q, hint: A.ask.expPaths.hint, sentences: false, type: 'multi', opts, again: false, paths: true, optional: true, keepNext: true };
      }
      const groups = groupsFor(), all = qid === 'exp' && !S.first && groups.every((e) => S.covered.includes(e.id)), t = A.ask[qid === 'exp' ? (S.first ? 'exp' : all ? 'expAgain' : 'expNew') : qid];
      const base = { kind: 'profile', topic: 'about', q: t.q, hint: qid === 'exp' && !S.first && !all && !S.prevExp.length && t.hintFresh ? t.hintFresh : t.hint, sentences: qid !== 'exp' };
      if (qid === 'exp') {
        /* nothing has to be ticked: Next with nothing ticked is the same as "nothing new" */
        const opts = groups.map((e) => { const f = faceOf(e) || e; return { id: e.id, name: f.name, text: f.blurb || '', exclusive: false, prev: !S.first && S.covered.includes(e.id) }; });
        opts.push({ id: NONE, name: S.first ? A.none.first : all ? A.none.again : A.none.later, text: '', exclusive: true, prev: false });
        return Object.assign(base, { type: 'multi', opts, again: all, optional: true, keepNext: true });
      }
      if (qid === 'self') return Object.assign(base, { type: 'single', opts: A.self.filter((o) => !o.legacy).map((o) => ({ id: o.id, name: o.name, text: '', exclusive: false })) });
      return Object.assign(base, { type: 'multi', optional: true, max: A.maxGoals, opts: goalsFor(S).map((g) => ({ id: g.id, name: g.name, text: '', exclusive: false })) });
    }
    const q = bankMap()[qid];
    if (!q) return null;
    const which = !!q.feat, keep = shown(q);
    return {
      kind: 'scenario', topic: which ? 'feature' : 'scenario', sentences: !which, type: q.kind, q: q.q, skill: q.sk,
      hint: which ? 'Choose the feature that fits best (they\u2019re the ones you\u2019ll meet in the games).' : q.kind === 'multi' ? 'Choose all that apply.' : 'Choose the best answer.',
      opts: q.o.map((o, i) => ({ id: LETTERS[i], name: optName(o), text: '', exclusive: false })).filter((o, i) => keep.includes(i))
    };
  }
  /* '' when the choice is allowed, otherwise why not */
  function check(sp, ids) {
    if (!Array.isArray(ids) || new Set(ids).size !== ids.length) return 'bad';
    const offered = sp.opts.map((o) => o.id);
    if (ids.some((x) => !offered.includes(x))) return 'bad';
    if (sp.type === 'single') return ids.length === 1 ? '' : ids.length ? 'many' : 'none';
    if (!ids.length) return sp.optional ? '' : 'none';
    if (sp.max && ids.length > sp.max) return 'many';
    const only = sp.opts.filter((o) => o.exclusive).map((o) => o.id);
    return ids.length > 1 && ids.some((x) => only.includes(x)) ? 'exclusive' : '';
  }
  /* how well a scenario was answered, 0 to 1. A single choice is worth what its option is worth (the best is 1, an answer that is partly right is worth a half). With several, what is right earns
     marks and what is wrong takes half of them away in proportion, so ticking everything is worth half. */
  function score(q, ids) {
    const pick = ids.map((id) => LETTERS.indexOf(id)).filter((i) => i >= 0 && i < q.o.length);
    if (q.kind === 'single') return pick.length === 1 ? clamp(q.o[pick[0]].s, 0, 1) : 0;
    const good = q.o.filter((o) => o.ok).length, bad = q.o.length - good, hits = pick.filter((i) => q.o[i].ok).length, wrong = pick.length - hits;
    return clamp((good ? hits / good : 0) * (1 - 0.5 * (bad ? wrong / bad : 0)), 0, 1);
  }
  /* the best answer to a scenario (for tests and screenshots) */
  function best(qid) {
    const q = bankMap()[qid];
    if (!q) return [];
    if (q.kind === 'multi') return q.o.map((o, i) => (o.ok ? LETTERS[i] : null)).filter(Boolean);
    let b = 0; q.o.forEach((o, i) => { if (o.s > q.o[b].s) b = i; });
    return [LETTERS[b]];
  }

  /* ---------- where the player is: the state worked out from the answers ---------- */
  function newState(run) {
    /* a later check-in knows from the start whether the Admin Centres are open to the player; a first one learns it from its answer to the access question */
    const b = run.base, itOn = !!b && adminOn(), done = isDone(b, itOn);
    const S = {
      first: !b, done, itOn,
      prevStage: b ? Math.min(b.stage, lastOk()) : 0, prevRaw: b ? b.stage : 0, prevExp: b ? b.exp.slice() : [], covered: b ? coveredOf(b.exp) : [], prevAsked: b ? b.asked.slice() : [], known: b ? Object.assign({}, b.known) : {}, prevAt: b ? b.at : 0, prevSelf: b ? selfNorm(b.self) : '', prevIt: b ? b.it : null,
      allPrev: !!b && groupsOpen().every((e) => coveredOf(b.exp).includes(e.id)),
      /* where it starts: a first check-in asks what the player can use at work first (so the experiences that follow are only the ones they can use); a later one starts with the experiences (and never asks how they use Copilot or what they can use) */
      step: !b && accessOn() ? 'access' : 'exp', exp: b ? b.exp.slice() : [], newExp: [], again: [], capExp: b ? capOfExp(b.exp) : 0, self: '', selfCap: lastStage(), selfStart: null, access: null, cap: 0, floor: 0, goals: b ? b.goals.slice() : [],
      back: [], backN: {}, lad: null, it: null, asked: [], log: [], valid: 0
    };
    /* every experience was ticked in an earlier check-in, so there is nothing new to ask about: the check-in goes straight to the scenarios, as if nothing new had been ticked */
    if (b && !done && S.allPrev) {
      S.exp = S.prevExp.slice();
      S.capExp = capOfExp(S.exp);
      S.cap = Math.max(S.capExp, Math.min(lastOk(), S.prevStage + 1));
      S.floor = Math.min(S.prevStage, S.cap);
      startLadder(S);
    }
    return S;
  }
  /* how many questions a stage is asked before it can be passed or failed: `ladder.ask` (more than the `min` that is enough to open a stage), or fewer when the bank has fewer for it. Passing a pathway on the strength of one or two lucky answers is how an early pathway gets skipped. */
  const askOf = (S) => { const L = cfg().ladder; return (S && !S.first ? L.askLater : L.ask) || L.ask || L.min; };
  const needFor = (st, S) => (S && S.done ? cfg().ladder.min : Math.max(1, Math.min(askOf(S), bank().filter((q) => q.st === st && qOk(q)).length)));
  /* a stage (or the IT pathway) is passed, failed, or needs one more question: `max` is the most it is worth asking, `need` the fewest */
  function verdict(avg, n, max, need) {
    const L = cfg().ladder;
    if (n < L.min) return '';
    if (avg < L.fail) return 'fail'; /* clearly failing: no more questions are needed to say so */
    if (n < (need || L.min)) return ''; /* but a stage is only passed once it has been asked about properly */
    if (avg >= L.pass) return 'pass';
    return n >= max ? (avg >= L.settle ? 'pass' : 'fail') : '';
  }
  /* the learning pathway questions are skipped for someone just getting started or capped at the start, but the IT ones (only for whoever can use the Admin Centres) are asked whatever the cap.
     A later check-in tests the player's own stage and the one below it (a failed own stage goes down one, so what slipped on a pathway already passed shows, and becomes a pack: never a lower stage). */
  function startLadder(S) {
    S.step = 'ladder';
    if (S.itOn) S.it = { n: 0, s: 0, done: false, pass: false };
    /* a player who has finished every pathway re-explores: the pathways they chose come first, then the few where most questions were never asked or were missed (the gaps), so a pack can be made around them */
    S.back = S.done ? uniq(S.again.map((id) => (expOf(id) || {}).look).filter(Boolean).concat(gapPaths(S))) : [];
    const top = topOf(S.cap, S.floor, S.first);
    if ((selfOf(S.self) || {}).skip || top == null) return;
    /* a stage the player cannot be tested on (closed pathway, too few questions) is never where the questions start or end */
    const fix = (x) => (stOk(x) ? x : prevOk(x) >= S.floor ? prevOk(x) : nextOk(x) >= 0 && nextOk(x) <= top ? nextOk(x) : top);
    const lo = S.first ? S.floor : prevOk(S.floor) >= 0 ? prevOk(S.floor) : S.floor;
    S.lad = { lo, top, cur: fix(S.selfStart != null ? clamp(S.selfStart, S.floor, top) : S.first ? clamp(top - 1, S.floor, top) : S.floor), tally: {}, res: {}, narrow: {} };
  }
  /* how a question stands for this player: 0 never asked, 1 asked and not answered well, 2 answered well (or asked before without a mark kept) */
  const levelIn = (S, q) => { const k = S.known[q.id]; return k == null && !S.prevAsked.includes(q.id) ? 0 : k != null && k < cfg().ladder.pass ? 1 : 2; };
  /* the pathways (up to `ladder.sweep`) with the most questions never asked or missed, most first: the knowledge gaps a re-explore looks at */
  const gapPaths = (S) => lookList(S.itOn).map((e) => e.look).map((p, i) => {
    let n = 0; bank().forEach((q) => { if (q.st === stOfPath(p) && qOk(q)) { const lv = levelIn(S, q); n += lv === 0 ? 1 : lv === 1 ? 2 : 0; } });
    return { p, n, i };
  }).filter((x) => x.n > 0).sort((x, y) => y.n - x.n || x.i - y.i).slice(0, cfg().ladder.sweep || 0).map((x) => x.p);
  /* the next pathway a player looking back asked about that still has questions to ask (`ladder.back` of each, after the ladder and the IT ones) */
  const backNext = (S) => S.back.find((p) => (S.backN[p] || 0) < cfg().ladder.back && bank().some((q) => q.st === stOfPath(p) && !S.asked.includes(q.id))) || null;
  /* which part of the questions about the pathways a scenario belongs to: the ladder, then the IT ones, then the look back */
  const phaseOf = (S) => (S.lad && S.lad.cur != null ? 'lad' : S.it && !S.it.done ? 'it' : 'back');
  /* one scenario answered: it moves the tally for its stage, and a stage that is passed sends the ladder up, one that is failed sends it down */
  function scoreIn(S, q, sc, u) {
    const L = cfg().ladder, ph = phaseOf(S);
    S.asked.push(q.id); S.log.push({ id: q.id, st: q.st, sk: q.sk, sc, u });
    if (ph === 'it') {
      const t = S.it;
      t.n++; t.s += sc;
      const v = verdict(t.s / t.n, t.n, L.it);
      if (v) { t.done = true; t.pass = v === 'pass'; }
      return;
    }
    if (ph === 'back') { const p = q.st === 'it' ? 'it' : stageId(q.st); S.backN[p] = (S.backN[p] || 0) + 1; return; }
    const lad = S.lad;
    const t = lad.tally[q.st] || (lad.tally[q.st] = { n: 0, s: 0 }), avg = (t.s += sc) / ++t.n;
    const need = needFor(q.st, S);
    let v = verdict(avg, t.n, Math.max(L.max, need + 1), need);
    if (!v && S.log.filter((x) => x.st !== 'it').length >= L.limit) v = avg >= L.settle ? 'pass' : 'fail';
    if (!v) return;
    lad.res[q.st] = v;
    /* a pass with a wrong answer in it (it took the extra question to settle, and the average is under the pass mark) is a narrow pass: it keeps the player on this stage and nothing above it is tested */
    if (v === 'pass' && avg < L.pass) { lad.narrow[q.st] = true; lad.cur = null; return; }
    if (v === 'pass') { const n = nextOk(q.st); lad.cur = n >= 0 && n <= lad.top && lad.res[n] == null ? n : null; }
    else { const p = prevOk(q.st); lad.cur = p >= 0 && p >= lad.lo && lad.res[p] == null ? p : null; }
  }
  const more = (S) => !!((S.lad && S.lad.cur != null) || (S.it && !S.it.done) || backNext(S));
  /* the stage the answers place the player on: one past the highest stage, or the stage itself when it was only a narrow pass (a wrong answer in it), never under where they start nor over the cap (the stage that is saved is never under the earlier one either: see result) */
  function placement(S) {
    let passed = -1, narrow = -1;
    if (S.lad) Object.keys(S.lad.res).forEach((k) => { if (S.lad.res[k] !== 'pass') return; if (S.lad.narrow && S.lad.narrow[k]) narrow = Math.max(narrow, +k); else passed = Math.max(passed, +k); });
    const past = passed < 0 ? S.floor : nextOk(passed) >= 0 ? nextOk(passed) : lastOk();
    return clamp(Math.max(past, narrow), S.floor, Math.min(S.cap, Math.max(S.floor, lastOk())));
  }

  /* ---------- picking the next scenario ---------- */
  const featsOfPath = (p) => ((FD.lib && FD.lib.features) || []).filter((f) => f.pathway === p).map((f) => f.id);
  /* A question about the stage being tested. It leans towards a question not asked in an earlier check-in, a skill not asked about yet in this one (and never the same one twice running), a skill
     the player's goals point at, and the apps of their job. Among the questions that fit nearly as well as the best one (within a fifth of its worth) the pick is made at random, seeded by the
     check-in, so two people who answer the same way are not always given the same questions, and the same check-in always is. */
  function pickQ(S, run, st) {
    const slot = S.valid, rnd = seeded(run.id + ':p:' + slot), A = cfg();
    const prevSkill = S.log.length ? S.log[S.log.length - 1].sk : '', seen = {};
    S.log.forEach((x) => { seen[x.sk] = (seen[x.sk] || 0) + 1; });
    const want = new Set(S.goals.flatMap((g) => (byId(A.goals, g) || {}).sk || []));
    /* an experience they asked to look at again counts like a goal: questions about its features are favoured */
    const again = new Set(S.again.flatMap((id) => { const e = expOf(id); return !e ? [] : e.look ? featsOfPath(e.look) : e.feats.concat(e.also || []); }));

    /* the harder questions are for a player who has finished every pathway, and only for them (they come first, and the ordinary ones follow when the harder ones have all been asked); one not asked in an earlier check-in comes before one that was */
    /* a question never asked comes before one that was missed, and that before one that was answered well (`known` holds every earlier check-in's best mark for a question, so a player cannot learn the answers by sitting the check-in again) */
    const levelOf = (q) => levelIn(S, q);
    /* a player who has finished every pathway is asked what they have not been asked, then what they missed, before anything they answered well (the harder ones first at each step) */
    const tiers = S.done ? [0, 1, 2].flatMap((lv) => [[true, lv], [false, lv]]) : [0, 1, 2].map((lv) => [false, lv]);
    for (const [hard, lvl] of tiers) {
      const cands = [];
      let top = 0;
      bank().forEach((q) => {
        if (q.st !== st || !!q.hard !== hard || S.asked.includes(q.id) || levelOf(q) !== lvl || !qOk(q)) return;
        let w = Math.pow(0.5, seen[q.sk] || 0);
        if (q.sk === prevSkill) w *= 0.3;
        if (want.has(q.sk)) w *= 1.4;
        if (again.size && (q.f || []).some((id) => again.has(id))) w *= 1.4;

        w *= 0.9 + 0.2 * rnd();
        cands.push({ q, w }); if (w > top) top = w;
      });
      const near = cands.filter((c) => c.w >= top * 0.8);
      if (near.length) {
        let r = rnd() * near.reduce((s, c) => s + c.w, 0), pick = near[near.length - 1];
        for (const c of near) { r -= c.w; if (r <= 0) { pick = c; break; } }
        return pick.q.id;
      }
    }
    return null;
  }
  /* which question comes at this point */
  function planNext(S, run) {
    if (S.step === 'exp') return 'exp';
    if (S.step === 'self') return 'self';
    if (S.step === 'access') return 'access';
    if (S.step === 'goals') return 'goals';
    if (S.lad && S.lad.cur != null) return pickQ(S, run, S.lad.cur);
    if (S.it && !S.it.done) return pickQ(S, run, 'it');
    const p = backNext(S);
    return p ? pickQ(S, run, stOfPath(p)) : null;
  }
  /* where the questions about the player lead: a first check-in asks what they can use at work FIRST (when FD.access is there), then the experiences, then what they want most (goals: the only check-in that asks either), a later one straight to the scenarios */
  const accessOn = () => !!(FD.access && Array.isArray(FD.access.OPTIONS) && FD.access.OPTIONS.length);
  function afterAbout(S) { if (S.first) S.step = 'goals'; else startLadder(S); }
  /* take one answer in */
  function apply(S, a, qid) {
    const sp = spec(qid, S);
    if (!sp) return false;
    if (a.u ? sp.kind !== 'scenario' : check(sp, a.v)) return false;
    const ids = a.v;
    if (qid === 'exp' && S.done) {
      /* a player who has finished every pathway: what they chose to look back at is asked about more, and is kept as `again` (the pathways' own entries of the experiences) */
      S.again = ids.filter((x) => x !== NONE);
      S.exp = uniq(S.prevExp.concat(S.again));
      S.capExp = lastOk(); S.cap = lastOk(); S.floor = Math.min(S.prevStage, S.cap);
      startLadder(S);
    } else if (qid === 'exp') {
      /* a group covered by an earlier check-in that is ticked again asks for another look at it; a group that is not covered yet is new */
      S.newExp = ids.filter((x) => x !== NONE && !S.covered.includes(x));
      S.again = ids.filter((x) => x !== NONE && S.covered.includes(x));
      S.exp = uniq(S.prevExp.concat(S.newExp, S.again));
      S.capExp = capOfExp(S.exp);
      if (S.first && !S.newExp.length) S.step = 'self';
      else {
        /* a later check-in always tests the player's own stage, and lets passing it place them on the next (they are ready to move on); what they have newly tried can lift the cap higher still */
        S.cap = S.first ? S.capExp : Math.max(S.capExp, Math.min(lastOk(), S.prevStage + 1));
        S.floor = S.first ? 0 : Math.min(S.prevStage, S.cap);
        afterAbout(S);
      }
    } else if (qid === 'self') {
      S.self = ids[0];
      S.selfCap = Math.min(selfOf(S.self).cap, lastOk()); S.selfStart = selfOf(S.self).start;
      S.cap = S.selfCap;
      S.floor = 0;
      afterAbout(S);
    } else if (qid === 'access') {
      S.access = ids.includes(ALL) ? FD.access.OPTIONS.map((o) => o.id) : ids.slice();
      S.itOn = S.access.includes('admin'); /* the Admin Centres open the Governance & Security pathway: it is asked about from here on */
      S.step = 'exp'; /* the experiences come next, and are only the ones this player can use */
    } else if (qid === 'goals') {
      S.goals = ids.slice();
      startLadder(S);
    } else scoreIn(S, bankMap()[qid], a.u ? 0 : score(bankMap()[qid], ids), a.u ? 1 : 0);
    return true;
  }
  /* the state after the answers so far, keeping only the answers that are still the ones that would be asked */
  function fold(run) {
    const S = newState(run);
    for (const a of run.ans) {
      const qid = planNext(S, run);
      if (!qid || a.id !== qid || !apply(S, a, qid)) break;
      S.valid++;
    }
    return S;
  }

  /* ---------- how far along the check-in is ---------- */
  /* how many questions are left, the one being asked now included. Nothing about the ladder is known until the way they use Copilot (or their experiences) is, so before that it is a guess: about two stages tested, of
     three questions each (one stage when there is room for only one). */
  function estLeft(S) {
    const L = cfg().ladder, back = S.back.reduce((s, p) => s + Math.max(0, L.back - (S.backN[p] || 0)), 0);
    let left = S.first ? (S.step === 'access' ? 3 : S.step === 'exp' || S.step === 'self' ? 2 : S.step === 'goals' ? 1 : 0) : (S.step === 'exp' ? 1 : 0);
    if (S.step !== 'ladder') {
      let cap = S.cap, floor = S.floor;
      if (S.step === 'exp') { cap = S.first || S.done ? lastOk() : Math.max(S.capExp, Math.min(lastOk(), S.prevStage + 1)); floor = S.first ? 0 : S.prevStage; } else if (S.step === 'self') { cap = Math.min(2, lastOk()); floor = 0; }
      const top = topOf(cap, floor, S.first), tested = top != null && !((S.step === 'goals' || S.step === 'access') && (selfOf(S.self) || {}).skip);
      left += (tested ? Math.min(2, top - floor + 1) * (S.done ? L.min : askOf(S)) : 0) + (S.itOn ? 2 : 0) + (S.done && S.step === 'exp' ? 2 : 0);
      return left;
    }
    const lad = S.lad;
    if (lad && lad.cur != null) {
      const t = lad.tally[lad.cur] || { n: 0 };
      left += Math.max(1, needFor(lad.cur, S) - t.n);
      if (!Object.keys(lad.res).length && (lad.cur < lad.top || lad.cur > lad.lo)) left += askOf(S);
      if (S.it && !S.it.done) left += L.min;
    } else if (S.it && !S.it.done) left += Math.max(1, L.min - S.it.n);
    return left + back;
  }
  /* whether the question being asked now is the last one, whatever is answered */
  function isLast(S, qid) {
    if (S.step === 'exp' || S.step === 'self' || S.step === 'access') return false;
    if (S.step === 'goals') { const T = clone(S); startLadder(T); return !more(T); }
    const q = bankMap()[qid];
    return !!q && [0, 0.5, 1].every((sc) => { const T = clone(S); scoreIn(T, q, sc, 0); return !more(T); });
  }

  /* ---------- the check-in ---------- */
  /* what an earlier check-in leaves for the next one: where it put the player, what they had used and wanted (the goals of the first check-in carry on: a later one does not ask them again), how they did (so a later one knows whether the player has finished every pathway, and the Governance & Security level never goes down), and the questions it asked (so a later one leans towards new ones) */
  function baseOf(b) {
    if (!b || typeof b !== 'object' || Array.isArray(b)) return null;
    const st = Math.round(Number(b.stage));
    if (!Number.isFinite(st)) return null;
    const res = (Array.isArray(b.res) ? b.res : []).filter((r) => r && typeof r.id === 'string' && Number.isFinite(+r.s)).slice(0, 80).map((r) => ({ id: r.id, s: clamp(+r.s, 0, 1) }));
    const known = knownOf(b);
    const it = b.it && typeof b.it === 'object' && +b.it.n > 0 && Number.isFinite(+b.it.s) ? { n: Math.round(+b.it.n), s: +b.it.s, pass: !!b.it.pass } : null;
    return { stage: clamp(st, 0, lastStage()), exp: expIds(idList(b.exp)), asked: idList(b.asked, 80), self: typeof b.self === 'string' ? b.self.slice(0, 2) : '', at: Number.isFinite(+b.at) ? +b.at : 0, res, known, it, goals: uniq(idList(b.goals, 12).map(moveGoal).filter((g) => byId(cfg().goals, g))).slice(0, cfg().maxGoals || 3) };
  }
  /* how far a stage's questions have been answered well (0 to 1): the number of different questions of that stage (not the harder ones) with a best mark at the pass mark or over, out of `ladder.fill` */
  function answeredWell(stage, a) {
    const L = cfg().ladder, k = knownOf(a || {}), map = bankMap();
    const n = Object.keys(k).filter((id) => map[id] && map[id].st === stage && !map[id].hard && k[id] >= L.pass).length;
    return Math.max(0, Math.min(1, n / Math.max(1, L.fill || 10)));
  }
  /* the best mark the player has had for each question across every check-in (`known`, id to 0..1): the saved one plus what the last check-in answered (so a save from before `known` still counts), at most KNOWN_MAX questions, the newest kept */
  const KNOWN_MAX = 250;
  function knownOf(b) {
    const out = {}, put = (id, s) => { if (typeof id === 'string' && idOk(id) && Number.isFinite(+s)) out[id] = Math.max(out[id] == null ? 0 : out[id], r2(clamp(+s, 0, 1))); };
    const k = b && b.known && typeof b.known === 'object' && !Array.isArray(b.known) ? b.known : {};
    Object.keys(k).forEach((id) => put(id, k[id]));
    (b && Array.isArray(b.res) ? b.res : []).forEach((r) => r && put(r.id, r.s));
    const ids = Object.keys(out);
    ids.slice(0, Math.max(0, ids.length - KNOWN_MAX)).forEach((id) => { delete out[id]; });
    return out;
  }
  /* prev: the check-in before this one (what is saved as the player's assessment), or nothing for the first. */
  function start(prev) {
    return { v: 4, id: uid('a_'), at: Date.now(), base: baseOf(prev), ans: [], cur: null, pre: null };
  }
  const idOk = (x) => typeof x === 'string' && /^[a-z0-9-]{1,40}$/.test(x);
  const samePerm = (a, b) => Array.isArray(a) && a.length === b.length && b.every((x) => a.includes(x));
  /* read a saved check-in back, only if it is whole and makes sense (one saved by an earlier version of the check-in is let go) */
  function readRun(p) {
    const d = p && p.active && p.active.assess;
    if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
    const drop = () => { delete p.active.assess; return null; };
    if (d.v !== 4 || !/^[\w-]{1,30}$/.test(String(d.id)) || !(Date.now() - (+d.at || 0) < MAX_AGE)) return drop();
    const optOk = (o) => typeof o === 'string' && /^[a-z0-9-]{1,24}$/.test(o);

    const run = { v: 4, id: String(d.id), at: +d.at, base: baseOf(d.base), ans: [], cur: null, pre: null };
    /* an old check-in asked "focus" where this one asks "goals", listed experiences that the short list has since replaced, and offered goals that have since been folded into others: all are moved over so
       that the answers still count. (An experience a later check-in ticked that the check-in before it had is now "look at this again", which is a valid answer.) */
    const qOf = (id) => (id === 'focus' ? 'goals' : id);
    const vOf = (id, v) => {
      if (id === 'goals' || id === 'focus') return uniq(v.map(moveGoal));
      if (id === 'self') return v.map(selfNorm).filter(Boolean);
      if (id !== 'exp') return v.slice();
      const m = uniq(v.map(moveExp).flatMap((x) => { const e = expOf(x); return e && e.legacy ? e.into : [x]; }).filter((x) => x === NONE || expOf(x)));
      return m.includes(NONE) ? [NONE] : m;
    };
    (Array.isArray(d.ans) ? d.ans : []).slice(0, 40).forEach((x) => {
      if (x && typeof x === 'object' && idOk(x.id) && Array.isArray(x.v) && x.v.length <= 60 && x.v.every(optOk)) run.ans.push({ id: qOf(x.id), v: vOf(x.id, x.v), u: x.u ? 1 : 0 });
    });
    const c = d.cur;
    if (c && typeof c === 'object' && idOk(c.id) && Array.isArray(c.order) && c.order.length <= 60 && c.order.every(optOk)) run.cur = { id: qOf(c.id), order: c.order.slice() };
    const q = d.pre;
    if (q && typeof q === 'object' && idOk(q.id) && Array.isArray(q.v) && q.v.length <= 60 && q.v.every(optOk)) run.pre = { id: qOf(q.id), v: vOf(q.id, q.v), u: q.u ? 1 : 0 };
    question(run);
    return run;
  }
  /* the question to ask now (the very same one, in the same order, if one is already waiting), or null when the check-in is over.
     n: its number. progress: how far along the check-in is, 0 to 1 (an estimate: the number of questions depends on the answers). last: whether it is the last one. */
  function question(run) {
    const S = fold(run);
    if (run.ans.length > S.valid) run.ans.length = S.valid;
    const qid = planNext(S, run);
    if (!qid) { run.cur = null; return null; }
    const sp = spec(qid, S), ids = sp.opts.map((o) => o.id);
    if (!run.cur || run.cur.id !== qid || !samePerm(run.cur.order, ids)) run.cur = { id: qid, order: sp.kind === 'scenario' ? shuffle(ids, seeded(run.id + ':o:' + qid)) : ids };
    const byOpt = {}; sp.opts.forEach((o) => { byOpt[o.id] = o; });
    if (run.pre && run.pre.id !== qid) run.pre = null;
    /* pick: what is chosen when the question opens. The answer given in this run when the player came back to it, otherwise what the question ticks first (the access question: what they can most likely use) */
    const mine = run.pre && run.pre.id === qid, pick = mine ? run.pre.v.slice() : (sp.dflt || []).slice();
    return Object.assign({}, sp, { id: qid, pick, n: S.valid + 1, progress: r2(S.valid / (S.valid + estLeft(S))), last: isLast(S, qid), first: S.first, opts: run.cur.order.map((id) => byOpt[id]), pre: run.pre });
  }
  /* ids: the options chosen (their ids). unsure: "I'm not sure", for a scenario. Returns { ok: true } or { error } ('none': nothing chosen, 'many', 'exclusive', 'bad'). */
  function answer(run, ids, unsure) {
    const d = question(run);
    if (!d) return { error: 'done' };
    const a = { id: d.id, v: unsure ? [] : (Array.isArray(ids) ? ids.map(String) : []), u: unsure ? 1 : 0 };
    if (unsure && d.kind !== 'scenario') return { error: 'bad' };
    const err = unsure ? '' : check(d, a.v);
    if (err) return { error: err };
    run.ans.push(a); run.cur = null; run.pre = null;
    /* what the player said they can use takes effect at once, so the questions that follow leave out what they cannot use (the check-in finishing does not have to be waited for) */
    if (d.id === 'access') applyAccess(accessIds(a.v));
    return { ok: true };
  }
  /* the access ids an answer to the access question stands for (the old "not sure" is all of them) */
  const accessIds = (v) => (!accessOn() ? [] : v.includes(ALL) ? FD.access.OPTIONS.map((o) => o.id) : v.filter((x) => FD.access.OPTIONS.some((o) => o.id === x)));
  const applyAccess = (ids) => {
    if (!accessOn() || typeof FD.access.set !== 'function') return;
    let same = false;
    try { same = typeof FD.access.isSet === 'function' && FD.access.isSet() && typeof FD.access.get === 'function' && String(FD.access.get().slice().sort()) === String(ids.slice().sort()); } catch (e) { same = false; }
    if (!same) FD.access.set(ids, 'checkin');
  };
  /* what the first check-in's answer to the access question was (the ids), or null when it was not asked or is not answered yet */
  function accessOf(run) {
    const a = run && Array.isArray(run.ans) ? run.ans.find((x) => x.id === 'access') : null;
    return a && fold(run).access ? accessIds(a.v) : null;
  }
  /* take the last answer back (it is shown again with what was chosen) */
  function back(run) {
    question(run);
    if (!run.ans.length) return false;
    const last = run.ans.pop();
    run.pre = { id: last.id, v: last.v.slice(), u: last.u }; run.cur = null;
    return true;
  }
  const finished = (run) => planNext(fold(run), run) === null;
  /* the questions answered so far */
  const answered = (run) => fold(run).valid;

  /* ---------- the "why" ---------- */
  /* Only what was asked: the experiences, the way they use Copilot, what they want, and a line for each pathway whose questions were put to them, naming only the skills of those questions.
     What the player picked is turned round to speak to them: a goal ("Build my own agents") reads on from "you most want to" (build your own agents), and a way of using Copilot
     ("I use Copilot in my apps") reads on from "You said" (you use Copilot in your apps). */
  const yours = (s) => s.replace(/\bmy\b/g, 'your').replace(/\bour\b/g, 'your');
  const wantOf = (g) => yours(g.name.charAt(0).toLowerCase() + g.name.slice(1));
  const saidOf = (o) => yours(o.name).replace(/^I\u2019m\b/, 'you\u2019re').replace(/^I\u2019ve\b/, 'you\u2019ve').replace(/^I\b/, 'you');
  /* the Governance & Security level slipped under the one that is kept (it never goes down), from the scores of every question about it and the level that is kept */
  const itSlip = (scores, kept) => scores.length > 0 && !!kept && itLv({ n: scores.length, s: scores.reduce((x, y) => x + y, 0) }) < itLv(kept);
  function whyOf(S, stage, keep) {
    const A = cfg(), out = [], sk = (k) => A.skills[k] || k, wants = (ids) => ids.map((id) => byId(A.goals, id)).filter(Boolean).map(wantOf);
    const line = (label, rows, tail) => {
      const m = {};
      rows.forEach((x) => { const e = m[x.sk] || (m[x.sk] = { n: 0, s: 0 }); e.n++; e.s += x.sc; });
      const list = Object.keys(m).map((k) => ({ t: sk(k), v: m[k].s / m[k].n })), hi = list.filter((x) => x.v >= 0.75).map((x) => x.t).slice(0, 2), lo = list.filter((x) => x.v < 0.6).map((x) => x.t).slice(0, 2);
      const tx = hi.length && lo.length ? `${label}: strong on ${names(hi)}, with room to grow on ${names(lo)}.` : hi.length ? `${label}: your answers on ${names(hi)} were strong.` : lo.length ? `${label}: your answers on ${names(lo)} show room to grow.` : `${label}: your answers on ${names(list.map((x) => x.t).slice(0, 3))} were mixed.`;
      return tail ? `${tx} ${tail}` : tx;
    };
    /* the stage never goes down: a player stays where they are, and a pathway they have already passed that went wrong gets a pack to touch it up */
    if (S.done) out.push('You\u2019ve finished every learning pathway, so this was a chance to re-explore: the questions were ones you hadn\u2019t been asked, or had missed.');
    else if (!S.first) out.push(stage > S.prevStage ? `You\u2019ve moved up from ${stageName(S.prevStage)} to ${stageName(stage)}.` : `You\u2019re staying on ${stageName(stage)} for now.`);
    const say = (e) => e.say || e.name, rank = (list) => list.sort((x, y) => (y.gate == null ? -1 : y.gate) - (x.gate == null ? -1 : x.gate));
    if (!S.done) {
      const some = rank((S.first ? S.exp : S.newExp).map(expOf).filter(Boolean)), n = some.length;
      if (n) {
        const tried = S.first ? 'You\u2019ve tried' : 'Since your last check-in you\u2019ve tried';
        out.push(n <= 3 ? `${tried} ${names(some.map(say))}.` : `${tried} ${plural(n, S.first ? 'Copilot experience' : 'new Copilot experience')}, including ${names(some.slice(0, 3).map(say))}.`);
      } else if (!S.first && !S.allPrev) out.push('You haven\u2019t tried anything new since your last check-in.');
    }
    /* what they asked for another look at: a group (it keeps their stage, but it is a topic to go back to: the questions and packs lean towards it) or, for a player who has finished every pathway, a pathway */
    const again = rank(S.again.map(expOf).filter(Boolean)), aname = (e) => (e.look ? pathOf(e.look).name : say(e));
    if (again.length) out.push(again.length <= 3 ? `You wanted another look at ${names(again.map(aname))}.` : `You wanted another look at ${plural(again.length, S.done ? 'learning pathway' : 'Copilot experience')}, including ${names(again.slice(0, 3).map(aname))}.`);
    /* what holds the player on this stage: a group of experiences they have not had yet (when that is what set their cap), or the way they say they use Copilot (when that is, in a first check-in) */
    const heldByExp = !S.self && !S.done && stage === S.cap && S.cap === S.capExp && S.capExp < lastOk() && !!A.capNote[S.capExp];
    const heldBySelf = !!S.self && stage === S.cap && S.selfCap < lastOk();
    if (heldByExp) out.push(`${S.exp.length ? A.capNote[S.capExp] : 'You haven\u2019t used Copilot yet'}, so ${stageName(stage)} is the pathway to build on.`);
    const self = selfOf(S.self);
    if ((self || {}).skip) out.push(`You said ${saidOf(self)}, so we skipped the ${S.it && S.it.n ? 'learning pathway' : 'scenario'} questions${S.first && !heldByExp ? ` and put you on ${stageName(stage)}` : ''}.`);
    else if (self) out.push(`You said ${saidOf(self)}${heldBySelf ? `, so ${stageName(stage)} is the pathway to build on` : ''}.`);
    uniq(S.log.filter((x) => x.st !== 'it').map((x) => x.st)).sort((x, y) => x - y).forEach((st) => {
      const rows = S.log.filter((x) => x.st === st);
      out.push(line(stageName(st), rows, st < stage && rows.some((x) => x.sc < 0.75) ? 'Here is a pack to touch it up.' : ''));
    });
    const gov = S.log.filter((x) => x.st === 'it');
    if (gov.length) out.push(line(pathOf('it').name, gov, itSlip(gov.map((x) => x.sc), keep && keep.it) ? 'Your level stays where it was, and here is a pack to touch it up.' : ''));
    const wanted = wants(S.goals);
    if (wanted.length && S.first) out.push(`You said you most want to ${names(wanted)}.`);
    return out;
  }
  /* what the check-in learned (this is what FD.store.recordAssessment keeps). The stage and the Governance & Security level never go down: they are the better of the earlier one and the result. The earlier stage is the one as saved, never the one clamped to what the player can use now (FD.access), so turning access back on restores it; the check-in itself works with the clamped one (prevStage), and the why text names that one (seen). */
  function result(run) {
    const S = fold(run), place = placement(S), seen = S.first ? place : Math.max(S.prevStage, place), stage = S.first ? place : Math.max(S.prevRaw, place);
    const now = S.it && S.it.n ? { n: S.it.n, s: r2(S.it.s), pass: !!S.it.pass } : null;
    const it = S.prevIt && itLv(S.prevIt) > itLv(now) ? { n: S.prevIt.n, s: r2(S.prevIt.s), pass: itLv(S.prevIt) >= 3 } : now;
    return {
      v: 4, at: Date.now(), redo: !!S.done, stage, exp: S.exp.slice(), newExp: S.newExp.slice(), again: S.again.slice(), self: S.self || S.prevSelf, goals: S.goals.slice(), focus: [], cap: Math.max(S.cap, stage),
      res: S.log.map((x) => ({ id: x.id, s: r2(x.sc), u: x.u })), asked: uniq(S.prevAsked.concat(S.asked)).slice(-60), known: knownOf({ known: S.known, res: S.log.map((x) => ({ id: x.id, s: x.sc })) }), why: whyOf(S, seen, { it }),
      it, prev: S.first ? null : { stage: S.prevRaw, at: S.prevAt }
    };
  }
  /* which questions come first, and what the check-in will ask, for the screens (the intro): { first, done (has finished every pathway: asked to look back at the pathways), all (every group was ticked
     before: asked what to relook at), itOn, access (a first check-in that asks what the player can use at work) } */
  function flow(prev) {
    const S = newState(start(prev));
    return { first: S.first, done: S.done, all: S.allPrev, itOn: S.itOn, access: S.first && accessOn() };
  }
  /* The knowledge questions the check-in asked (scenarios, choose-all-that-apply, "which feature" and the Governance & Security ones), in the order asked, for the answer review on the result screen:
     what was picked and how it was marked, with the same marks as `res` in the result so the two always agree. The questions about the player (experiences, how they use Copilot, goals) have no right
     answer and are not in it. It only reads the answers, so it saves nothing and the stage never depends on it. An entry is { n, id, q, multi, which (a "which feature" question), it (a Governance & Security one), path (what it tested),
     u (1 when the player was not sure), s (0 to 1), state ('right', 'part', 'wrong' or 'unsure'), opts: [{ id, name, f, ok (right, or the best), picked }], why (the bank's own explanation if the
     question has one), about ("which feature" only: { name, text }, the best feature's own description from the Feature Library) }. */
  function review(run) {
    if (!run || !Array.isArray(run.ans)) return [];
    const S = fold(run), given = run.ans.slice(0, S.valid).filter((a) => bankMap()[a.id]), out = [];
    S.log.forEach((x, i) => {
      const a = given[i], q = bankMap()[x.id];
      if (!q || !a || a.id !== x.id) return;
      const multi = q.kind === 'multi', unsure = !!x.u, top = multi ? 1 : Math.max.apply(null, q.o.map((o) => o.s)), s = r2(x.sc);
      const picks = unsure ? [] : (a.v || []).filter((id) => { const k = LETTERS.indexOf(id); return k >= 0 && k < q.o.length; });
      const feat = q.feat && FD.lib && FD.lib.byId ? FD.lib.byId[q.feat] : null;
      out.push({
        n: out.length + 1, id: q.id, q: q.q, multi, which: !!q.feat, it: q.st === 'it', path: q.st === 'it' ? pathOf('it').name : stageName(q.st), u: unsure ? 1 : 0, s,
        state: unsure ? 'unsure' : s >= 1 ? 'right' : s > 0 ? 'part' : 'wrong',
        opts: q.o.map((o, k) => ({ id: LETTERS[k], name: optName(o), f: o.f || '', ok: multi ? !!o.ok : o.s === top, picked: picks.indexOf(LETTERS[k]) >= 0 })).filter((o) => !o.f || featOk(o.f)),
        why: typeof q.why === 'string' ? q.why : '', about: feat && feat.description ? { name: feat.name, text: feat.description } : null
      });
    });
    return out;
  }

  /* ---------- the packs made for the player ---------- */
  /* Every feature gets a score for how much it is a gap: one the player has not tried (an experience they did not tick, or ticked to look at again), or one a question showed room to grow in, is a gap, and one they answered
     well is less of one. The score counts most on the player's own pathway, less on the next, and almost nothing elsewhere (unless a question there was missed). It is weighed by how much the pathway
     matters (WEIGHTS) and whether it is one of their goals (only the ones they chose in this check-in). Then the packs are cut from the gaps, and only where there is one: what the questions missed, what is left in their
     own pathway, a taste of the next one (only when little is left in their own), and the IT ones for someone who can use the Admin Centres, one to three in all and never padded. A feature used
     by an earlier pack is not used twice. A little seeded noise breaks ties, so the same check-in always makes the same packs. A pack's description says what kind of content is in it, and never names a feature. */
  const ensure = (a) => {
    if (!a || typeof a !== 'object') return null;
    if (a.v === 4 && Array.isArray(a.exp) && Array.isArray(a.res)) return a;
    return FD.store && FD.store.cleanAssessment ? FD.store.cleanAssessment(a) : null;
  };
  function packs(a0) {
    const a = ensure(a0);
    if (!a || !ready()) return [];
    const A = cfg(), lib = FD.lib, M = FD.scenarios, P = FD.prompts, itOn = adminOn(), end = lastOk();
    const stage = clamp(Math.round(+a.stage) || 0, 0, end), cur = stageId(stage), nxt = nextOk(stage) >= 0 ? stageId(nextOk(stage)) : '';
    const noise = (tag, id) => seeded('mfy|' + a.at + '|' + tag + '|' + id)();
    const again = new Set(Array.isArray(a.again) ? a.again.filter((id) => a.exp.includes(id)) : []);
    const ticked = new Set(a.exp.filter((id) => !again.has(id))), want = new Set(a.goals.flatMap((g) => (byId(A.goals, g) || { paths: [] }).paths));
    const expsOf = {}, alsoOf = {}, miss = {}, know = {}, lack = [], revisit = new Set(), looks = new Set(A.exp.filter((e) => e.look && again.has(e.id)).map((e) => e.look));
    A.exp.forEach((e) => { e.feats.forEach((id) => { (expsOf[id] = expsOf[id] || []).push(e.id); if (again.has(e.id)) revisit.add(id); }); (e.also || []).forEach((id) => { (alsoOf[id] = alsoOf[id] || []).push(e.id); if (again.has(e.id)) revisit.add(id); }); });
    /* a pathway a player who has finished them all chose to look back at: all its features are a topic to revisit */
    looks.forEach((p) => lib.features.forEach((f) => { if (f.pathway === p) revisit.add(f.id); }));
    a.res.forEach((r) => {
      const q = bankMap()[r.id];
      if (!q) return;
      const bad = r.s < 0.75;
      (q.f || []).forEach((id) => { if (bad) miss[id] = Math.max(miss[id] || 0, 1 - r.s); else know[id] = true; });
      if (bad && q.sk && !lack.includes(q.sk)) lack.push(q.sk);
    });
    const idx = (id) => stageList().findIndex((s) => s.id === id);
    /* a feature that is a gap: one the player has not tried (an experience they did not tick, or one they ticked to look at again, or one next to it: half a gap when they did tick that one), or one nothing in the list covers (a smaller gap,
       unless it is an IT feature, which only the IT questions show) */
    const gap = (f) => {
      const es = expsOf[f.id], rel = alsoOf[f.id];
      let g = es ? (es.some((id) => ticked.has(id)) ? 0 : 1) : rel ? (rel.some((id) => ticked.has(id)) ? 0.5 : 1) : f.pathway === 'it' ? 0.9 : 0.4;
      if (looks.has(f.pathway)) g = Math.max(g, 0.7);
      if (miss[f.id] >= 0.25) g = Math.max(g, 0.6) + 0.5 * miss[f.id];
      else if (know[f.id]) g *= 0.4;
      return g;
    };
    const prox = (f) => {
      if (f.pathway === 'it') return itOn ? 0.9 : 0;
      const i = idx(f.pathway);
      if (looks.has(f.pathway)) return Math.max(0.6, i === stage ? 1 : 0.6);
      if (i === stage) return 1;
      if (i === nextOk(stage)) return 0.6;
      return i < stage ? (miss[f.id] ? 0.7 : 0.12) : (miss[f.id] ? 0.5 : 0.05);
    };
    const care = (f) => (f.pathway === 'it' ? (itOn ? 1 : 0) : WEIGHTS[f.pathway] != null ? WEIGHTS[f.pathway] : 0.5), weight = (f) => 0.55 + 0.45 * care(f);
    const ranked = lib.features.filter((f) => featOk(f.id)).map((f) => { const g = gap(f); return { f, g, s: g * prox(f) * weight(f) * (want.has(f.pathway) ? 1.2 : 1) + 0.12 * noise('f', f.id) }; })
      .sort((x, y) => y.s - x.s || (x.f.id < y.f.id ? -1 : 1));
    const used = new Set(), pick = (where, n, min, key) => { const l = ranked.filter((x) => !used.has(x.f.id) && x.g >= min && where(x)); return (key ? l.sort((x, y) => key(y) - key(x)) : l).slice(0, n); };

    const matchFor = (f, tag) => { const own = M.scenarios.filter((x) => x.feature === f.id).sort((x, y) => noise(tag, x.id) - noise(tag, y.id)); return own[0] ? { key: 'match:' + own[0].id, kind: 'match', id: own[0].id, feature: f.id } : null; };
    const promptsFor = (list, n, tag) => {
      const out = [];
      list.forEach((f) => { if (out.length < n) { const own = P.scenarios.filter((x) => x.feature === f.id).sort((x, y) => noise(tag, x.id) - noise(tag, y.id)); if (own[0]) out.push({ key: 'prompt:' + own[0].id, kind: 'prompt', id: own[0].id, feature: f.id }); } });
      return out;
    };
    /* Shuffle a pack's puzzles, at random but the same every time for the same check-in. Two rules keep it sensible: a question about a feature comes after that feature's Feature Hunt
       puzzle (so its name never gives the puzzle away), and two puzzles about the same feature are never back to back (a feature with a lot still to place is a little more likely to be
       picked, so nothing is left bunched up at the end), nor are there three of the same game mode in a row, if it can be helped. */
    const arrange = (items, tag) => {
      const rnd = seeded('mfy|' + a.at + '|order|' + tag), featOf = (it) => (it.kind === 'feature' ? it.id : it.feature), left = {};
      items.forEach((it) => { const k = featOf(it); if (k) left[k] = (left[k] || 0) + 1; });
      const pool = shuffle(items.slice(), rnd), out = [], placed = new Set();
      while (pool.length) {
        const last = out[out.length - 1], last2 = out[out.length - 2];
        const open = pool.filter((it) => it.kind === 'feature' || !it.feature || placed.has(it.feature));
        let fit = open.filter((it) => !last || !featOf(it) || featOf(it) !== featOf(last));
        if (!fit.length) fit = open;
        const weights = fit.map((it) => { const k = featOf(it); let w = 1 + Math.pow(k ? left[k] || 1 : 1, 2); if (last && last2 && last.kind === last2.kind && it.kind === last.kind) w *= 0.25; return w; });
        let r = rnd() * weights.reduce((s, x) => s + x, 0), pk = fit[fit.length - 1];
        for (let i = 0; i < fit.length; i++) { r -= weights[i]; if (r <= 0) { pk = fit[i]; break; } }
        out.push(pk); pool.splice(pool.indexOf(pk), 1);
        const k = featOf(pk); if (k) left[k] = (left[k] || 1) - 1;
        if (pk.kind === 'feature') placed.add(pk.id);
      }
      return out;
    };
    /* a pack's puzzles: each feature's Feature Hunt puzzle and its Scenario Match question, and prompt questions, all shuffled */
    const lay = (features, prompts, tag) => {
      const items = [];
      features.forEach((f) => { items.push({ key: f.id, kind: 'feature', id: f.id }); const m = matchFor(f, 'm' + items.length); if (m) items.push(m); });
      prompts.forEach((it) => items.push(it));
      const have = new Set(features.map((f) => f.id));
      return arrange(items.map((it) => (it.kind === 'feature' ? it : Object.assign({}, it, { feature: have.has(it.feature) ? it.feature : '' }))), tag);
    };
    const defs = [];
    /* a pack's blurb says what the pack is for and never names a feature. No two packs of one result end alike, and only one (the taste of the next pathway) mentions the mix of puzzles: "{mix}" becomes the kinds of puzzle it really holds ("with Feature Hunt, Scenario Match and Prompt Pick puzzles", or just "with Feature Hunt puzzles" when that is all it has) */
    const make = (order, id, name, blurb, color, icon, rows, prompts) => {
      const items = lay(rows.map((x) => x.f), prompts, id);
      if (rows.length < 2 || items.length < 4) return;
      rows.forEach((x) => used.add(x.f.id));
      const kinds = ['Feature Hunt', items.some((it) => it.kind === 'match') ? 'Scenario Match' : '', items.some((it) => it.kind === 'prompt') ? 'Prompt Pick' : ''].filter(Boolean);
      defs.push({ order, mass: rows.reduce((s, x) => s + x.s, 0), pack: { id, name, blurb: blurb.replace('{mix}', `with ${names(kinds)} puzzles`), color, icon, items, ordered: true } });
    };
    /* whether the features at the top of a list are ones the player has not tried at all (and no question showed room to grow in, and none is one they asked to look at again) */
    const fresh = (rows) => rows.slice(0, 2).every((x) => !miss[x.f.id] && x.g >= 0.9 && !revisit.has(x.f.id));
    const here = pathOf(cur), next = pathOf(nxt), feats = (rows) => rows.map((x) => x.f);

    /* 0. a pack to touch up what a player has already passed: the pathways under their stage where an answer was not right (they are never put back a stage), the Governance & Security level when it slipped under the one that is kept,
       or the pathways they chose to look back at. It comes first and is one of the four. */
    const touch = {};
    a.res.forEach((r) => { const q = bankMap()[r.id]; if (q && typeof q.st === 'number' && q.st < stage && r.s < 0.75) touch[stageId(q.st)] = (touch[stageId(q.st)] || 0) + 1 - r.s; });
    if (itOn && itSlip(a.res.filter((r) => (bankMap()[r.id] || {}).st === 'it').map((r) => r.s), a.it)) touch.it = 1;
    const order = stageList().map((s) => s.id).concat('it'), mend = order.filter((p) => (touch[p] || looks.has(p)) && (p === 'it' ? govOk() : pathOk(p)));
    if (mend.length) {
      const per = Math.ceil(5 / mend.length), rows = [];
      mend.forEach((p) => pick((x) => x.f.pathway === p && !rows.includes(x), per, 0, (x) => 2 * (miss[x.f.id] || 0) + x.g).forEach((x) => rows.push(x)));
      const some = mend.slice(0, 2).map((p) => pathOf(p).name), hit = mend.some((p) => touch[p]);
      make(0, 'mfy-revise', `${hit ? 'Touch up' : 'Look back'}: ${mend.length > 2 ? plural(mend.length, 'learning pathway') : names(some)}`, hit ? 'A quick refresher on what you have already passed, so it stays fresh.' : 'Puzzles from the pathways you chose to look back at.', mend.length === 1 ? pathOf(mend[0]).color : 'blue', mend.length === 1 ? pathOf(mend[0]).icon : 'refresh', rows.slice(0, 5), promptsFor(feats(rows.slice(0, 5)), 1, 'tp'));
    }
    /* 1. what the questions showed room to grow in */
    const missed = pick((x) => miss[x.f.id] >= 0.5, 5, 0);
    if (missed.length >= 2) make(1, 'mfy-gaps', 'Close the gaps', lack.length ? `Puzzles on ${names(lack.slice(0, 2).map((k) => A.skills[k] || k))}, where your answers showed room to grow.` : 'Puzzles on the topics where your answers showed room to grow.', 'orange', 'target', missed, promptsFor(feats(missed), stage <= 1 ? 2 : 1, 'gp'));
    /* 2. what is left in their own pathway */
    const inPath = ranked.filter((x) => x.f.pathway === cur && x.g >= 0.5).length, total = lib.features.filter((f) => f.pathway === cur).length;
    const own = pick((x) => x.f.pathway === cur, 5, 0.5), broad = inPath / Math.max(1, total) >= 0.6;
    if (own.length >= 2) make(2, 'mfy-now', broad ? `Start with ${here.name}` : `Build up ${here.name}`, broad ? 'A first look at the features in your own pathway.' : `Features in your own pathway that ${fresh(own) ? 'you haven\u2019t tried yet' : 'deserve a second look'}.`, here.color, here.icon, own, promptsFor(feats(own), stage <= 1 ? 2 : 1, 'np'));
    /* 3. a taste of the next pathway, once there is little left in their own */
    if (nxt && inPath <= 4) { const rows = pick((x) => x.f.pathway === nxt, 5, 0.5); if (rows.length >= 2) make(3, 'mfy-next', `A taste of ${next.name}`, 'A first look at the next learning pathway, {mix}.', next.color, next.icon, rows, promptsFor(feats(rows), 1, 'xp')); }
    /* 4. the IT, security and admin features, for someone who can use the Admin Centres */
    if (itOn) { const rows = pick((x) => x.f.pathway === 'it', 5, 0.5); if (rows.length >= 2) make(5, 'mfy-it', 'Govern Copilot with confidence', `Features for managing, securing and governing Copilot, ${fresh(rows) ? 'most of them new to you' : 'worth a closer look'}.`, pathOf('it').color, pathOf('it').icon, rows, []); }

    let list = defs;
    if (list.length > 4) { const mine = defs.find((x) => x.order === 0); list = (mine ? [mine] : []).concat(defs.filter((x) => x !== mine).sort((x, y) => y.mass - x.mass).slice(0, mine ? 3 : 4)); }
    list = list.slice().sort((x, y) => x.order - y.order);
    if (!list.length) {
      /* no real gap: a stretch pack of the best-scoring features of their own pathway and the next */
      const rows = ranked.filter((x) => x.f.pathway === cur || x.f.pathway === nxt || (itOn && x.f.pathway === 'it')).slice(0, 4);
      make(6, 'mfy-stretch', 'Keep stretching', `Your answers were strong, so here is a stretch from ${nxt ? 'the next pathway' : 'your own pathway'} to push you further.`, (nxt ? next : here).color, (nxt ? next : here).icon, rows, promptsFor(feats(rows), 1, 'sp'));
      list = defs;
    }
    return list.map((x) => x.pack);
  }

  FD.assess = { start, flow, knownOf, answeredWell, readRun, question, answer, back, finished, answered, result, review, packs, ready, score, best, capOf, coverage, accessOf, lastOk, MAX_AGE, internals: { fold, planNext, spec, check, placement, topOf, capOfExp, estLeft, whyOf, goalsFor, isDone, coveredOf, qOk, stOk } };
})();
