/* PLAIGROUND · Packs: themed sets of puzzles.
   A pack mixes all three game modes: Feature Hunt puzzles ("Which Copilot feature am I?", five hints), Scenario Match questions (a work scenario, pick the feature
   that fits) and Prompt Pick questions (a scenario and four prompts to put in order, strongest first). Monthly spotlights and the packs made for you each have their own progress: a puzzle that is done (in the pack, or anywhere else in the game)
   is not offered again until you finish the pack. */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, flat, $, announce } = FD.u;
  const ui = FD.ui;

  const spotId = (t) => 'spot-' + t.id;
  const monthName = (m) => new Date(Date.UTC(2026, m - 1, 1)).toLocaleDateString('en-AU', { month: 'long', timeZone: 'UTC' });

  /* A pack's progress lists what has been played in it (a puzzle done anywhere else counts too: see FD.store.packProgress). A Feature Hunt puzzle is saved as its feature's id (as it always was); a Scenario Match question as 'match:<scenario id>'
     and a Prompt Pick question as 'prompt:<scenario id>'. An item's kind is 'feature' (a Feature Hunt puzzle), 'match' or 'prompt'. */
  const QK = { match: 'match:', prompt: 'prompt:' };
  const QUIZ_KINDS = ['match', 'prompt'];

  /* What a pack (or a monthly spotlight) holds: a Feature Hunt puzzle for each of its features, then, for each of those features, one Scenario Match question (its first
     scenario) and every Prompt Pick question about it. So a pack that holds the Copilot in Excel puzzle also holds an Excel scenario and the Excel prompts.
     A pack or spotlight can ADD questions of its own with "scenarios" in data/features.json: a list of scenario ids, from data/scenarios.json or data/prompts.json. A monthly spotlight's `features` are the features that were
     new that month, and its `scenarios` the questions that exist because of that month's updates to older features (an empty list adds nothing). */
  function content(def, features) {
    const items = features.map((f) => ({ key: f.id, kind: 'feature', id: f.id }));
    const have = new Set(features.map((f) => f.id)), M = FD.scenarios, P = FD.prompts, keys = new Set(items.map((i) => i.key));
    const ready = (e) => !!e && e.ready;
    /* a question about a feature the player cannot use (see js/21-access.js) is left out of the pack */
    const add = (kind, s) => {
      if ((s.feature && !FD.access.featureOk(s.feature)) || keys.has(QK[kind] + s.id)) return;
      keys.add(QK[kind] + s.id);
      items.push({ key: QK[kind] + s.id, kind, id: s.id, feature: s.feature && have.has(s.feature) ? s.feature : '' });
    };
    if (ready(M)) features.forEach((f) => { const s = M.scenarios.find((x) => x.feature === f.id); if (s) add('match', s); });
    if (ready(P)) P.scenarios.filter((s) => s.feature && have.has(s.feature)).forEach((s) => add('prompt', s));
    if (Array.isArray(def.scenarios)) {
      def.scenarios.map(String).forEach((id) => {
        if (ready(M) && M.byId[id]) add('match', M.byId[id]); else if (ready(P) && P.byId[id]) add('prompt', P.byId[id]);
      });
    }
    return items;
  }
  const build = (pk) => {
    pk.ids = pk.items.map((i) => i.key);
    pk.nFeatures = pk.items.filter((i) => i.kind === 'feature').length;
    pk.nMatch = pk.items.filter((i) => i.kind === 'match').length;
    pk.nPrompts = pk.items.filter((i) => i.kind === 'prompt').length;
    return pk;
  };
  /* what a pack is made of, in the order of the game modes: "12 Feature Hunt", "12 Scenario Match", "22 Prompt Pick" */
  const mixParts = (pk) => [pk.nFeatures ? `${pk.nFeatures} Feature Hunt` : '', pk.nMatch ? `${pk.nMatch} Scenario Match` : '', pk.nPrompts ? `${pk.nPrompts} Prompt Pick` : ''].filter(Boolean);

  function allPacks() {
    const lib = FD.lib;
    const spots = (lib.themes || []).slice().sort((a, b) => a.year - b.year || a.month - b.month).map((t) => build({ id: spotId(t), kind: 'spot', name: t.title, blurb: t.blurb, color: t.color || 'blue', icon: 'sparkle', month: t.month, year: t.year, items: content(t, FD.data.themeFeatures(t)) }));
    return { spots };
  }
  /* The buttons of a pack. A monthly spotlight with no puzzle (only updates) has View; once it is finished it has Replay and View; once it has been opened it has Play and View; before that just Play.
     A pack made for you has Play. View opens the month's updates (the read-up page), or a finished pack's complete screen. Play asks "Play remaining or Play all?" first for a spotlight that has been opened
     before and has some puzzles done, and for a pack made for you that has some puzzles done (opened or not). Every one is the same size, a white button. */
  function packActions(pk, pr, o = {}) {
    if (!pk.ids.length) return o.upd ? ['view'] : [];
    if (pr.complete) return ['replay', 'view'];
    if (pk.kind === 'spot' && pr.opened) return ['play', 'view'];
    return ['play'];
  }
  const viewHref = (pk, pr) => '#/pack/' + encodeURIComponent(pk.id) + (pk.ids.length && !pr.complete ? '?read=1' : '');
  const BTN = { play: ['play', 'Play'], view: ['eye', 'View'], replay: ['refresh', 'Replay'] };
  function actionBtn(pk, pr, kind, cls, size) {
    const [icon, label] = BTN[kind], ic = FD.icon(icon, { size }), name = `${label} ${pk.name}`;
    if (kind === 'view') return html`<a class="${cls}" href="${viewHref(pk, pr)}" aria-label="${name}">${ic}${label}</a>`;
    return html`<button class="${cls}" type="button" data-action="${kind === 'replay' ? 'pack-restart' : 'pack-play'}" data-id="${pk.id}" aria-label="${name}">${ic}${label}</button>`;
  }
  /* this month's spotlight as a Home card: built like the Ways to play cards (a solid colour card with a white circle badge and a decorative circle), not like the row in Packs.
     Only its white pills are clickable: the pack's own buttons (the same as its row in Packs) and Browse all packs. The card itself is not a link. */
  function spotCard(pk, thisMonth) {
    const pr = FD.store.packProgress(pk.id, pk.ids), empty = !pk.ids.length, mon = monthName(pk.month);
    return html`<article class="spot-card c-${pk.color}" aria-labelledby="hs-t">
      <span class="spot-ic" aria-hidden="true"><strong>${mon.slice(0, 3)}</strong></span>
      <div class="spot-body">
        ${thisMonth ? '' : html`<p class="mode-kick">${mon} ${pk.year}</p>`}
        <h3 id="hs-t">${pk.name}</h3>
        <p class="spot-blurb">${pk.blurb}</p>
        ${empty ? '' : html`<div class="spot-prog"><div class="spot-bar" role="progressbar" aria-label="${pk.name} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pr.pct}"><span style="width:${pr.pct}%"></span></div>
          ${pr.complete && thisMonth ? html`<p class="spot-more">More updates may still be added this month.</p>` : ''}</div>`}
      </div>
      <div class="spot-actions">${packActions(pk, pr, { upd: hasNews(monthKey(pk)) }).map((k) => actionBtn(pk, pr, k, 'spot-btn', 16))}
        <a class="spot-btn" href="#/packs">${FD.icon('package', { size: 16 })}Browse all packs</a></div>
    </article>`;
  }
  /* this month's spotlight for the Home screen: the current month's if it has puzzles or updates, or the latest one so far that does (never one that is still to come, and never one that is only Coming soon). Nothing at all when there is none. */
  function homeSpot() {
    const now = new Date(), y = now.getFullYear(), m = now.getMonth() + 1, spots = visibleSpots().filter((s) => s.ids.length || hasNews(monthKey(s)));
    const pk = spots.find((s) => s.year === y && s.month === m) || spots.slice().pop();
    return pk ? spotCard(pk, pk.year === y && pk.month === m) : null;
  }  /* Brush Up is a pack made for you: the puzzles you missed, from all three game modes (see FD.scoring.lookItems): a Feature Hunt you missed, or a Scenario Match
     question you missed in three picks, or a Prompt Pick question you did not solve (the strongest prompt not first, or more than 2 prompts out of place). It is not progress based like the others: every time you play it, it plays whatever you have missed at that moment.
     While a run is on, its list is frozen as a queue so each puzzle is played once. It only shows up in Packs when there is something in it. */
  const REVIEW = 'review';
  /* a queue key back into a pack item: a feature's id is a Feature Hunt puzzle, 'match:<id>' and 'prompt:<id>' are questions */
  function reviewItem(key) {
    const kind = key.startsWith(QK.match) ? 'match' : key.startsWith(QK.prompt) ? 'prompt' : 'feature';
    if (kind === 'feature') return FD.access.featureOk(key) ? { key, kind, id: key } : null;
    const id = key.slice(QK[kind].length), s = FD.quiz(kind).byId[id];
    return s && FD.access.featureOk(s.feature) ? { key, kind, id, feature: s.feature } : null;
  }
  function reviewPack() {
    const p = FD.store.profile(), e = p.packs[REVIEW];
    const live = FD.scoring.lookItems(p, FD.lib).map((it) => it.key);
    const queue = e && Array.isArray(e.queue) ? e.queue : [];
    return build({ id: REVIEW, kind: 'review', name: 'Brush Up', blurb: 'Puzzles you missed. Get one right and it comes off your list.', color: 'orange', icon: 'refresh', items: queue.map(reviewItem).filter(Boolean), live });
  }
  /* The packs made for you from the Knowledge Check-in (see js/67-assess.js): a few of them, each a set of puzzles in a set order, with progress like any other pack. Without a
     knowledge check there are none. They are made again from the saved check-in whenever they are needed, and always come out the same. */
  const MINE = 'mfy-';
  function minePacks() {
    const a = FD.store.profile().assessment;
    /* the puzzles about a feature the player cannot use are left out of a pack made for them */
    const okItem = (it) => { if (it.kind === 'feature') return FD.access.featureOk(it.id); const s = FD.quiz(it.kind).byId[it.id]; return !s || !s.feature || FD.access.featureOk(s.feature); };
    return a && FD.assess ? FD.assess.packs(a).map((d) => build(Object.assign({ kind: 'mine' }, d, { items: (d.items || []).filter(okItem) }))) : [];
  }
  const findPack = (id) => {
    if (id === REVIEW) return reviewPack();
    if (String(id).startsWith(MINE)) return minePacks().find((p) => p.id === id) || null;
    return allPacks().spots.find((p) => p.id === id) || null;
  };
  /* the packs from the knowledge check that are still to play: one that has been finished comes off the Made for you list (it can still be opened, to see its complete screen) */
  const minePacksOpen = () => minePacks().filter((pk) => !FD.store.packProgress(pk.id, pk.ids).complete);
  FD.packs = { all: allPacks, find: findPack, mixParts, mine: minePacks, mineOpen: minePacksOpen, homeSpot: () => homeSpot() };

  /* The monthly spotlights the player can see: a month that has puzzles, or Microsoft updates, or is this month (which says Coming soon until it has either). A month still to come is never shown, and neither is a
     past month with nothing in it. The year toggle only moves between years that have one. */
  const monthKey = (pk) => `${pk.year}-${String(pk.month).padStart(2, '0')}`;
  const monthNews = (pk) => { const d = FD.changelog && FD.changelog.data; return d ? (d.microsoft || []).concat(d.microsoftEarlier || []).filter((it) => it.month === monthKey(pk) && FD.changelog.relevant(it)) : []; };
  const hasNews = (m) => { const c = FD.changelog && FD.changelog.data; return !!c && (c.microsoft || []).concat(c.microsoftEarlier || []).some((it) => it.month === m && FD.changelog.relevant(it)); };
  function visibleSpots() {
    const now = new Date(), cur = now.getFullYear() * 12 + now.getMonth() + 1;
    return allPacks().spots.filter((p) => { const at = p.year * 12 + p.month; return at <= cur && (p.ids.length > 0 || at === cur || hasNews(monthKey(p))); });
  }
  const spotYears = () => Array.from(new Set(visibleSpots().map((s) => s.year))).sort((a, b) => a - b);
  let spotYear = 0;
  function currentSpotYear() {
    const ys = spotYears(), now = new Date().getFullYear();
    if (ys.includes(spotYear)) return spotYear;
    return ys.includes(now) ? now : (ys.filter((y) => y <= now).pop() || ys[0] || now);
  }

  /* the buttons of a pack's row (see packActions above); a spotlight with nothing at all yet (the current month) says Coming soon */
  function packButtons(pk, pr, o = {}) {
    const acts = packActions(pk, pr, o);
    return acts.length ? html`${acts.map((k) => actionBtn(pk, pr, k, 'btn btn-dark btn-sm', 16))}` : html`<span class="muted small">Coming soon</span>`;
  }  /* the progress bar, how many are completed (played here, or done anywhere else), and what the pack is made of */
  const progressBar = (pk, pr) => html`<div class="pk-prog">${ui.bar(pr.pct, 'green', `${pk.name} progress`)}<div class="pk-meta"><span class="pk-n">${pr.count} of ${pr.total} completed</span><span class="pk-mixtext">${mixParts(pk).join(' + ')}</span></div></div>`;

  /* does What's New list any Microsoft updates for this month ("2026-06")? Then its Home card gets a link to read them. */

  /* a monthly spotlight: one long row for the month. Once every puzzle in it is done the row drops its progress bar, count and puzzle types and reads like a month that is only updates: the month, the name, the description and the buttons. */
  function spotRow(pk, thisMonth) {
    const pr = FD.store.packProgress(pk.id, pk.ids), empty = !pk.ids.length, done = !empty && pr.complete;
    return html`<li><article class="sp-row c-${pk.color} ${thisMonth ? 'is-now' : ''}${done ? ' is-done' : ''}" aria-labelledby="pk-${pk.id}">
      <span class="sp-month">${monthName(pk.month)}</span>
      <div class="sp-body">
        <div class="sp-title"><h3 id="pk-${pk.id}">${pk.name}${thisMonth ? html` <span class="chip chip-solid c-green">This month</span>` : ''}</h3></div>
        <p>${pk.blurb}</p>
        ${empty || done ? '' : progressBar(pk, pr)}
      </div>
      <div class="sp-actions">${packButtons(pk, pr, { upd: hasNews(monthKey(pk)) })}</div>
    </article></li>`;
  }
  /* Brush Up: a row made for you, built exactly like every other pack (icon, name, why, progress bar, what it is made of and a Play button). It is the one pack that
     does not follow what you have done elsewhere: it is only what is on your list right now, so its bar starts empty, and playing it always starts a fresh run of that list.
     With nothing on the list there is no row at all (see FD.views.packs). */
  function reviewRow() {
    const pk = reviewPack(), left = pk.live.length;
    /* what is on the list, in the same words every other pack uses: "3 Feature Hunt + 2 Scenario Match + 1 Prompt Pick" */
    const list = { name: pk.name, nFeatures: pk.live.filter((k) => !k.startsWith(QK.match) && !k.startsWith(QK.prompt)).length, nMatch: pk.live.filter((k) => k.startsWith(QK.match)).length, nPrompts: pk.live.filter((k) => k.startsWith(QK.prompt)).length };
    return html`<li><article class="rv-row c-orange" aria-labelledby="pk-review">
      <span class="rv-ic" aria-hidden="true">${FD.icon('refresh', { size: 24 })}</span>
      <div class="sp-body">
        <h3 id="pk-review">${pk.name}</h3>
        <p>${pk.blurb}</p>
        ${progressBar(list, { count: 0, total: left, pct: 0 })}
      </div>
      <div class="sp-actions"><a class="btn btn-dark btn-sm" href="#/pack/${REVIEW}" aria-label="Play ${pk.name}">${FD.icon('play', { size: 16 })}Play</a></div>
    </article></li>`;
  }
  /* a pack made for you: a row with its progress, like the others, and a Play button (which asks Play remaining or Play all when some of it is done) */
  function mineRow(pk) {
    const pr = FD.store.packProgress(pk.id, pk.ids);
    return html`<li><article class="rv-row c-${pk.color}" aria-labelledby="pk-${pk.id}">
      <span class="rv-ic" aria-hidden="true">${FD.icon(pk.icon, { size: 24 })}</span>
      <div class="sp-body">
        <h3 id="pk-${pk.id}">${pk.name}</h3>
        <p>${pk.blurb}</p>
        ${progressBar(pk, pr)}
      </div>
      <div class="sp-actions">${packButtons(pk, pr)}</div>
    </article></li>`;
  }
  const stepOk = (dir) => { const ys = spotYears(), i = ys.indexOf(currentSpotYear()); return dir < 0 ? i > 0 : i >= 0 && i < ys.length - 1; };
  function yearStepper() {
    const btn = (dir, label, icon) => html`<button class="yr-btn" type="button" data-action="spot-year" data-dir="${dir}" aria-label="${label}"${FD.u.attrs({ 'aria-disabled': stepOk(dir) ? null : 'true' })}>${FD.icon(icon, { size: 20 })}</button>`;
    return html`<div class="yr" role="group" aria-label="Spotlight year">${btn(-1, 'Previous year', 'left')}<strong class="yr-n" id="yr-n" aria-live="polite">${currentSpotYear()}</strong>${btn(1, 'Next year', 'right')}</div>`;
  }
  function spotList() {
    const y = currentSpotYear(), now = new Date();
    return html`<ul class="sp-list">${visibleSpots().filter((p) => p.year === y).map((p) => spotRow(p, y === now.getFullYear() && p.month === now.getMonth() + 1))}</ul>`;
  }
  ui.actions['spot-year'] = (el) => {
    const ys = spotYears(), n = ys[ys.indexOf(currentSpotYear()) + (+el.dataset.dir || 0)];
    if (n == null) return;
    spotYear = n;
    const host = document.getElementById('sp-host'), label = document.getElementById('yr-n');
    if (host) host.innerHTML = flat(spotList());
    if (label) label.textContent = String(n);
    document.querySelectorAll('.yr-btn[data-action="spot-year"]').forEach((b) => { if (stepOk(+b.dataset.dir)) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true'); });
  };

  ui.actions['pack-restart'] = async (el) => {
    const pk = findPack(el.dataset.id); if (!pk) return;
    if (pk.kind === 'review') {
      /* opening it always plays whatever you have missed right now */
      if (!pk.live.length) { ui.toast('Nothing to revisit right now. Nice!', { icon: 'check' }); return; }
      ui.go('/pack/' + REVIEW);
      return;
    }
    /* Replay (a finished pack) and the Replay button of its complete screen: from the first puzzle again, straight into the puzzles (a spotlight's read-up is not shown again) */
    FD.store.packRestart(pk.id);
    ui.go('/pack/' + encodeURIComponent(pk.id) + (pk.kind === 'spot' ? '?play=1' : ''));
  };

  /* "Play remaining or Play all?": asked when Play is pressed on a pack that has some of its puzzles done (and, for a monthly spotlight, that has been opened before). It answers 'remaining', 'all' or '' (closed). */
  const playChoice = (pk, pr) => new Promise((res) => {
    const left = pr.total - pr.count;
    ui.dialog({
      title: 'Play remaining or Play all?', cls: 'dlg-playchoice',
      body: html`<p>You have completed <strong>${pr.count} of ${pr.total}</strong> puzzles in <strong>${pk.name}</strong>.</p>
        <p><strong>Play remaining</strong> carries on with the ${left === 1 ? 'puzzle' : `${left} puzzles`} you have not done yet. <strong>Play all</strong> starts the pack again from the first puzzle, and your progress in it is reset.</p>`,
      actions: [{ id: 'all', label: 'Play all', cls: 'btn-ghost' }, { id: 'remaining', label: 'Play remaining', cls: 'btn-primary' }],
      onClose: (v) => res(v === 'remaining' || v === 'all' ? v : '')
    });
  });
  ui.actions['pack-play'] = async (el) => {
    const pk = findPack(el.dataset.id); if (!pk) return;
    const pr = FD.store.packProgress(pk.id, pk.ids), to = '/pack/' + encodeURIComponent(pk.id);
    const ask = !pr.complete && pr.count > 0 && (pk.kind === 'mine' || (pk.kind === 'spot' && pr.opened));
    if (!ask) { ui.go(to); return; }
    const pick = await playChoice(pk, pr);
    if (!pick) return;
    if (pick === 'all') FD.store.packRestart(pk.id);
    ui.go(to + (pk.kind === 'spot' ? '?play=1' : ''));
  };

  FD.views.packs = {
    title: 'Packs',
    render(main) {
      const made = reviewPack().live.length, mine = minePacksOpen();
      FD.howto.first('packs');
      /* Made for you holds the packs from the knowledge check, then Brush Up. It only shows up while there is something in it: Brush Up needs puzzles you
         missed, and the others need a knowledge check (and come off the list once they are finished). */
      const madeBody = html`<ul class="sp-list">${mine.map(mineRow)}${made ? reviewRow() : ''}</ul>`;
      main.innerHTML = flat(html`<div class="container hub">
        ${ui.modeHead('packs')}
        ${ui.modeNav('packs')}
        ${mine.length || made ? ui.section('Made for you', madeBody, { id: 'pk-made', tip: ui.infoTip('What is Made for you?', 'Made for you', 'Packs built around you: the ones from your Knowledge Check-in, plus Brush Up, which collects any puzzle you missed so you can try it again.') }) : ''}
        ${ui.section('Monthly spotlights', html`<div id="sp-host">${spotList()}</div>`, { id: 'pk-themes', aside: yearStepper(), tip: ui.infoTip('What are monthly spotlights?', 'Monthly spotlights', 'One pack for each month, about what is new in Microsoft 365 Copilot. Every month shares its Microsoft updates to read, but only months that bring a new feature or scenario have puzzles to play.') })}
      </div>`);
    }
  };

  /* ---------- the read-up page: where a monthly spotlight starts. Play opens this first (before any puzzle), so the month's updates and its new features are read, and then the puzzles are played. ----------
     It shows what Microsoft updated that month (the ones that matter to this player), then each new feature in the pack, with a button to its Feature Library card. Play goes on to the pack. */
  const newsItem = (it) => html`<li class="rd-item"><strong>${it.name || it.title}</strong>${it.description || it.text ? html`<span>${it.description || it.text}</span>` : ''}</li>`;
  function readUp(main, pk) {
    const mon = monthName(pk.month), news = monthNews(pk), puzzles = pk.ids.length;
    const ids = Array.from(new Set(pk.items.filter((i) => i.kind === 'feature').map((i) => i.id))).filter((id) => FD.lib.byId[id] && FD.access.featureOk(id));
    const pr = FD.store.packProgress(pk.id, pk.ids);
    main.innerHTML = flat(html`<div class="container hub pk-read c-${pk.color}">
      <header class="hub-head"><p class="eyebrow">Monthly spotlight \u00B7 ${mon} ${pk.year}</p><h1 id="rd-h">${pk.name}</h1>
        <p class="lede">${puzzles ? 'Read up on what changed, then play the puzzles to make it stick.' : `Here is what Microsoft updated in ${mon}.`}</p></header>
      ${news.length ? html`<section class="card rd-card" aria-labelledby="rd-news-h">
        <h2 id="rd-news-h">${FD.icon('agent', { size: 22 })}What Microsoft updated in ${mon}</h2>
        <ul class="rd-list">${news.map(newsItem)}</ul>
      </section>` : ''}
      ${puzzles ? '' : html`<p class="note c-blue rd-note">${FD.icon('info', { size: 18 })}<span>No new features or puzzles were created based on these updates.</span></p>`}
      ${ids.length ? html`<section class="card rd-card" aria-labelledby="rd-feat-h">
        <h2 id="rd-feat-h">${FD.icon('sparkle', { size: 22 })}${ids.length === 1 ? 'The new feature' : 'The new features'}</h2>
        <ul class="rd-list">${ids.map((id) => { const f = FD.lib.byId[id], cat = FD.data.pathMeta(f.pathway); return html`<li class="rd-feat c-${cat.color}">
          <span class="rd-feat-ic" aria-hidden="true">${FD.icon(cat.icon || 'sparkle', { size: 26 })}</span>
          <div class="rd-feat-body"><h3>${f.name}</h3><p>${f.description}</p>${f.why ? html`<p class="rd-why"><strong>Why it matters:</strong> ${f.why}</p>` : ''}
            <button class="btn btn-ghost btn-sm" type="button" data-action="met-open" data-id="${f.id}">${FD.icon('book', { size: 16 })}About ${f.name}</button></div></li>`; })}</ul>
      </section>` : ''}
      ${!puzzles ? html`<div class="btn-row rd-back"><a class="btn btn-primary btn-lg" href="#/packs">${FD.icon('package', { size: 20 })}Back to Packs</a></div>`
        : pr.complete ? html`<section class="card rd-go" aria-labelledby="rd-go-h"><h2 id="rd-go-h">You\u2019ve completed this spotlight</h2>
        <p>${puzzles === 1 ? 'Its 1 puzzle is' : `All ${puzzles} of its puzzles are`} done. Replay plays them again from the first puzzle.</p>
        <div class="btn-row"><button class="btn btn-primary btn-lg" id="rd-start" type="button" data-action="pack-restart" data-id="${pk.id}">${FD.icon('refresh', { size: 20 })}Replay</button><a class="btn btn-ghost btn-lg" href="#/packs">${FD.icon('package', { size: 20 })}Back to Packs</a></div></section>`
        : pr.started ? html`<section class="card rd-go" aria-labelledby="rd-go-h"><h2 id="rd-go-h">Ready to play?</h2>
        <p>You have done ${pr.count} of ${puzzles} puzzles. <strong>Play all</strong> starts them all again from the first puzzle, and <strong>Play remaining</strong> carries on with the ${puzzles - pr.count === 1 ? 'puzzle' : `${puzzles - pr.count} puzzles`} you have left. Your progress is saved as you go.</p>
        <div class="btn-row"><button class="btn btn-primary btn-lg" id="rd-start" type="button" data-action="pack-restart" data-id="${pk.id}">${FD.icon('play', { size: 20 })}Play all</button><a class="btn btn-primary btn-lg" id="rd-remaining" href="#/pack/${encodeURIComponent(pk.id)}?play=1">${FD.icon('play', { size: 20 })}Play remaining</a><a class="btn btn-ghost btn-lg" href="#/packs">${FD.icon('package', { size: 20 })}Back to Packs</a></div></section>`
        : html`<section class="card rd-go" aria-labelledby="rd-go-h"><h2 id="rd-go-h">Ready to play?</h2>
        <p>${puzzles === 1 ? 'There is 1 puzzle' : `There are ${puzzles} puzzles`} in this spotlight. Your progress is saved as you go.</p>
        <div class="btn-row"><a class="btn btn-primary btn-lg" id="rd-start" href="#/pack/${encodeURIComponent(pk.id)}?play=1">${FD.icon('play', { size: 20 })}Play</a><a class="btn btn-ghost btn-lg" href="#/packs">${FD.icon('package', { size: 20 })}Back to Packs</a></div></section>`}
    </div>`);
    ui.scrollTop(); const h = $('#rd-h', main); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }

  /* ---------- playing a pack: one puzzle at a time (a Feature Hunt puzzle, a Scenario Match question or a Prompt Pick question), never repeating one you have already played ---------- */
  FD.views.pack = {
    title: 'Pack',
    render(main, ctx) {
      let pk = findPack(ctx.params.id);
      /* Brush Up is not worked through over time: every time it is opened it starts a fresh run of whatever has been missed right now */
      if (pk && pk.kind === 'review') {
        if (!pk.live.length) { ui.toast('Nothing to revisit right now. Nice!', { icon: 'check' }); ui.go('/packs'); return; }
        FD.store.reviewStart(pk.live);
        pk = reviewPack();
      }
      /* a monthly spotlight with no puzzles is only its read-up page (the month's updates, and a note that no new features or puzzles came from them) */
      if (pk && pk.kind === 'spot' && !pk.ids.length && monthNews(pk).length) { readUp(main, pk); return; }
      if (!pk || !pk.ids.length) { ui.toast('That pack isn\u2019t available yet.', { icon: 'x' }); ui.go('/packs'); return; }
      /* a monthly spotlight that has not been opened yet begins with the read-up page (the month's updates and new features); Play goes on from there (?play=1). View opens it again (?read=1) without counting as opening it.
         Opening it, either way, is remembered, so Play on a spotlight that has been opened goes straight on (asking Play remaining or Play all first when some of it is done). */
      if (pk.kind === 'spot') {
        const q = ctx.query || {}, opened = FD.store.packProgress(pk.id, pk.ids).opened;
        if (q.read) { readUp(main, pk); return; }
        if (!opened) FD.store.packOpened(pk.id);
        if (!q.play && !opened) { readUp(main, pk); return; }
      }
      const review = pk.kind === 'review';
      let ctl = null, qctl = null; /* ctl: the Feature Hunt game on screen, qctl: the question on screen */
      const KEY = 'pack:' + pk.id;
      /* a pack moves on to the next puzzle (Brush Up too: its puzzles come from all three game modes) */
      const nextLabel = 'Next puzzle', retryLabel = 'Try it again', finishLabel = 'Finish pack';
      /* the same round tracker the games of rounds show, in the same place, counting puzzles: "Puzzle 3 of 46" (a pack with a single puzzle has no use for one) */
      const tracker = (pr) => (pr.total > 1 ? ui.roundTracker({ noun: 'Puzzle', n: pr.count + 1, total: pr.total }) : '');
      const sayPuzzle = (pr) => { if (pr.total > 1) announce(`Puzzle ${pr.count + 1} of ${pr.total}.`); };
      const stop = () => { if (ctl) ctl.destroy(); ctl = null; if (qctl) qctl.destroy(); qctl = null; };

      /* what a finished pack was about: a row for each feature in it, built like the "Puzzles you played" rows at the end of a game of rounds (the pathway's colour and icon, the name and Learn more), which open the feature's Feature Library card. A Brush Up run has no such list. */
      function featureRows() {
        if (review) return '';
        const ids = Array.from(new Set(pk.items.map((i) => (i.kind === 'feature' ? i.id : i.feature)).filter(Boolean))).filter((id) => FD.lib.byId[id] && FD.access.featureOk(id));
        if (!ids.length) return '';
        return html`<section class="met pk-feats" aria-labelledby="pk-feats-h">
          <h2 id="pk-feats-h">Features in this pack</h2>
          <p class="met-help">${FD.icon('info', { size: 18 })}Tap any feature below to open its Feature Library card: Know it, Use it and Prompt it.</p>
          <ul class="met-grid">${ids.map((id) => { const f = FD.lib.byId[id], cat = FD.data.pathMeta(f.pathway); return html`<li><button class="met-card c-${cat.color}" type="button" data-action="met-open" data-id="${f.id}">
            <span class="met-ic" aria-hidden="true">${FD.icon(cat.icon || 'sparkle', { size: 24 })}</span>
            <span class="met-body"><span class="met-name">${f.name}</span></span>
            <span class="met-go">Learn more${FD.icon('right', { size: 18 })}</span></button></li>`; })}</ul></section>`;
      }

      /* a finished monthly spotlight lists what Microsoft updated that month (what matters to this player), as the read-up page does */
      function updatesRows() {
        const news = pk.kind === 'spot' ? monthNews(pk) : [];
        if (!news.length) return '';
        return html`<section class="met pk-news" aria-labelledby="pk-news-h">
          <h2 id="pk-news-h">What Microsoft updated in ${monthName(pk.month)}</h2>
          <ul class="rd-list">${news.map(newsItem)}</ul></section>`;
      }
      /* and the scenarios and prompts that were in the pack: what each question was about, with About for the feature and Copy prompt for a Prompt Pick (the features themselves are the boxes above) */
      function questionRows() {
        if (review) return '';
        const qs = pk.items.filter((i) => i.kind === 'match' || i.kind === 'prompt').map((i) => ({ kind: i.kind, id: i.id }));
        return FD.quizUI.recapSection(qs, { title: 'Scenarios and prompts in this pack', help: 'Here is what each question was about and how it helps. Select About to learn more in the Feature Library, or copy a prompt to try in Copilot.' });
      }

      function complete() {
        stop();
        const left = review ? reviewPack().live.length : 0, mineDone = pk.kind === 'mine', p = FD.store.profile(), rk = FD.scoring.rank(p.xp);
        const stats = review ? '' : html`<div class="ss-stats"><div><strong>${pk.ids.length}</strong><span>puzzles</span></div>${pk.nFeatures ? html`<div><strong>${pk.nFeatures}</strong><span>Feature Hunt</span></div>` : ''}${pk.nMatch ? html`<div><strong>${pk.nMatch}</strong><span>Scenario Match</span></div>` : ''}${pk.nPrompts ? html`<div><strong>${pk.nPrompts}</strong><span>Prompt Pick</span></div>` : ''}</div>`;
        main.innerHTML = flat(html`<div class="container hub"><section class="card speed-summary rounds-summary" aria-labelledby="pk-done">
          <div class="ss-top">${FD.pip('cheer', { size: 130 })}<div><p class="eyebrow">${pk.name}</p><h1 id="pk-done">${review ? 'Run complete!' : 'Pack complete!'}</h1>
            <p class="lede">${review ? html`You\u2019ve played all ${pk.ids.length} puzzles you missed. ${left ? html`<strong>${left}</strong> ${left === 1 ? 'is' : 'are'} still on your list: get ${left === 1 ? 'it' : 'them'} right next time and ${left === 1 ? 'it' : 'they'} will come off.` : 'Nothing is left on your list. Brilliant!'}` : mineDone ? `You\u2019ve completed all ${pk.ids.length} puzzles in this pack (${mixParts(pk).join(', ')}). Check in again any time for new packs.` : `You\u2019ve completed all ${pk.ids.length} puzzles in this pack (${mixParts(pk).join(', ')}). Replay to play them in a fresh order, or pick another pack.`}</p></div></div>
          ${stats}
          <div class="rank-row"><div><strong>${rk.rank.name}</strong><small class="muted">${rk.next ? ` \u00B7 ${rk.toNext} XP to ${rk.next.name}` : ' \u00B7 top rank!'}</small></div>${ui.rankBar(rk)}</div>
          ${updatesRows()}
          ${featureRows()}
          ${questionRows()}
          <div class="btn-row">${review ? (left ? html`<button class="btn btn-primary" type="button" data-action="pack-restart" data-id="${pk.id}">${FD.icon('refresh', { size: 20 })}Play</button>` : '') : mineDone ? '' : html`<button class="btn btn-primary" type="button" data-action="pack-restart" data-id="${pk.id}">${FD.icon('refresh', { size: 20 })}Replay</button>`}<a class="btn ${review && left ? 'btn-ghost' : mineDone ? 'btn-primary' : 'btn-ghost'}" href="#/packs">${FD.icon('package', { size: 20 })}Back to Packs</a>${mineDone ? html`<a class="btn btn-ghost" href="#/profile">${FD.icon('user', { size: 20 })}Your profile</a>` : ''}</div>
        </section></div>`);
        ui.scrollTop(); const h = $('#pk-done', main); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
      }
      /* the last puzzle in a pack or spotlight: its badges, and a burst of confetti. (Finishing a Brush Up run has its own badge, and is not one of the "finish a whole pack" badges.) */
      function packFinished() {
        if (review) ui.celebrate({ newBadges: FD.store.bump('reviewRuns') });
        else ui.celebrate({ newBadges: FD.store.bump('packsFinished').concat(pk.kind === 'spot' ? FD.store.bump('spotlightsFinished') : []) });
        FD.fx.confetti({ count: 260 });
      }

      /* a question about a feature waits until that feature has had its puzzle (or you already have it in your Feature Library),
         so a question's feature name never gives away a puzzle that is still to come */
      const collectedFeature = (id) => { const f = FD.lib.byId[id]; return !!f && FD.scoring.collected(FD.store.profile(), f); };
      /* a puzzle that was missed stays in the pack: it is offered again, but only after the others (and never straight away unless it is all that is left) */
      const missed = new Set();
      function choose(remaining, done) {
        const fresh0 = remaining.filter((it) => !missed.has(it.key));
        if (fresh0.length) remaining = fresh0;
        const open = remaining.filter((it) => it.kind === 'feature' || !it.feature || done.has(it.feature) || collectedFeature(it.feature));
        const pool = open.length ? open : remaining;
        if (pk.ordered) return pool[0]; /* a pack made for you is played in the order it was made: easiest first */
        const recent = new Set(FD.store.profile().history.slice(0, 5).map((h) => h.id));
        const fresh = pool.filter((it) => it.kind !== 'feature' || !recent.has(it.id));
        return FD.u.pick(fresh.length ? fresh : pool);
      }

      function next() {
        const pr = FD.store.packProgress(pk.id, pk.ids);
        if (pr.complete) { complete(); return; }
        const done = new Set(pr.done), remaining = pk.items.filter((it) => !done.has(it.key));
        const saved = FD.store.getActive(KEY);
        /* a question left half-answered waits for you exactly as you left it */
        if (saved && QUIZ_KINDS.includes(saved.kind)) {
          const it = remaining.find((r) => r.key === QK[saved.kind] + saved.id);
          if (it) { ask(it, pr, saved); return; }
          FD.store.clearActive(KEY);
        }
        /* a feature left half-played waits for you, paused, exactly as you left it; otherwise the next puzzle comes from what is left */
        const kept = saved && saved.fid ? FD.Game.restore(saved) : null;
        let game = kept && !kept.over && remaining.some((r) => r.kind === 'feature' && r.id === kept.f.id) ? kept : null;
        if (!game) {
          const it = choose(remaining, done);
          if (!it) { complete(); return; }
          if (it.kind !== 'feature') { ask(it, pr, null); return; }
          game = new FD.Game(FD.lib.byId[it.id], { mode: 'pack' });
        }
        const f = game.f;
        stop();
        main.innerHTML = '<div class="container play-wrap" id="play-root"></div>';
        ctl = FD.play.mount($('#play-root', main), game, {
          mode: 'pack', title: `${pk.name}${pk.nMatch || pk.nPrompts ? ' \u00B7 Feature Hunt' : ''}`, headExtra: tracker(pr), persistKey: KEY,
          onFinish: (g, data) => {
            /* only a puzzle that was solved counts as done: a miss stays in the pack (and out of Brush Up) so it can be tried again. A Brush Up run plays each puzzle once, so every answer counts there. */
            const finished = g.won || review ? FD.store.packMarkDone(pk.id, f.id, pk.ids) : false;
            if (g.won || review) missed.delete(f.id); else missed.add(f.id);
            const after = FD.store.packProgress(pk.id, pk.ids);
            data.pack = { name: pk.name, done: after.count, total: after.total, complete: after.complete, missed: !g.won && !review, retry: !g.won && !review && after.count === after.total - 1 };
            if (finished) packFinished();
          },
          /* a pack never offers "Play again": you move on to the next puzzle instead */
          actions: (g, data) => {
            const back = { label: 'Back to Packs', href: '#/packs', icon: 'package' };
            /* the last puzzle ends on the pack's complete screen (the same one every pack gets), like the last round of the other game modes */
            if (!(data.pack && data.pack.complete)) return [{ label: data.pack && data.pack.retry ? retryLabel : nextLabel, action: 'pack-next', icon: data.pack && data.pack.retry ? 'refresh' : 'right', cls: 'btn-primary' }, back];
            /* the end of a Brush Up run has no Finish button: its note says it is complete, and Back to Packs is the way on */
            if (review) return [Object.assign({}, back, { cls: 'btn-primary' })];
            return [{ label: finishLabel, action: 'pack-next', icon: 'check', cls: 'btn-primary' }, back];
          }
        });
        sayPuzzle(pr);
        ui.scrollTop();
      }
      ui.actions['pack-next'] = () => next();

      /* ---------- a Scenario Match or Prompt Pick question, shown the same way those game modes show one ---------- */
      function ask(it, pr, saved) {
        const kind = it.kind, Q = FD.quiz(kind), scn = Q.byId[it.id], feat = FD.lib.byId[scn.feature];
        stop();
        const order = saved && FD.quizUI.validOrder(saved.order) ? saved.order.slice() : FD.quizUI.freshOrder();
        const wrong = saved && FD.quizUI.validOrder(saved.order) && Array.isArray(saved.wrong) ? saved.wrong : [];
        const live = kind === 'prompt' && saved && FD.quizUI.validOrder(saved.order) && FD.quizUI.validOrder(saved.live) ? saved.live.slice() : null; /* Prompt Pick: the order that was on screen */
        main.innerHTML = flat(html`<div class="container play-wrap pl-wrap">${FD.quizUI.head(kind, [pk.name, FD.puzzles.name(kind)])}${tracker(pr)}<div id="pl-body"></div></div>`);
        /* the question in play is saved after every pick (Prompt Pick: after every move), so leaving never loses it (the pack then offers Play remaining) */
        const keep = () => { if (qctl) FD.store.setActive(KEY, Object.assign({ kind, id: scn.id, order: qctl.state.order, wrong: qctl.state.wrong, savedAt: Date.now() }, kind === 'prompt' ? { live: qctl.state.live.slice() } : {})); };
        let finished = false, solvedHere = true;
        qctl = FD.quizUI.mount($('#pl-body', main), {
          kind, scn, order, wrong, live,
          onWrong: keep,
          onMove: keep,
          /* the question counts the moment it is answered, exactly as in its own game mode: its points are XP, and it is added to your play history. A Scenario Match question missed in three picks earns
             nothing; a Prompt Pick round earns what its order is worth. Either way a miss shows the answer and goes to Brush Up (it still counts as completed in the pack). */
          record: ({ tries, points, solved, exact }) => {
            const out = FD.store.recordQuizRound(kind, { id: scn.id, tries, points, solved: solved !== false, exact }, feat, { mode: 'pack' });
            FD.store.clearActive(KEY);
            /* only a puzzle that was solved counts as done: a miss stays in the pack (and out of Brush Up) so it can be tried again. A Brush Up run plays each puzzle once, so every answer counts there. */
            solvedHere = solved !== false;
            finished = solvedHere || review ? FD.store.packMarkDone(pk.id, it.key, pk.ids) : false;
            if (solvedHere || review) missed.delete(it.key); else missed.add(it.key);
            return out;
          },
          finish: () => {
            const after = FD.store.packProgress(pk.id, pk.ids);
            const back = html`<a class="btn ${after.complete && review ? 'btn-primary' : 'btn-ghost'}" href="#/packs">${FD.icon('package', { size: 20 })}Back to Packs</a>`;
            /* the last puzzle ends on the pack's complete screen: Finish takes you there (the same screen every pack gets), like the last round of the other game modes */
            const buttons = after.complete
              ? (review ? back : html`<button class="btn btn-primary" type="button" data-action="pack-next" id="pl-next">${finishLabel} ${FD.icon('check', { size: 18 })}</button>${back}`)
              : !solvedHere && !review && after.count === after.total - 1
                ? html`<button class="btn btn-primary" type="button" data-action="pack-next" id="pl-next">${retryLabel} ${FD.icon('refresh', { size: 18 })}</button>${back}`
                : html`<button class="btn btn-primary" type="button" data-action="pack-next" id="pl-next">${nextLabel} ${FD.icon('right', { size: 18 })}</button>${back}`;
            const note = html`<p class="note c-purple pk-note">${FD.icon('package', { size: 18 })}<span>${after.complete ? html`<strong>${pk.name} complete!</strong> You\u2019ve completed everything in it.` : html`${solvedHere || review ? '' : 'Not solved yet, so it stays in the pack for another try. '}${pk.name}: <strong>${after.count} of ${after.total}</strong> completed`}</span></p>`;
            if (finished) setTimeout(packFinished, 0); /* after this answer's own celebration has been queued */
            return { buttons, note };
          }
        });
        if (!qctl.state.done) keep(); /* a saved question that turns out to be a miss has just been recorded and cleared: it must not be saved again */
        sayPuzzle(pr);
        ui.scrollTop();
      }

      next();
      return stop;
    }
  };
})();
