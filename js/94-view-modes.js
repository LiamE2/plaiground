/* PLAIGROUND · the play modes' shared pieces (mode selector, headers, filters), Feature Hunt, Free Play and the old practice / challenge links.
   Feature Hunt is the hint-guessing game (Know it) and Free Play serves puzzles from any of the three game modes. Both are played in rounds (1 to 10, the player chooses):
   their setup screens are here, and the games themselves run in 94-view-rounds.js. Scenario Match and Prompt Pick are in 98-view-quiz.js, Packs in 98-view-packs.js. */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, flat, $, mount, attrs } = FD.u;
  const ui = FD.ui;
  const cfg = FD.config;

  /* the five ways in: Free Play (any game mode), the three game modes (Know it, Use it, Prompt it) and Packs */
  ui.modeNav = (active) => html`<nav class="seg" aria-label="Play modes">
    <a href="#/free"${attrs({ 'aria-current': active === 'free' ? 'page' : null })}>${FD.icon('shuffle', { size: 18 })}Free Play</a>
    <a href="#/hunt"${attrs({ 'aria-current': active === 'hunt' ? 'page' : null })}>${FD.icon('search', { size: 18 })}Feature Hunt</a>
    <a href="#/match"${attrs({ 'aria-current': active === 'match' ? 'page' : null })}>${FD.icon('puzzle', { size: 18 })}Scenario Match</a>
    <a href="#/prompts"${attrs({ 'aria-current': active === 'prompts' ? 'page' : null })}>${FD.icon('flask', { size: 18 })}Prompt Pick</a>
    <a href="#/packs"${attrs({ 'aria-current': active === 'packs' ? 'page' : null })}>${FD.icon('package', { size: 18 })}Packs</a>
  </nav>`;
  const seg = ui.modeNav;

  /* The header above the mode selector. All five headers sit in one grid cell and only the active one is visible,
     so the header is always as tall as the tallest and the mode selector never moves when you switch modes. */
  const MODE_HEADS = {
    free: ['Mix it up', 'Free Play', ui.MODE_TEXT.free],
    hunt: ['Know it', 'Feature Hunt', ui.MODE_TEXT.hunt],
    match: ['Use it', 'Scenario Match', ui.MODE_TEXT.match],
    prompts: ['Prompt it', 'Prompt Pick', ui.MODE_TEXT.prompts],
    packs: ['Go deeper', 'Packs', ui.MODE_TEXT.packs]
  };
  ui.modeHead = (active) => html`<header class="hub-head mode-head">${Object.keys(MODE_HEADS).map((k) => {
    const [eyebrow, title, lede] = MODE_HEADS[k], on = k === active;
    return html`<div class="mh${on ? ' is-on' : ''}"${attrs({ 'aria-hidden': on ? null : 'true' })}><p class="eyebrow">${eyebrow}</p>${on ? html`<h1>${title}</h1>` : html`<p class="mh-title">${title}</p>`}<p class="lede">${lede}</p></div>`;
  })}</header>`;

  /* a game mode as a small chip: its icon and name in its own colour (the results of a game of rounds, the Daily result, Feature Library) */
  ui.kindChip = (kind) => { const m = FD.puzzles.META[kind]; return m ? html`<span class="chip c-${m.color}">${FD.icon(m.icon, { size: 14 })}${m.name}</span>` : ''; };

  /* a new puzzle always starts with the question in view */
  ui.scrollTop = () => ui.scrollTo(0, FD.u.reduceMotion() ? 'auto' : 'smooth');

  /* which game modes a Free Play can pull puzzles from: three tick-pills, and at least one stays ticked */
  function kindPills(name, selected) {
    const on = FD.puzzles.kindsOf({ kinds: selected });
    return html`<div class="pill-radios">${FD.puzzles.KINDS.map((k) => html`<label class="pill-radio"><input type="checkbox" name="${name}" value="${k}"${attrs({ checked: on.includes(k) })}><span>${FD.icon(FD.puzzles.META[k].icon, { size: 16 })}${FD.puzzles.META[k].name}</span></label>`)}</div>`;
  }
  /* keeps one box ticked: ticking nothing is turned straight back */
  function keepOneKind(form, name) {
    form.addEventListener('change', (e) => {
      if (!e.target || e.target.name !== name) return;
      const boxes = Array.from(form.querySelectorAll(`input[name="${name}"]`));
      if (!boxes.some((b) => b.checked)) e.target.checked = true;
    });
  }
  const readKinds = (form, name) => Array.from(form.querySelectorAll(`input[name="${name}"]:checked`)).map((b) => b.value);
  /* the Learning pathway dropdown (it ticks any number of pathways): a game opens on the player's own pathway */
  const pathSpec = (id, selected) => FD.pathway.spec(id, selected);
  ui.kindPills = kindPills; ui.keepOneKind = keepOneKind; ui.readKinds = readKinds; ui.pathSpec = pathSpec;
  const plural = FD.u.plural;

  /* the "Only ... I haven't completed yet" tick box: when nothing the choices leave is still to complete there is nothing for it to hold back, so it is greyed out and cannot be changed (it shows unticked, and remembers what it was set to for when there is something to complete again) */
  ui.priSet = (input, want, has) => { if (!input) return; input.dataset.want = want ? '1' : '0'; ui.priSync(input, has); };
  ui.priSync = (input, has) => {
    if (!input) return;
    if (!has && !input.disabled) { input.dataset.want = input.checked ? '1' : '0'; input.checked = false; input.disabled = true; }
    else if (!has) input.checked = false;
    else if (input.disabled) { input.disabled = false; input.checked = input.dataset.want !== '0'; }
    const lab = input.closest('label'); if (lab) lab.classList.toggle('is-off', !has);
  };
  ui.priOn = (input) => (input.disabled ? input.dataset.want !== '0' : input.checked);
  /* the setup screens of the two games of rounds */
  const roundsText = (n) => plural(n, 'round');
  /* the Rounds slider: 1 to 10, and never more than the number of puzzles the choices leave */
  const roundsField = (id, mode, top, value) => {
    const rd = FD.rounds.limits(mode);
    return html`<div class="field slider-field">
      <label for="${id}-rounds">Rounds <output id="${id}-out" for="${id}-rounds">${roundsText(value)}</output></label>
      <input id="${id}-rounds" class="range" type="range" min="${rd.min}" max="${top}" step="1" value="${value}" aria-valuetext="${roundsText(value)}"${attrs({ disabled: top <= rd.min })}>
      <div class="range-scale" aria-hidden="true"><span>${roundsText(rd.min)}</span><span id="${id}-scale-max">${roundsText(top)}</span></div>
    </div>`;
  };
  /* keeps the slider in step with the choices (it can't go past the puzzles on offer, and it remembers the number that was asked for) */
  function syncRounds(main, id, mode, filters, want) {
    const range = $('#' + id + '-rounds', main), top = FD.rounds.maxRounds(mode, filters), val = Math.min(want, top), t = roundsText(val);
    range.max = String(top); range.value = String(val); range.disabled = top <= FD.rounds.limits(mode).min;
    ui.rangeFill(range);
    $('#' + id + '-out', main).textContent = t; range.setAttribute('aria-valuetext', t);
    $('#' + id + '-scale-max', main).textContent = roundsText(top);
  }
  /* a game that is waiting: where it got to, with the way to carry on or let it go */
  function waitingCard(mode, run) {
    const M = FD.rounds.MODES[mode], g = run.game, q = run.q;
    const line = run.total > 1
      ? (run.done && run.i >= run.total - 1
        ? html`All ${run.total} rounds played \u00B7 ${plural(FD.rounds.solvedOf(run), 'puzzle')} solved \u00B7 ${plural(FD.rounds.pointsOf(run), 'point')}, and the results are waiting`
        : html`Round <strong>${run.done ? run.i + 2 : run.i + 1}</strong> of ${run.total} \u00B7 ${plural(FD.rounds.solvedOf(run), 'puzzle')} solved \u00B7 ${plural(FD.rounds.pointsOf(run), 'point')} so far`)
      : g ? html`Hint <strong>${Math.min(g.guesses.length + 1, cfg.maxAttempts)}</strong> of ${cfg.maxAttempts} \u00B7 ${plural(g.guesses.length, 'guess', 'guesses')} so far, waiting just as you left it`
        : q ? html`${q.wrong.length ? plural(q.wrong.length, 'weaker guess', 'weaker guesses') + ' so far' : 'Not answered yet'}, waiting just as you left it`
          : html`A puzzle, waiting for you`;
    return html`<section class="card in-progress" aria-labelledby="ip-h">
      <div class="ip-pip" aria-hidden="true">${FD.pip('think', { size: 52 })}</div>
      <div class="ip-body">
        <h2 id="ip-h">You have a ${M.name} game in progress</h2>
        <p>${line}</p>
      </div>
      <div class="ip-actions">${ipButtons(`${mode}-resume`, `${mode}-discard`)}</div></section>`;
  }
  /* Resume game and the x beside it (shared with Scenario Match and Prompt Pick). Pressing the x does not open a popup: Resume game shrinks to just its play button and the x grows into "Close this game",
     both at the same moment. The pair is held at one fixed width (measured with the animation off) so nothing beside them moves or wraps. Pressing the play button (or Escape) animates it back to Resume game;
     pressing "Close this game" closes the game and the bar goes. Clicking elsewhere leaves it as it is, so it never flips back just before a page changes. */
  const ipButtons = (resume, discard) => html`<button class="btn btn-primary ip-go" type="button" data-action="${resume}" data-resume="${resume}" aria-label="Resume game">${FD.icon('play', { size: 20 })}<span class="ip-go-t">Resume game</span></button>
    <button class="ip-close" type="button" data-action="ip-ask" data-discard="${discard}" aria-label="Close the game in progress" aria-expanded="false">${FD.icon('x', { size: 18 })}<span class="ip-close-t">Close this game</span></button>`;
  ui.ipButtons = ipButtons;
  let ipOpen = null;
  function ipReset() {
    if (!ipOpen) return;
    const c = ipOpen; ipOpen = null;
    document.removeEventListener('keydown', ipKey, true);
    if (!c.isConnected) return;
    c.classList.remove('is-closing');
    const b = c.querySelector('.ip-close'), g = c.querySelector('.ip-go');
    if (b) { b.dataset.action = 'ip-ask'; b.setAttribute('aria-label', 'Close the game in progress'); b.setAttribute('aria-expanded', 'false'); }
    if (g) { g.dataset.action = g.dataset.resume; g.setAttribute('aria-label', 'Resume game'); }
  }
  function ipKey(e) { if (e.key === 'Escape' && ipOpen) { e.preventDefault(); e.stopPropagation(); const b = ipOpen.querySelector('.ip-close'); ipReset(); if (b) b.focus(); } }
  ui.actions['ip-ask'] = (btn) => {
    const c = btn.closest('.in-progress'); if (!c) return;
    ipReset(); ipOpen = c;
    const g = c.querySelector('.ip-go'), grp = c.querySelector('.ip-actions'), gt = c.querySelector('.ip-go-t'), ct = c.querySelector('.ip-close-t');
    if (grp && gt && ct) {
      /* measure both states with the animation off, then hold the group at the wider one and give each label its exact width to slide between */
      c.classList.add('ip-measure'); grp.style.width = '';
      const w1 = grp.offsetWidth; c.classList.add('is-closing'); const w2 = grp.offsetWidth; c.classList.remove('is-closing');
      c.style.setProperty('--go-w', gt.scrollWidth + 'px'); c.style.setProperty('--close-w', ct.scrollWidth + 'px');
      if (window.matchMedia('(min-width: 561px)').matches) grp.style.width = Math.ceil(Math.max(w1, w2)) + 'px';
      void grp.offsetWidth; c.classList.remove('ip-measure'); void grp.offsetWidth;
    }
    c.classList.add('is-closing');
    btn.dataset.action = btn.dataset.discard; btn.setAttribute('aria-label', 'Close this game'); btn.setAttribute('aria-expanded', 'true');
    if (g) { g.dataset.action = 'ip-back'; g.setAttribute('aria-label', 'Keep this game'); }
    document.addEventListener('keydown', ipKey, true);
  };
  ui.actions['ip-back'] = (btn) => { ipReset(); btn.focus(); };

  /* ======================================================================== FEATURE HUNT
     Five sneaky hints about one Copilot feature. Choose your learning pathways (or let Pip surprise you) and how many rounds, guess, learn. */
  const hunt = { filters: null, ctl: null, main: null };

  function loadHuntFilters() {
    const saved = (FD.store.state.meta && FD.store.state.meta.hunt) || {};
    return { pathway: FD.pathway.start(saved.pathway), prioritise: saved.prioritise !== false, rounds: FD.rounds.clamp('hunt', saved.rounds) };
  }
  function saveHuntFilters(f) { FD.store.state.meta.hunt = { pathway: f.pathway, prioritise: f.prioritise, rounds: f.rounds }; FD.store.save(); }
  const featuresText = (n) => `${n} ${n === 1 ? 'feature matches' : 'features match'} right now.`;
  const huntChoices = (f) => ({ pathway: f.pathway, prioritise: f.prioritise });

  function huntSetup(main) {
    const f = hunt.filters, waiting = FD.rounds.read('hunt');
    FD.howto.first('hunt');
    const count = FD.freeplay.pool(f).length, top0 = FD.rounds.maxRounds('hunt', f), rounds0 = Math.min(f.rounds, top0);
    main.innerHTML = flat(html`<div class="container hub">
      ${ui.modeHead('hunt')}
      ${seg('hunt')}
      ${waiting ? waitingCard('hunt', waiting) : ''}
      <form class="card setup" id="hunt-form">
        ${ui.msel.html(pathSpec('h-path', f.pathway))}
        ${roundsField('h', 'hunt', top0, rounds0)}
        <label class="check"><input type="checkbox" id="h-pri"${attrs({ checked: f.prioritise })}><span>Only features I haven\u2019t solved yet</span></label>
        <p class="sr-only" id="h-count" aria-live="polite">${featuresText(count)}</p>
        <div class="btn-row"><button class="btn btn-primary" type="submit">${FD.icon('search', { size: 20 })}Start Feature Hunt</button>${FD.howto.button('hunt')}</div>
      </form>
    </div>`);
    const form = $('#hunt-form', main), range = $('#h-rounds', main);
    ui.priSet($('#h-pri', form), f.prioritise, FD.freeplay.hasOpen({ pathway: f.pathway }));
    let want = f.rounds; /* the number of rounds asked for: a narrow choice can hold the game below it without forgetting it */
    ui.rangeFill(range);
    const read = () => {
      const pathway = ui.msel.values($('#h-path', form));
      ui.priSync($('#h-pri', form), FD.freeplay.hasOpen({ pathway }));
      hunt.filters = { pathway, prioritise: ui.priOn($('#h-pri', form)), rounds: want };
      syncRounds(main, 'h', 'hunt', hunt.filters, want);
      $('#h-count', main).textContent = featuresText(FD.freeplay.pool(hunt.filters).length);
      saveHuntFilters(hunt.filters);
    };
    range.addEventListener('input', () => { want = FD.rounds.clamp('hunt', range.value, hunt.filters); read(); });
    form.addEventListener('change', (e) => { if (e.target !== range) read(); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); read();
      if (!FD.freeplay.pool(hunt.filters).length) { ui.toast('No features match those filters. Try widening them a little.', { icon: 'x' }); return; }
      FD.rounds.start('hunt', FD.rounds.clamp('hunt', want, hunt.filters), huntChoices(hunt.filters));
    });
  }
  ui.actions['hunt-resume'] = () => { if (!FD.rounds.resume('hunt')) huntSetup(hunt.main); };
  ui.actions['hunt-discard'] = () => { ipReset(); FD.rounds.discard('hunt'); huntSetup(hunt.main); const h = hunt.main.querySelector('h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } };

  FD.views.hunt = {
    title: 'Feature Hunt',
    render(main, ctx) {
      hunt.main = main; hunt.filters = loadHuntFilters();
      FD.rounds.attach('hunt', main, () => huntSetup(main));
      if (ctx.query.start) FD.rounds.start('hunt', FD.rounds.clamp('hunt', hunt.filters.rounds, hunt.filters), huntChoices(hunt.filters)) || huntSetup(main); else huntSetup(main);
      return () => FD.rounds.detach();
    }
  };

  /* direct play of one feature (a deep link, or a friend challenge link from an earlier version): a single hunt that is not kept */
  const unb64 = (s) => { try { return decodeURIComponent(escape(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')))); } catch (e) { return ''; } };
  function huntPlay(game, extra) {
    if (hunt.ctl) hunt.ctl.destroy();
    hunt.main.innerHTML = '<div class="container play-wrap" id="play-root"></div>';
    hunt.ctl = FD.play.mount($('#play-root', hunt.main), game, { mode: 'hunt', title: extra.title, actions: extra.actions });
    ui.scrollTop();
  }
  function fixedView(kind) {
    return {
      title: kind === 'challenge' ? 'Friend challenge' : 'Practice',
      render(main, ctx) {
        hunt.main = main;
        const id = kind === 'challenge' ? (unb64(ctx.params.code).startsWith('fd:') ? unb64(ctx.params.code).slice(3) : '') : ctx.params.id;
        const f = FD.lib.byId[id];
        if (!f || !FD.access.featureOk(f)) { ui.toast(f ? 'That feature is hidden because you said you can\u2019t use it. Try Free Play instead!' : 'Hmm, I couldn\u2019t find that feature. Try Free Play instead!', { icon: 'x' }); ui.go('/free'); return; }
        const actions = kind === 'challenge'
          ? [{ label: 'Play today\u2019s challenge', href: '#/daily', icon: 'calendar', cls: 'btn-primary' }, { label: 'Free Play', href: '#/free', icon: 'shuffle' }]
          : [{ label: 'Free Play', href: '#/free', icon: 'shuffle', cls: 'btn-primary' }, { label: 'Feature Library', href: '#/library', icon: 'book' }];
        huntPlay(new FD.Game(f, { mode: 'hunt' }), { title: kind === 'challenge' ? 'A friend challenged you!' : 'Practice round', actions });
        return () => { if (hunt.ctl) hunt.ctl.destroy(); hunt.ctl = null; };
      }
    };
  }
  FD.views.play = fixedView('practice');
  FD.views.challenge = fixedView('challenge');

  /* ======================================================================== FREE PLAY
     Puzzles from any game mode (or just the ones you tick): a Feature Hunt puzzle, a Scenario Match question or a Prompt Pick question, in as many rounds as you choose. A game
     left unfinished is kept. */
  const free = { filters: null, main: null };

  function loadFreeFilters() {
    const saved = (FD.store.state.meta && FD.store.state.meta.free) || {};
    return { kinds: FD.puzzles.kindsOf({ kinds: saved.kinds }), pathway: FD.pathway.start(saved.pathway), prioritise: saved.prioritise !== false, rounds: FD.rounds.clamp('free', saved.rounds) };
  }
  function saveFreeFilters(f) { FD.store.state.meta.free = { kinds: f.kinds, pathway: f.pathway, prioritise: f.prioritise, rounds: f.rounds }; FD.store.save(); }
  const matchesText = (n) => `${n} ${n === 1 ? 'puzzle matches' : 'puzzles match'} right now.`;
  const freeChoices = (f) => ({ kinds: f.kinds, pathway: f.pathway, prioritise: f.prioritise });

  function freeSetup(main) {
    const f = free.filters, waiting = FD.rounds.read('free');
    FD.howto.first('free');
    const count = FD.puzzles.count(f), top0 = FD.rounds.maxRounds('free', f), rounds0 = Math.min(f.rounds, top0);
    main.innerHTML = flat(html`<div class="container hub">
      ${ui.modeHead('free')}
      ${seg('free')}
      ${waiting ? waitingCard('free', waiting) : ''}
      <form class="card setup" id="free-form">
        <fieldset class="field"><legend>Game modes</legend>${kindPills('kinds', f.kinds)}</fieldset>
        ${ui.msel.html(pathSpec('f-path', f.pathway))}
        ${roundsField('f', 'free', top0, rounds0)}
        <label class="check"><input type="checkbox" id="f-pri"${attrs({ checked: f.prioritise })}><span>Only puzzles I haven\u2019t completed yet</span></label>
        <p class="sr-only" id="f-count" aria-live="polite">${matchesText(count)}</p>
        <div class="btn-row"><button class="btn btn-primary" type="submit" id="f-go">${FD.icon('shuffle', { size: 20 })}Surprise me</button>${FD.howto.button('free')}</div>
      </form>
    </div>`);
    const form = $('#free-form', main), range = $('#f-rounds', main);
    ui.priSet($('#f-pri', form), f.prioritise, FD.puzzles.hasOpen({ kinds: f.kinds, pathway: f.pathway }));
    let want = f.rounds; /* the number of rounds asked for: a narrow choice can hold the game below it without forgetting it */
    keepOneKind(form, 'kinds');
    ui.rangeFill(range);
    const read = () => {
      const kinds = readKinds(form, 'kinds'), pathway = ui.msel.values($('#f-path', form));
      ui.priSync($('#f-pri', form), FD.puzzles.hasOpen({ kinds, pathway }));
      free.filters = { kinds, pathway, prioritise: ui.priOn($('#f-pri', form)), rounds: want };
      syncRounds(main, 'f', 'free', free.filters, want);
      $('#f-count', main).textContent = matchesText(FD.puzzles.count(free.filters));
      saveFreeFilters(free.filters);
    };
    range.addEventListener('input', () => { want = FD.rounds.clamp('free', range.value, free.filters); read(); });
    form.addEventListener('change', (e) => { if (e.target !== range) read(); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); read();
      if (!FD.puzzles.count(free.filters)) { ui.toast('Nothing matches those choices. Try another learning pathway or more game modes.', { icon: 'x' }); return; }
      FD.rounds.start('free', FD.rounds.clamp('free', want, free.filters), freeChoices(free.filters));
    });
  }
  ui.actions['free-resume'] = () => { if (!FD.rounds.resume('free')) freeSetup(free.main); };
  ui.actions['free-discard'] = () => { ipReset(); FD.rounds.discard('free'); freeSetup(free.main); const h = free.main.querySelector('h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } };

  FD.views.free = {
    title: 'Free Play',
    render(main, ctx) {
      free.main = main; free.filters = loadFreeFilters();
      FD.rounds.attach('free', main, () => freeSetup(main));
      /* links from the old Packs & themes screen now live in Packs */
      if (ctx.query.pack) { ui.go('/pack/' + encodeURIComponent(ctx.query.pack)); return; }
      if (ctx.query.tag) { const t = (FD.lib.themes || []).find((x) => x.tag && x.tag === ctx.query.tag); ui.go(t ? '/pack/' + encodeURIComponent('spot-' + t.id) : '/packs'); return; }
      if (ctx.query.start) FD.rounds.start('free', FD.rounds.clamp('free', free.filters.rounds, free.filters), freeChoices(free.filters)) || freeSetup(main); else freeSetup(main);
      return () => FD.rounds.detach();
    }
  };
})();
