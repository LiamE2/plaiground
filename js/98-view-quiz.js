/* PLAIGROUND · Prompt Pick and Scenario Match: the two question-and-answer game modes, one screen design.
   Prompt Pick:     read a workplace scenario, put its four PROMPTS in order from strongest to weakest, then check the order and see the true order and why.  (Prompt it)
                    The ordering screen and the answer are in js/98-view-rank.js. Every place is worth 20 points (up to 80 a round), in full when a prompt is in
                    exactly the right place and half when it is one place out. It is solved when the strongest prompt is first and no more than 2 are out of place; any other order is a miss that still earns its points, and goes to Brush Up.
   Scenario Match: read a first-person need ("I want to ..."), pick the Copilot FEATURE that fits best, see why.  (Use it)
                    A weaker pick explains itself and lets you try again for fewer points: up to three picks, worth 50, 30 and 10 points. Miss all three and the answer is shown for no points,
                    and the puzzle goes to Brush Up.
   A game is a few rounds (you choose how many), every round you answer is recorded straight away (its points are XP and it joins your
   Stats) but the XP is only shown at the end. The game is saved as it goes (a Prompt Pick round also keeps the order on screen), so leaving never loses it. A rank-up is held until the game ends or you leave.
   The question itself (FD.quizUI.mount) is shared: Free Play's rounds, Packs, the Daily Challenge and the Feature Library all ask it the same way. */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, flat, $, plural, announce, attrs } = FD.u;
  const ui = FD.ui;
  const LETTERS = ['A', 'B', 'C', 'D'];

  /* everything that differs between the two game modes */
  const KIND = {
    prompt: {
      name: 'Prompt Pick', route: '#/prompts', icon: 'flask', prefs: 'promptLab' /* the saved key keeps its old name so players' remembered choices carry over */, cfg: 'promptPick',
      QUESTION: 'Put the prompts in order', optionsLabel: 'The four prompts', optionWord: 'prompt',
      first: 'Perfect order!', plus: 'Found it', headBest: 'The strongest prompt', headOther: 'Why this one is weaker', recapTitle: 'The prompts worth keeping',
      priText: 'Only prompts I haven\u2019t completed yet'
    },
    match: {
      name: 'Scenario Match', route: '#/match', icon: 'puzzle', prefs: 'scenarioMatch', cfg: 'scenarioMatch',
      QUESTION: 'Which Copilot feature fits best?', optionsLabel: 'The four features', optionWord: 'feature',
      first: 'Spot on, first try!', plus: 'Found it', headBest: 'The best fit', headOther: 'What this one is for', recapTitle: 'The features worth remembering',
      priText: 'Only scenarios I haven\u2019t completed yet'
    }
  };
  const QUESTIONS = { prompt: KIND.prompt.QUESTION, match: KIND.match.QUESTION };

  const featOf = (scn) => (scn && scn.feature ? FD.lib.byId[scn.feature] : null);
  const catOf = (f) => (f ? FD.data.pathMeta(f.pathway) : { color: 'blue', icon: 'chat' });
  /* a feature as a pill: its full name with the same coloured icon it has in the Feature Library */
  const featChip = (f, fallback) => {
    const cat = catOf(f);
    return html`<span class="pl-feat c-${cat.color}"><span class="pl-feat-ic" aria-hidden="true">${FD.icon(cat.icon || 'sparkle', { size: 22 })}</span><span class="pl-feat-name">${f ? f.name : fallback}</span></span>`;
  };
  const featTag = (scn) => featChip(featOf(scn), scn.app);

  /* the four ingredients a prompt may contain: ticked when it has one, dimmed when it doesn't */
  const ingStrip = (has) => html`<ul class="pl-strip" aria-label="Ingredients">${FD.prompts.ingredients.map((g) => {
    const on = has.includes(g.id);
    return html`<li class="pl-chip c-${g.color} ${on ? 'is-on' : 'is-off'}">${FD.icon(on ? 'check' : 'minus', { size: 14 })}${g.name}<span class="sr-only">${on ? ' (included)' : ' (missing)'}</span></li>`;
  })}</ul>`;

  /* ======================================================================== the question (shared) */
  /* the blue box: it says it is the scenario. A Prompt Pick scenario starts by saying which Copilot feature it is about ("You're using Analyst."), with the feature's name in its own colour;
     a Scenario Match scenario can't (the feature is the answer) */
  const scenarioCard = (kind, scn) => {
    const f = kind === 'prompt' ? featOf(scn) : null;
    return html`<section class="card pl-scenario${kind === 'match' ? ' is-match' : ''}" aria-labelledby="pl-sit-h">
        <div class="pl-scn-top"><h2 id="pl-sit-h" class="pl-scn-label">Scenario</h2></div>
        <p class="pl-sit">${kind === 'prompt' ? html`<span class="pl-using">You\u2019re using <strong class="pl-using-feat">${f ? f.name : scn.app}</strong>.</span> ` : ''}${scn.situation}</p>
      </section>`;
  };
  const optionBody = (kind, scn, oi, pos) => {
    const o = scn.options[oi];
    if (kind === 'match') { const f = FD.lib.byId[o.feature]; return html`<span class="pl-text pl-text-feat"><span class="sr-only">Feature ${LETTERS[pos]}: </span>${f ? f.name : o.feature}</span>`; }
    return html`<span class="pl-text"><span class="sr-only">Prompt ${LETTERS[pos]}: </span>${o.text}</span>`;
  };
  const optionList = (kind, scn, order, action) => html`<ul class="pl-options" aria-label="${KIND[kind].optionsLabel}">${order.map((oi, pos) => html`<li class="pl-item" id="pl-item-${oi}">
        <button type="button" class="pl-opt${kind === 'match' ? ' pl-opt-feat' : ''}" data-action="${action}" data-oi="${oi}" aria-describedby="pl-fb-${oi}"><span class="pl-letter" aria-hidden="true">${LETTERS[pos]}</span>${optionBody(kind, scn, oi, pos)}</button>
        <div class="pl-fb" id="pl-fb-${oi}" hidden></div></li>`)}</ul>`;
  /* open the explanation under one option. Every explained option, the best fit too, has its "About <feature>" link in the top right of the box. nextPoints (what the next try is worth) is no longer shown: the live region says it */
  function reveal(root, kind, scn, oi, state, nextPoints) {
    const K = KIND[kind], opt = scn.options[oi], item = $('#pl-item-' + oi, root), fb = $('#pl-fb-' + oi, root);
    if (!item || !fb) return;
    item.classList.remove('is-wrong', 'is-best', 'is-other'); item.classList.add('is-' + state);
    item.querySelector('.pl-opt').setAttribute('aria-disabled', 'true');
    const head = state === 'best' ? html`${FD.icon('check', { size: 18 })}${K.headBest}` : state === 'wrong' ? html`${FD.icon('x', { size: 18 })}Not quite` : html`${FD.icon('info', { size: 18 })}${K.headOther}`;
    const f = kind === 'match' ? FD.lib.byId[opt.feature] : null;
    fb.hidden = false;
    fb.innerHTML = flat(html`<div class="pl-fb-top"><p class="pl-fb-h">${head}</p>${f ? html`<button class="pl-about" type="button" data-action="met-open" data-id="${f.id}">${FD.icon('book', { size: 16 })}<span>About</span><span class="sr-only"> ${f.name}</span></button>` : ''}</div><p class="pl-why">${opt.why}</p>${kind === 'prompt' ? ingStrip(opt.has) : ''}`);
  }
  /* what happened to Brush Up because of this answer: the one note every game mode uses (a Feature Hunt result, the Daily result, Scenario Match, Prompt Pick). "added" is a per-puzzle callout with only "Packs" as a link */
  const reviewNote = (out) => {
    if (!out || !out.review) return '';
    const text = { added: html`Added to your Brush Up pack. Play it from <a href="#/packs" data-action="brush-packs">Packs</a> whenever you like.`, stays: html`Still on your Brush Up list. Get it right next time and it comes off.`, cleared: html`Off your Brush Up list. Nicely done!` }[out.review];
    return html`<p class="note ${out.review === 'cleared' ? 'c-green' : 'c-orange'} pl-note brush-note" data-review="${out.review}">${FD.icon(out.review === 'cleared' ? 'check' : 'refresh', { size: 18 })}<span>${text}</span></p>`;
  };
  /* the Packs link in that note asks first, because leaving the page leaves the game: the game is saved, and waits on its own mode's page to be resumed (the Daily Challenge has nothing to resume, so it goes straight on) */
  const MODE_PAGE = { '/free': 'Free Play', '/hunt': 'Feature Hunt', '/match': 'Scenario Match', '/prompts': 'Prompt Pick' };
  ui.actions['brush-packs'] = async () => {
    const page = MODE_PAGE[(ui.current() || {}).path];
    if (page && !(await ui.confirm('Continue to the Packs page?', `Your progress will be saved and the existing game can be resumed from the ${page} page.`, 'Continue'))) return;
    ui.go('/packs');
  };
  /* the panel shown once a question is answered. o.buttons: the buttons that carry on (Next round, Play again...), o.note: anything to say first,
     o.out: what recording the answer returned (for the Brush Up note) */
  const winPanel = (kind, scn, it, o) => {
    const K = KIND[kind], f = featOf(scn), best = scn.options[scn.bestIndex];
    const heading = it.tries === 1 ? K.first : it.tries === 2 ? 'Got it on the second guess.' : 'Got it on the third guess.';
    return html`
      <section class="card pl-win ${it.tries === 1 ? 'is-first' : ''}" aria-labelledby="pl-win-h">
        <div class="pl-win-top"><span class="pl-pts"><strong>+${it.points}</strong> points</span><h2 id="pl-win-h">${heading}</h2></div>
        ${o.note || ''}${reviewNote(o.out)}
        <div class="btn-row">
          ${o.buttons || ''}
          ${kind === 'prompt' ? html`<button class="btn btn-ghost" type="button" data-action="copy-prompt" data-copy="${best.text}">${FD.icon('copy', { size: 18 })}Copy the best prompt</button>` : ''}
          ${f ? html`<button class="btn btn-ghost" type="button" data-action="met-open" data-id="${f.id}">${FD.icon('book', { size: 18 })}About ${f.name}</button>` : ''}
          ${kind === 'match' && f && FD.prompts.ready && FD.prompts.scenarios.some((s) => s.feature === f.id) ? html`<a class="btn btn-ghost" href="#/prompts?feature=${encodeURIComponent(f.id)}">${FD.icon('flask', { size: 18 })}Practice prompting it</a>` : ''}
        </div>
      </section>`;
  };
  /* ...and when every pick was missed: the answer is shown, nothing is earned, and the puzzle is waiting in Brush Up */
  const missPanel = (kind, scn, it, o) => {
    const f = featOf(scn), best = scn.options[scn.bestIndex];
    const heading = kind === 'match' ? `Not this time. The best fit was ${f ? f.name : 'the one marked above'}.` : 'Not this time. The best prompt is marked above.';
    return html`
      <section class="card pl-win is-miss" aria-labelledby="pl-win-h">
        <div class="pl-win-top"><span class="pl-pts is-none"><strong>0</strong> points</span><h2 id="pl-win-h">${heading}</h2></div>
        ${o.note || ''}${reviewNote(o.out)}
        <div class="btn-row">
          ${o.buttons || ''}
          ${kind === 'prompt' ? html`<button class="btn btn-ghost" type="button" data-action="copy-prompt" data-copy="${best.text}">${FD.icon('copy', { size: 18 })}Copy the best prompt</button>` : ''}
          ${f ? html`<button class="btn btn-ghost" type="button" data-action="met-open" data-id="${f.id}">${FD.icon('book', { size: 18 })}About ${f.name}</button>` : ''}
        </div>
      </section>`;
  };

  /* A question on screen. Prompt Pick hands over to FD.quizUI.mountRank, whose spec is described in js/98-view-rank.js (it has live and onMove(state) in place of wrong and onWrong,
     and its record() gets { tries: 1, points, solved, exact, order }). Scenario Match: spec = {
       kind, scn, order, wrong             what to ask, in what order, and any weaker picks already made (a saved question coming back)
       solved                              { tries, points, solved } when the question was already answered (a saved round waiting for Next); solved is false for a miss
       onWrong(oi, state)                  after a weaker pick (save it)
       record({ tries, points, solved })   the right pick, or the last allowed weaker pick (solved is false, nothing is earned): bank it (return the result of
                                           FD.store.record..., it is celebrated for you)
       finish({ tries, points, solved }, out)  what to show in the panel: { buttons, note } or { panel } to replace the whole panel (the Daily Challenge)
     } */
  function mount(host, spec) {
    if (spec.kind === 'prompt') return FD.quizUI.mountRank(host, spec); /* Prompt Pick puts the prompts in order (js/98-view-rank.js); the rest of this is Scenario Match's pick-the-best */
    const { kind, scn } = spec, Q = FD.quiz(kind), K = KIND[kind], maxTries = Q.maxTries();
    const st = { order: spec.order.slice(), wrong: (spec.wrong || []).filter((x, k, a) => [0, 1, 2, 3].includes(x) && a.indexOf(x) === k && x !== scn.bestIndex).slice(0, maxTries), done: false };
    host.innerHTML = flat(html`${scenarioCard(kind, scn)}${optionList(kind, scn, st.order, 'q-pick')}<p class="sr-only" id="pl-status"></p><div class="pl-after" id="pl-after"></div>`);
    st.wrong.forEach((oi, k) => reveal(host, kind, scn, oi, 'wrong', k === st.wrong.length - 1 && !spec.solved && st.wrong.length < maxTries ? Q.pointsFor(st.wrong.length + 1) : 0));
    const ctl = { kind, scn, state: st, host, pick, destroy() { if (FD.quizUI.active === ctl) FD.quizUI.active = null; } };
    FD.quizUI.active = ctl;

    /* the question is answered (or missed): show everything, then offer to carry on */
    function settle(res, out, fresh) {
      st.done = true;
      const miss = res.solved === false, bestName = FD.lib.byId[scn.feature] ? FD.lib.byId[scn.feature].name : 'the one marked';
      noteAnswer(kind, scn, res.picks || st.wrong.concat(miss ? [] : [scn.bestIndex])); /* for the answer review at the end of a game: in memory only, never saved */
      scn.options.forEach((o, oi) => { if (!st.wrong.includes(oi)) reveal(host, kind, scn, oi, o.best ? 'best' : 'other', 0); });
      const extra = (spec.finish && spec.finish(res, out)) || {};
      const o = Object.assign({ out }, extra);
      $('#pl-after', host).innerHTML = flat(extra.panel || (miss ? missPanel(kind, scn, res, o) : winPanel(kind, scn, res, o)));
      const msg = miss ? (kind === 'match' ? `Not this time. The best fit was ${bestName}. No points.` : 'Not this time. The best prompt is marked. No points.') : res.tries === 1 ? `${K.first} +${res.points} points.` : `That\u2019s the best one. +${res.points} points.`;
      $('#pl-status', host).textContent = msg;
      if (fresh) announce(msg); else announce(miss ? 'The answer was shown.' : res.tries === 1 ? K.first : 'The best option was found.');
      const nb = host.querySelector('#pl-next, [data-q-focus]');
      if (nb) { nb.focus({ preventScroll: true }); if (fresh) nb.scrollIntoView({ block: 'nearest', behavior: FD.u.reduceMotion() ? 'auto' : 'smooth' }); }
    }
    /* every pick allowed was a weaker one: the answer is shown, nothing is earned, and the puzzle goes to Brush Up */
    function miss(fresh) {
      const res = { tries: maxTries, points: 0, solved: false, picks: st.wrong.slice() };
      const out = spec.record ? spec.record(res) : null;
      settle(res, out, fresh);
      if (fresh) { FD.fx.play('lose'); FD.fx.haptic(120); }
      if (out) ui.celebrate(out);
    }
    function pick(oi) {
      if (st.done) return;
      const opt = scn.options[oi]; if (!opt || st.wrong.includes(oi)) return;
      if (opt.best) {
        const tries = st.wrong.length + 1, points = Q.pointsFor(tries), res = { tries, points, solved: true, picks: st.wrong.concat([oi]) };
        /* the question counts the moment it is answered: its points are XP, and it is added to your play history */
        const out = spec.record ? spec.record(res) : null;
        settle(res, out, true);
        FD.fx.play(tries === 1 ? 'win' : 'hint'); FD.fx.haptic(tries === 1 ? [30, 40, 60] : 30);
        if (tries === 1 && !spec.quiet) FD.fx.confetti({ count: 90 });
        if (out) ui.celebrate(out);
      } else {
        st.wrong.push(oi);
        if (spec.onWrong) spec.onWrong(oi, st);
        host.querySelectorAll('.pl-next-hint').forEach((n) => n.remove());
        if (st.wrong.length >= maxTries) { reveal(host, kind, scn, oi, 'wrong', 0); miss(true); return; }
        const nextPts = Q.pointsFor(st.wrong.length + 1), msg = `Not quite. Try another ${K.optionWord} for ${nextPts} points.`;
        reveal(host, kind, scn, oi, 'wrong', nextPts);
        $('#pl-status', host).textContent = msg; announce(`Not quite. ${opt.why} ${msg}`);
        FD.fx.play('wrong'); FD.fx.haptic(80);
        const next = host.querySelector('.pl-opt:not([aria-disabled="true"])'); if (next) next.focus({ preventScroll: true });
      }
    }
    if (spec.solved) settle(spec.solved, null, false);
    else if (st.wrong.length >= maxTries) miss(false); /* a game saved with every pick already used (an earlier version let the last one through) */
    else { const first = host.querySelector('.pl-opt:not([aria-disabled="true"])'); if (first && !spec.noFocus) first.focus({ preventScroll: true }); }
    return ctl;
  }
  ui.actions['q-pick'] = (el) => { const c = FD.quizUI.active; if (c) c.pick(+el.dataset.oi); };

  /* a heading for a question: an eyebrow line and the question itself (the caller says what comes in the eyebrow) */
  const head = (kind, parts, extra) => html`<header class="pl-head"><div><p class="eyebrow">${parts.filter(Boolean).join(' \u00B7 ')}</p><h1 id="pl-h">${QUESTIONS[kind]}</h1></div>${extra || ''}</header>`;

  /* a fresh question of one kind: a shuffled order of its four options */
  const freshOrder = () => FD.u.shuffle([0, 1, 2, 3]);
  const validOrder = (o) => Array.isArray(o) && o.length === 4 && [0, 1, 2, 3].every((i) => o.includes(i));

  /* ======================================================================== the answer review (the end of a game: what you picked, and the best answer) */
  /* Every question that is answered notes its picks here, in the order they were made (kind:id -> [option, ...]); for Prompt Pick that is the order the prompts were checked in (strongest first). It lives in memory
     only: it is never saved, and it never touches the score, XP, badges, streaks or Brush Up. Scenario Match and Prompt Pick keep the picks in the game itself (run.picks) and hand them over; a game of rounds that doesn't (Free Play) is looked up here. */
  const noted = new Map();
  const noteAnswer = (kind, scn, picks) => { if (scn && Array.isArray(picks) && picks.length) noted.set(kind + ':' + scn.id, picks.slice()); };
  const PICK_WORD = ['first', 'second', 'third', 'fourth'];

  /* what happened in one round, from whatever is known: how it ended (solved: true, false, or null when it was not answered), how many picks it took and the picks themselves (or null) */
  function reviewEntry(Q, scn, it) {
    let solved = it.solved != null ? it.solved !== false : it.won != null ? !!it.won : null;
    const tries = Number.isFinite(+it.tries) && +it.tries >= 1 ? Math.min(Q.maxTries(), Math.round(+it.tries)) : null;
    let picks = it.picks === undefined ? noted.get(it.kind + ':' + scn.id) : it.picks;
    if (picks && solved == null) solved = picks[picks.length - 1] === scn.bestIndex ? true : picks.length >= Q.maxTries() ? false : null;
    if (!Q.picksFit(scn, picks, solved == null ? undefined : solved, solved === true ? tries : null)) picks = null; /* never trust picks that don't fit how the round ended */
    if (solved === true && !picks && tries === 1) picks = [scn.bestIndex];
    return { solved, tries: solved === true ? (picks ? picks.length : tries) : null, picks };
  }
  /* Prompt Pick: how a round ended, from whatever is known: the order it was checked with (or null), whether the strongest prompt was first (true, false or null when it was not answered) and whether every place was right */
  function reviewEntryRank(Q, scn, it) {
    const order = [it.picks, it.order, it.picks === undefined && it.order === undefined ? noted.get(it.kind + ':' + scn.id) : null].find((a) => Q.picksFit(scn, a)) || null;
    let solved = it.solved != null ? it.solved !== false : it.won != null ? !!it.won : null;
    if (order && solved == null) solved = Q.score(scn, order).solved; /* a round that was saved keeps how it ended (an older version had another rule); the rule is FD.prompts.score() */
    return { solved, exact: order ? order.every((oi, k) => oi === scn.order[k]) : solved === true && !!it.exact, order };
  }
  const RANK_NAME = ['Strongest', '2nd', '3rd', 'Weakest'], PLACE = ['1st', '2nd', '3rd', '4th'];
  /* one Prompt Pick round: the prompts in their true order, each with where the player put it (a tick when it was exactly right, a cross when it was not) and why it ranks there */
  function reviewRoundRank(scn, n, e) {
    const f = featOf(scn), sc = e.order ? FD.prompts.score(scn, e.order) : null;
    const state = e.solved == null ? 'none' : e.exact ? 'first' : e.solved ? 'later' : 'miss';
    const many = !!sc && sc.missReason === 'many';
    const chip = { first: ['check', 'Perfect order'], later: ['check', 'Strongest first'], miss: ['info', many ? 'Too many out of place' : sc ? 'Strongest not first' : 'Missed'], none: ['minus', 'Not answered'] }[state];
    const right = sc ? sc.positions.filter((p) => p.credit === 1).length : 0;
    const note = { first: 'Every prompt was in exactly the right place.', later: `You put the strongest prompt first. ${right} of 4 were in exactly the right place.`, miss: many ? `You put the strongest prompt first, but ${sc.wrong} prompts were out of place (three or more is a miss). It went to Brush Up.` : sc ? 'The strongest prompt wasn\u2019t first. It went to Brush Up.' : 'This round was a miss and went to Brush Up.', none: 'You didn\u2019t answer this round.' }[state];
    return html`<li class="ar-round is-${state}" data-kind="prompt" data-id="${scn.id}">
        <div class="ar-top"><h3 class="ar-rh">Round ${n}</h3><span class="ar-result is-${state}">${FD.icon(chip[0], { size: 16 })}${chip[1]}${sc ? html`<span class="sr-only">, ${sc.points} points</span>` : ''}</span></div>
        <p class="ar-sit"><span class="ar-using">You\u2019re using <strong>${f ? f.name : scn.app}</strong>.</span> ${scn.situation}</p>
        ${!sc && state !== 'none' ? html`<p class="ar-lost">Your order was not kept.</p>` : ''}
        <ol class="ar-cards" aria-label="${sc ? 'The prompts from strongest to weakest, and where you put each one' : 'The prompts from strongest to weakest'}">
          ${scn.order.map((oi, r) => {
            const p = sc ? sc.positions.find((x) => x.index === oi) : null, st = !p ? (r === 0 ? 'best' : 'plain') : p.credit === 1 ? 'best' : 'wrong';
            return html`<li class="ar-card is-${st}"><p class="ar-card-h"><span class="ar-pn">${RANK_NAME[r]}</span>${p ? html`<span class="ar-tag">${FD.icon(p.credit === 1 ? 'check' : 'x', { size: 14 })}You put this ${PLACE[p.at - 1]}</span>` : ''}</p>
              <p class="ar-prompt">${scn.options[oi].text}</p><p class="ar-why"><span class="ar-why-l">Why:</span> ${scn.options[oi].why}</p></li>`;
          })}
        </ol>
        <p class="ar-note ${state === 'miss' || state === 'none' ? 'is-info' : ''}">${FD.icon(state === 'first' || state === 'later' ? 'check' : 'info', { size: 16 })}<span>${note}</span></p></li>`;
  }
  const featPlain = (f, fallback) => html`<span class="ar-feat">${f ? f.name : fallback}</span>`;
  const reviewOption = (kind, scn, oi) => {
    const o = scn.options[oi];
    return kind === 'match' ? html`<div class="ar-opt">${featPlain(FD.lib.byId[o.feature], o.feature)}</div>` : html`<p class="ar-prompt">${o.text}</p>`;
  };
  /* one round: the scenario, every pick in the order it was made (a weaker one is marked "Not the best"), then the best answer with a tick and why it works */
  function reviewRound(kind, scn, n, e) {
    const K = KIND[kind], best = scn.options[scn.bestIndex], f = featOf(scn);
    const state = e.solved === true ? (e.tries === 1 ? 'first' : 'later') : e.solved === false ? 'miss' : 'none', found = state === 'first' || state === 'later';
    const word = e.tries ? PICK_WORD[e.tries - 1] : '';
    const chip = { first: ['check', 'Right first time'], later: ['check', word ? `Right on the ${word} guess` : 'Found the best answer'], miss: ['info', 'Showed the answer'], none: ['minus', 'Not answered'] }[state];
    const note = { first: 'You chose this first time.', later: word ? `You chose this on your ${word} guess.` : 'You found this one.', miss: 'You didn\u2019t choose this one.', none: 'You didn\u2019t answer this round.' }[state];
    const weaker = (e.picks || []).map((oi, k) => ({ oi, k })).filter((x) => x.oi !== scn.bestIndex);
    const lost = !e.picks && (state === 'later' || state === 'miss') ? (state === 'miss' ? 'Your guesses were not kept.' : 'Your earlier guesses were not kept.') : '';
    return html`<li class="ar-round is-${state}" data-kind="${kind}" data-id="${scn.id}">
        <div class="ar-top"><h3 class="ar-rh">Round ${n}</h3><span class="ar-result is-${state}">${FD.icon(chip[0], { size: 16 })}${chip[1]}</span></div>
        <p class="ar-sit">${kind === 'prompt' ? html`<span class="ar-using">You\u2019re using <strong>${f ? f.name : scn.app}</strong>.</span> ` : ''}${scn.situation}</p>
        ${lost ? html`<p class="ar-lost">${lost}</p>` : ''}
        <ol class="ar-cards" aria-label="${weaker.length || found ? 'Your guesses in order, and the best answer' : 'The best answer'}">
          ${weaker.map(({ oi, k }) => html`<li class="ar-card is-wrong"><p class="ar-card-h"><span class="ar-pn">Your guess ${k + 1}</span><span class="ar-tag">${FD.icon('x', { size: 14 })}Not the best</span></p>
            ${reviewOption(kind, scn, oi)}<p class="ar-why"><span class="ar-why-l">${K.headOther}:</span> ${scn.options[oi].why}</p></li>`)}
          <li class="ar-card is-best"><p class="ar-card-h">${found && e.tries ? html`<span class="ar-pn">Your guess ${e.tries}</span>` : ''}<span class="ar-tag">${FD.icon('check', { size: 14 })}The best answer</span></p>
            ${reviewOption(kind, scn, scn.bestIndex)}<p class="ar-why"><span class="ar-why-l">Why it works:</span> ${best.why}</p>
            <p class="ar-note">${FD.icon(found ? 'check' : 'info', { size: 16 })}<span>${note}</span></p></li>
        </ol></li>`;
  }
  /* The "Review your answers" control and its panel, for the end of a game. items: one per round, in the order played, as { kind, id, tries, solved (or won), picks? } (a round of any other kind, such as
     a Feature Hunt puzzle, is skipped but still counts as a round). A round with no record of its picks still shows its best answer. Gives '' when there is nothing to review, so a results screen
     simply has no control, and it never throws. The panel starts closed; the control is a button with aria-expanded (see ui.actions['ar-toggle']). */
  function reviewSection(items) {
    try {
      const rows = [];
      (Array.isArray(items) ? items : []).forEach((it, i) => {
        const kind = it && it.kind, Q = kind === 'match' || kind === 'prompt' ? FD.quiz(kind) : null, scn = Q && Q.ready && Q.byId[it.id];
        if (scn) rows.push(kind === 'prompt' ? reviewRoundRank(scn, i + 1, reviewEntryRank(Q, scn, it)) : reviewRound(kind, scn, i + 1, reviewEntry(Q, scn, it)));
      });
      if (!rows.length) return '';
      return html`<div class="ar" id="ar">
        <h2 class="ar-h" id="ar-h"><button class="ar-toggle" type="button" id="ar-toggle" data-action="ar-toggle" aria-expanded="false" aria-controls="ar-panel">
          <span class="ar-ic" aria-hidden="true">${FD.icon('eye', { size: 20 })}</span>
          <span class="ar-t"><strong>Review your answers</strong><span class="ar-sub">See how you answered each round, and the best answer.</span></span>
          <span class="ar-state" aria-hidden="true"></span><span class="ar-chev" aria-hidden="true">${FD.icon('chevdown', { size: 20 })}</span></button></h2>
        <div class="ar-panel" id="ar-panel" hidden><ol class="ar-list">${rows}</ol></div></div>`;
    } catch (err) { if (typeof console !== 'undefined') console.warn('The answer review could not be drawn:', err); return ''; }
  }
  ui.actions['ar-toggle'] = (btn) => {
    const panel = document.getElementById(btn.getAttribute('aria-controls')); if (!panel) return;
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open)); panel.hidden = !open;
  };

  FD.quizUI = { KIND, QUESTIONS, LETTERS, featChip, featTag, ingStrip, scenarioCard, optionList, reveal, winPanel, missPanel, reviewNote, mount, head, freshOrder, validOrder, active: null, reviewSection, recapSection, noteAnswer, noted };

  /* ======================================================================== the game: setup, rounds, results */
  const lab = { main: null, kind: 'prompt', run: null, scn: null, focus: null, ctl: null, pri: true };
  const Q = () => FD.quiz(lab.kind);
  const K = () => KIND[lab.kind];
  const cfg = () => FD.config[K().cfg];
  const roundsText = (n) => plural(n, 'round');
  const matchText = (n) => `${n} ${n === 1 ? 'scenario matches' : 'scenarios match'} right now.`;
  /* what a game was last set to on this device (kept like the Feature Hunt and Free Play choices) */
  const prefs = (kind) => FD.store.state.meta[KIND[kind].prefs] || {};
  const prefRounds = (kind) => FD.quiz(kind).clampRounds(prefs(kind).rounds, Object.assign({}, prefFilter(kind), { prioritise: prefPrioritise(kind) }));
  /* a game opens on the player's own learning pathway until they choose otherwise (a saved choice of none ticked means all of them) */
  const prefFilter = (kind) => { const s = prefs(kind); return FD.quiz(kind).cleanFilter(s.pathway === undefined ? { pathway: FD.pathway.defaultFilter(), feature: s.feature } : s); };
  const prefPrioritise = (kind) => prefs(kind).prioritise !== false;
  const savePrefs = (kind, rounds, filter, extra) => { FD.store.state.meta[KIND[kind].prefs] = Object.assign({ rounds }, filter, extra || {}); FD.store.save(); };
  /* the learning pathways or features a game was set to, for the heading and the results ('' when it is drawing from everything) */
  const focusOf = (kind, run) => (run && run.focus ? FD.quiz(kind).focusName(run.focus) : '');
  const persist = () => { lab.run.savedAt = Date.now(); FD.store.setActive(Q().key, lab.run); };
  const focusHead = (root) => { const h = root.querySelector('h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } };

  function progressCard(run) {
    const focus = focusOf(lab.kind, run);
    return html`<section class="card in-progress" aria-labelledby="ip-h">
      <div class="ip-pip" aria-hidden="true">${FD.pip('think', { size: 52 })}</div>
      <div class="ip-body">
        <h2 id="ip-h">You have a ${K().name} game in progress</h2>
        <p>Round <strong>${run.i + 1}</strong> of ${run.ids.length}${focus ? ` \u00B7 ${focus}` : ''} \u00B7 ${plural(run.points, 'point')} so far</p>
      </div>
      <div class="ip-actions">${ui.ipButtons('pl-resume', 'pl-discard')}</div></section>`;
  }

  /* the dropdowns (each one can tick several). Prompt Pick: learning pathways, and the features inside them. Scenario Match: learning pathways.
     Only pathways and features that have scenarios are offered. */
  const pathSpec = (selected) => ({ id: 'pl-path', label: 'Learning pathway', options: Q().pathways().map((id) => ({ value: id, label: FD.data.pathMeta(id).name })), selected, allLabel: 'All learning pathways', noun: 'pathways' });
  /* the features on offer inside the chosen pathways, in the library's order; with more than one pathway each sits under its pathway's heading */
  function featOptions(paths) {
    const rank = (id) => FD.lib.pathways.findIndex((x) => x.id === id);
    const list = Q().features(paths).map((ft, i) => ({ ft, i })).sort((a, b) => rank(a.ft.pathway) - rank(b.ft.pathway) || a.i - b.i);
    const heads = new Set(list.map((x) => x.ft.pathway)).size > 1;
    return list.map(({ ft }) => ({ value: ft.id, label: ft.name, group: heads ? FD.data.pathMeta(ft.pathway).name : '' }));
  }
  /* ---------- Prompt Pick's "What makes a good prompt?": a link in a rounded box above the choices. It opens a dialog with the whole recipe. ---------- */
  const recipeBox = () => html`<div class="field pl-recipe-slot"><div class="pl-recipe">
      <button class="pl-recipe-link" type="button" data-action="pl-recipe">${FD.icon('bulb', { size: 20 })}What makes a good prompt?</button>
    </div></div>`;  ui.actions['pl-recipe'] = () => {
    const P = FD.prompts, ings = P.ingredients;
    ui.dialog({
      title: 'What makes a good prompt?', cls: 'dlg-wide dlg-recipe',
      body: html`<p class="pl-recipe-lede">A clear goal can get you a result, but using all four ingredients helps make the response more accurate, complete and tailored to your needs.</p>
        <ul class="pl-ings">${ings.map((g) => html`<li class="c-${g.color}"><span class="pl-ing-dot" aria-hidden="true">${g.name.charAt(0)}</span><span><strong>${g.name}</strong><span>${g.text}</span><em>\u201C${g.example}\u201D</em></span></li>`)}</ul>
        <h3 class="mini-h">All four together</h3>
        <p class="pl-example">${ings.map((g) => html`<span class="pl-hl c-${g.color}">${g.example}<span class="sr-only"> (${g.name})</span></span> `)}</p>
        ${P.learn ? html`<p class="pl-learn"><a class="btn btn-link" href="${P.learn.url}" target="_blank" rel="noopener noreferrer" data-action="doc-open" data-native>${P.learn.label}${FD.icon('external', { size: 16 })}<span class="sr-only"> (opens in a new tab)</span></a></p>` : ''}`,
      actions: [{ id: 'close', label: 'Got it', cls: 'btn-primary' }]
    });
  };

  function setup(main) {
    const kind = lab.kind, P = Q(), run = P.ready && P.scenarios.length ? P.readRun(FD.store.profile()) : null;
    const rd = cfg().rounds, filter0 = prefFilter(kind), withPri0 = Object.assign({}, filter0, { prioritise: prefPrioritise(kind) }), top0 = P.maxRounds(withPri0), rounds0 = Math.min(prefRounds(kind), top0);
    const isPrompt = kind === 'prompt';
    FD.howto.first(isPrompt ? 'prompts' : 'match');
    /* what to play comes first (the "What makes a good prompt?" box, then the learning pathway and features), then how much (the rounds), then the one setting */
    const fields = isPrompt
      ? html`${recipeBox()}<div class="field-row pl-pick-row">
          ${ui.msel.html(pathSpec(filter0.pathway))}
          ${ui.msel.html({ id: 'pl-feat', label: 'Feature', hint: 'Choose a learning pathway first', options: featOptions(filter0.pathway), selected: filter0.feature, allLabel: 'All features', noun: 'features', disabled: !filter0.pathway.length })}
        </div>`
      : html`${ui.msel.html(pathSpec(filter0.pathway))}`;
    /* like Feature Hunt and Free Play: the choices and the start button come first */
    main.innerHTML = flat(html`<div class="container hub">
      ${ui.modeHead(isPrompt ? 'prompts' : 'match')}
      ${ui.modeNav(isPrompt ? 'prompts' : 'match')}
      ${run ? progressCard(run) : ''}
      ${!P.scenarios.length ? html`<div class="card"><h2>${K().name} is taking a break</h2><p>The scenarios didn\u2019t load, so there\u2019s nothing to play right now. Try refreshing the page, or come back in a little while.</p></div>` : html`
      <form class="card setup" id="pl-form">
        ${fields}
        <div class="field slider-field">
          <label for="pl-rounds">Rounds <output id="pl-out" for="pl-rounds">${roundsText(rounds0)}</output></label>
          <input id="pl-rounds" class="range" type="range" min="${rd.min}" max="${top0}" step="1" value="${rounds0}" aria-valuetext="${roundsText(rounds0)}"${attrs({ disabled: top0 <= rd.min })}>
          <div class="range-scale" aria-hidden="true"><span>${roundsText(rd.min)}</span><span id="pl-scale-max">${roundsText(top0)}</span></div>
        </div>
        <label class="check"><input type="checkbox" id="pl-pri"${attrs({ checked: prefPrioritise(kind) })}><span>${K().priText}</span></label>
        <p class="sr-only" id="pl-count" aria-live="polite">${matchText(P.openPool(withPri0).length)}</p>
        <div class="btn-row"><button class="btn btn-primary" type="submit">${FD.icon(K().icon, { size: 20 })}Start ${K().name}</button>${FD.howto.button(isPrompt ? 'prompts' : 'match')}</div>
      </form>`}
    </div>`);
    const form = $('#pl-form', main);
    if (!form) return;
    ui.priSet($('#pl-pri', form), prefPrioritise(kind), P.hasOpen(filter0));
    const range = $('#pl-rounds', main), pathRoot = $('#pl-path', main), featRoot = $('#pl-feat', main);
    let want = prefRounds(kind); /* the number of rounds you asked for: a narrow choice can hold the game below it without forgetting it */
    const paths = () => ui.msel.values(pathRoot);
    const filter = () => P.cleanFilter(isPrompt ? { pathway: paths(), feature: ui.msel.values(featRoot) } : { pathway: paths() });
    const extra = () => ({ prioritise: ui.priOn($('#pl-pri', form)) });
    /* the choices as the game will use them: with the tick on, only what is not completed yet counts */
    const counted = (f) => Object.assign({}, f, extra());
    const label = (n) => { const t = roundsText(n); $('#pl-out', main).textContent = t; range.setAttribute('aria-valuetext', t); };
    /* the choices change what is on offer: the slider can't go past the number of matching scenarios, and the count says how many there are */
    const sync = () => {
      const f = filter();
      ui.priSync($('#pl-pri', form), P.hasOpen(f));
      const top = P.maxRounds(counted(f)), val = Math.min(want, top);
      range.max = String(top); range.value = String(val); range.disabled = top <= rd.min;
      ui.rangeFill(range); label(val);
      $('#pl-scale-max', main).textContent = roundsText(top);
      $('#pl-count', main).textContent = matchText(P.openPool(counted(f)).length);
      savePrefs(kind, want, f, extra());
    };
    range.addEventListener('input', () => { want = P.clampRounds(range.value, counted(filter())); label(want); savePrefs(kind, want, filter(), extra()); });
    form.addEventListener('change', (e) => {
      const t = e.target;
      /* the features on offer follow the pathways chosen (a feature stays ticked while its pathway does) and wait until one is */
      if (isPrompt && pathRoot.contains(t)) { const c = paths(); ui.msel.setOptions(featRoot, featOptions(c)); ui.msel.setDisabled(featRoot, !c.length); sync(); }
      else if (t && (t.closest('.msel') || t.id === 'pl-pri')) sync();
    });
    ui.rangeFill(range);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = filter(), n = P.clampRounds(range.value, counted(f));
      savePrefs(kind, want, f, extra());
      start(n, f, extra());
    });
  }

  function start(rounds, filter, extra) {
    const kind = lab.kind;
    lab.focus = Q().cleanFilter(filter || prefFilter(kind));
    lab.pri = extra && extra.prioritise === false ? false : prefPrioritise(kind);
    lab.run = Q().newRun(FD.store.profile(), rounds || prefRounds(kind), Object.assign({}, lab.focus, lab.pri ? {} : { prioritise: false }));
    persist();
    show();
    ui.scrollTop();
  }
  /* the x beside Resume game opens "Close this game" (see ui.ipButtons in js/94-view-modes.js); pressing that closes the game and the bar goes */
  ui.actions['pl-discard'] = () => {
    FD.store.clearActive(Q().key); lab.run = null; setup(lab.main);
    const h = lab.main.querySelector('h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  };
  ui.actions['pl-resume'] = () => { const r = Q().readRun(FD.store.profile()); if (!r) { setup(lab.main); return; } lab.run = r; lab.focus = Q().cleanFilter(r.focus); show(); ui.scrollTop(); };

  /* the round tracker (the same one every game of rounds and every pack shows): which round, and the points so far. A game of one round is a single puzzle, so it has none. */
  const tracker = (run) => (run.ids.length > 1 ? ui.roundTracker({ n: run.i + 1, total: run.ids.length, points: run.points }) : '');
  const updateMeter = (run) => ui.setRoundPoints(lab.main, run.points);

  /* a round */
  function show() {
    const kind = lab.kind, run = lab.run, scn = Q().byId[run.ids[run.i]], order = run.orders[run.i];
    lab.scn = scn;
    ui.holdRankUp(true); /* a rank-up waits until the game is over, or until you leave it */
    lab.main.innerHTML = flat(html`<div class="container play-wrap pl-wrap">
      ${head(kind, [K().name, focusOf(kind, run)])}${tracker(run)}
      <div id="pl-body"></div>
    </div>`);
    const last = run.i >= run.ids.length - 1;
    if (run.ids.length > 1) announce(`Round ${run.i + 1} of ${run.ids.length}.`);
    const pk = kind === 'prompt', it0 = run.done ? run.items[run.i] : null;
    const solved = it0 ? { tries: it0.tries, points: it0.points, solved: it0.solved !== false, exact: !!it0.exact, order: pk && run.picks ? run.picks[run.i] : null } : null;
    if (lab.ctl) lab.ctl.destroy();
    lab.ctl = mount($('#pl-body', lab.main), {
      kind, scn, order, wrong: run.wrong, solved, live: pk ? run.live : null,
      onWrong: (oi) => { run.wrong.push(oi); persist(); },
      onMove: (s) => { run.live = s.live.slice(); persist(); }, /* Prompt Pick: the order on screen is kept, so leaving and coming back finds it as it was */
      record: ({ tries, points, solved: ok, exact, picks }) => {
        /* the round counts the moment it is answered: points, XP and a line in your play history. A Scenario Match miss earns nothing; a Prompt Pick round earns what its order is worth. Either goes to Brush Up. */
        const won = ok !== false, item = { id: scn.id, tries, points: won || pk ? points : 0, solved: won, xp: 0 }; /* the XP is kept for the results, never shown during a round */
        if (pk) item.exact = !!exact;
        const out = FD.store.recordQuizRound(kind, item, featOf(scn), { mode: kind });
        item.xp = out.xp;
        run.items.push(item); run.points += item.points; run.done = true; if (pk) run.live = null;
        (run.picks = run.picks || [])[run.items.length - 1] = Array.isArray(picks) ? picks.slice() : null; /* for the answer review at the end: it is not part of the score, and goes when the game ends */
        persist(); updateMeter(run);
        return out;
      },
      finish: () => { updateMeter(run); return { buttons: html`<button class="btn btn-primary" type="button" data-action="pl-next" id="pl-next">${last ? 'See my results' : 'Next round'} ${FD.icon('right', { size: 18 })}</button>` }; }
    });
  }
  ui.actions['pl-next'] = () => {
    const run = lab.run; if (!run || !run.done) return;
    if (run.i >= run.ids.length - 1) { finish(); return; }
    run.i++; run.wrong = []; run.done = false; run.live = null;
    persist();
    show();
    ui.scrollTop();
  };

  /* One line of "worth remembering" at the end of a game: a Scenario Match round (the best fit and how it helps), a Prompt Pick round (the strongest prompt, ready to copy) or a Feature Hunt
     puzzle (what the feature does and why it helps). o.kindChip adds the game mode, for a game that mixes them (Free Play). Every one ends with an About button. */
  function recapItem(it, o = {}) {
    if (it.kind === 'hunt') {
      const f = FD.lib.byId[it.fid || it.id]; if (!f) return '';
      return html`<li class="pl-recap-item c-${catOf(f).color}"><div class="pl-recap-top">${featChip(f)}${o.kindChip ? ui.kindChip('hunt') : ''}</div>
            <p class="pl-recap-sit">${f.description}</p>
            <p class="pl-recap-how">${f.why}</p>
            <div class="pl-recap-foot"><button class="btn btn-ghost btn-sm" type="button" data-action="met-open" data-id="${f.id}">${FD.icon('book', { size: 16 })}About ${f.name}</button></div></li>`;
    }
    const P = FD.quiz(it.kind), scn = P && P.byId[it.id]; if (!scn) return '';
    const f = featOf(scn), cat = catOf(f);
    if (it.kind === 'match') return html`<li class="pl-recap-item c-${cat.color}"><div class="pl-recap-top">${featChip(f, scn.title)}${o.kindChip ? ui.kindChip('match') : ''}</div>
            <p class="pl-recap-sit">${scn.need}</p>
            <p class="pl-recap-how">${scn.text}</p>
            <div class="pl-recap-foot"><button class="btn btn-ghost btn-sm" type="button" data-action="met-open" data-id="${f.id}">${FD.icon('book', { size: 16 })}About ${f.name}</button></div></li>`;
    const best = scn.options[scn.bestIndex];
    return html`<li class="pl-recap-item c-${cat.color}"><div class="pl-recap-top"><span class="pl-recap-tags">${featTag(scn)}${o.kindChip ? ui.kindChip('prompt') : ''}</span><button class="btn btn-ghost btn-sm pl-recap-copy" type="button" data-action="copy-prompt" data-copy="${best.text}">${FD.icon('copy', { size: 16 })}Copy prompt</button></div>
            <p class="pl-recap-sit">${scn.situation}</p>
            <blockquote class="pl-recap-q">${best.text}</blockquote></li>`;
  }
  /* the section of those lines for a results page: items are { kind, id (or fid) } in the order played */
  function recapSection(items, o = {}) {
    const rows = items.map((it) => recapItem(it, o)).filter(Boolean);
    if (!rows.length) return '';
    return html`<section class="pl-recap" aria-labelledby="pl-recap-h">
        <h2 id="pl-recap-h">${o.title}</h2>
        <p class="met-help">${FD.icon('info', { size: 18 })}${o.help}</p>
        <ol class="pl-recap-list">${rows}</ol>
      </section>`;
  }

  /* the end of a game */
  function finish() {
    const kind = lab.kind, P = Q(), run = lab.run, items = run.items.slice(), focus = focusOf(kind, run);
    lab.focus = P.cleanFilter(run.focus); /* Play again keeps the same choices */
    /* a game saved by an older version gave no XP as it went: those rounds are counted now */
    items.forEach((it) => { if (it.xp == null) { const o = FD.store.recordQuizRound(kind, it, featOf(P.byId[it.id]), { mode: kind }); it.xp = o.xp; ui.celebrate(o); } });
    const out = FD.store.recordQuizGame(kind, items);
    const xp = items.reduce((a, it) => a + (it.xp || 0), 0) + out.bonusXp;
    FD.store.clearActive(P.key);
    lab.run = null;
    if (lab.ctl) { lab.ctl.destroy(); lab.ctl = null; }
    FD.fx.play('win'); FD.fx.confetti({ count: out.perfect ? 220 : 120 });
    ui.celebrate(out);
    const isPrompt = kind === 'prompt';
    /* every pick right first time (Prompt Pick: every order exactly right) is a perfect run, even in a game too short for the perfect-game bonus */
    const allFirst = out.perfect || (out.missed === 0 && out.firstTry === items.length), firstWords = isPrompt ? (items.length === 1 ? 'The perfect order.' : `All ${items.length} in exactly the right order.`) : (items.length === 1 ? 'Right on the first try.' : `All ${items.length} on the first try.`);
    const [title, lede] = allFirst ? [isPrompt ? 'Prompt pro!' : 'Perfect match!', isPrompt ? `${firstWords} Copilot would love your prompts.` : `${firstWords} You know exactly when to reach for each feature.`]
      : out.missed ? ['Good effort!', `${plural(out.missed, 'puzzle')} went to Brush Up, so you can try ${out.missed === 1 ? 'it' : 'them'} again from Packs whenever you like.`]
        : out.points >= P.maxPoints(items.length) * 0.6 ? ['Nicely done!', isPrompt ? 'You know a strong prompt when you see one. Look at what the weaker ones left out and you\u2019ll be unstoppable.' : 'Great instincts. Check the scenarios you needed a second look at and you\u2019ll be unstoppable.']
          : ['Good start!', isPrompt ? 'You solved every round, and now you know what to add to the weaker prompts: a goal, context, a source and expectations.' : 'You found every best fit, and you now know what a few more Copilot features are really for.'];
    const p = FD.store.profile(), rk = FD.scoring.rank(p.xp), st = isPrompt ? p.prompts : p.match;
    lab.main.innerHTML = flat(html`<div class="container hub"><section class="card speed-summary pl-summary" aria-labelledby="pl-done">
      <div class="ss-top">${FD.pip(out.perfect ? 'cheer' : 'hello', { size: 130 })}<div><p class="eyebrow">${[K().name + ' complete', focus, plural(items.length, 'round')].filter(Boolean).join(' \u00B7 ')}</p><h1 id="pl-done">${title}</h1><p class="lede">${lede}</p></div></div>
      <div class="ss-stats"><div><strong>${out.points}</strong><span>points</span></div><div><strong>${out.firstTry}/${items.length}</strong><span>${isPrompt ? 'perfect orders' : 'first-guess matches'}</span></div><div><strong>+${xp}</strong><span>XP earned</span></div><div><strong>${st.bestRun}</strong><span>best game${out.best ? ' (new!)' : ''}</span></div></div>
      ${out.bonusXp ? html`<div class="xp-row"><span class="chip">Perfect game bonus +${out.bonusXp} XP</span></div>` : ''}
      <div class="rank-row"><div><strong>${rk.rank.name}</strong><small class="muted">${rk.next ? ` \u00B7 ${rk.toNext} XP to ${rk.next.name}` : ' \u00B7 top rank!'}</small></div>${ui.rankBar(rk)}</div>
      ${reviewSection(items.map((it, i) => ({ kind, id: it.id, tries: it.tries, solved: it.solved, exact: it.exact, picks: (run.picks && run.picks[i]) || null })))}
      ${recapSection(items.map((it) => Object.assign({ kind }, it)), { title: K().recapTitle, help: isPrompt ? 'Here\u2019s the strongest prompt from each round. Copy one and try it in Copilot with your own details.' : 'Here\u2019s the feature that best matched each scenario and how it helps. Select About to learn more in the Feature Library.' })}
      <div class="btn-row"><button class="btn btn-primary" type="button" data-action="pl-again">${FD.icon('refresh', { size: 20 })}Play again</button><button class="btn btn-ghost" type="button" data-action="pl-setup">${FD.icon('sliders', { size: 20 })}Change settings</button><a class="btn btn-ghost" href="#/profile">${FD.icon('user', { size: 20 })}Your profile</a></div>
    </section></div>`);
    ui.scrollTop(); focusHead(lab.main);
    ui.holdRankUp(false); /* the game is over: a rank-up can pop up now */
  }
  ui.actions['pl-again'] = () => start(prefRounds(lab.kind), lab.focus, { prioritise: lab.pri });
  ui.actions['pl-setup'] = () => { setup(lab.main); ui.scrollTop(); };

  /* the two screens */
  const view = (kind, title) => ({
    title,
    render(main, ctx) {
      Object.assign(lab, { main, kind, run: null, scn: null, ctl: null });
      /* a link from a scenario or the Feature Library ("Practice prompting it") opens Prompt Pick already set to that feature */
      const ft = kind === 'prompt' && ctx && ctx.query && ctx.query.feature ? FD.lib.byId[ctx.query.feature] : null;
      if (ft && FD.prompts.features([ft.pathway]).some((x) => x.id === ft.id)) savePrefs('prompt', prefRounds('prompt'), { pathway: [ft.pathway], feature: [ft.id] }, { prioritise: prefPrioritise('prompt') });
      /* ...and a link from the Feature Library opens Scenario Match already set to that feature's learning pathway */
      const pw = kind === 'match' && ctx && ctx.query && ctx.query.pathway ? ctx.query.pathway : '';
      if (pw && FD.scenarios.pathways().includes(pw)) savePrefs('match', prefRounds('match'), { pathway: [pw] }, { prioritise: prefPrioritise('match') });
      setup(main);
      /* leaving keeps the game (it is saved after every pick) and lets a waiting rank-up pop up */
      return () => { if (lab.ctl) lab.ctl.destroy(); lab.ctl = null; lab.run = null; lab.scn = null; ui.holdRankUp(false); };
    }
  });
  FD.views.prompts = view('prompt', 'Prompt Pick');
  FD.views.match = view('match', 'Scenario Match');

})();
