/* PLAIGROUND · Knowledge Check-in: the screens (the engine is js/67-assess.js, the questions are in js/67-assess-bank.js, the setup is `assessment` in js/05-config.js).
   An intro, then the questions one at a time: the ones about the player (the Copilot experiences they have used, how they use Copilot at the moment, what they want from it) and scenarios that
   follow their answers. How many there are depends on the answers, so the bar is an estimate and the number only counts up. Nothing is said about right or wrong while they answer, and every
   question waits for its Next button: the only answer that moves on by itself is "I'm not sure". A check-in that is left part-way is saved (profile.active.assess), and waits to be picked up.
   It ends on its own result screen: the Learning Pathway they are on and why, how they did on the Governance & Security questions (only for whoever's work switches that pathway on), the XP it earned
   (once a month), any new badges, and the packs made for them. The Feature Library
   (js/95-view-book.js) keeps the journey and its timeline. FD.assessUI.monthly() is the popup Pip opens on the Home page: the first time (nobody has done a check-in yet) and then monthly. */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, flat, $, announce, attrs, plural } = FD.u;
  const ui = FD.ui;

  const A = () => FD.config.assessment, E = () => FD.assess, S = () => FD.store;
  const stages = () => (FD.lib && FD.lib.stages) || [];
  const stageOf = (i) => { const L = stages(); return L[Math.max(0, Math.min(L.length - 1, Math.round(+i) || 0))] || { id: '', name: 'Copilot', blurb: '', color: 'blue', icon: 'sparkle' }; };
  const lockOf = (path) => (FD.gates && FD.gates.lockFor ? FD.gates.lockFor(path) : null);
  const whyList = (a) => (Array.isArray(a.why) ? a.why : a.why ? [String(a.why)] : []);
  /* "check-in" has a hyphen, and a heading must not break there */
  const keep = (s) => String(s).split(/(check-in)/).map((p) => (p === 'check-in' ? html`<span class="kt-nb">check-in</span>` : p));
  /* how the player did on the Governance & Security scenarios (only asked when their work switches that pathway on): 1 Just starting, 2 Building up, 3 Confident, 0 when none were asked.
     The level and its name come from FD.pathway.itLevel and FD.pathway.itLevels (js/45-pathway.js), so the Feature Library always shows the same level as this page. */
  const IT_SAY = ['This is still new, so it\u2019s a good place to start.', 'You know some of it, and there\u2019s room to grow.', 'Your answers on governing and securing Copilot were strong.'];
  const itLevel = (it) => FD.pathway.itLevel(it || null);

  /* ---------- the popup Pip opens on the Home page: the first time, and then once a month. Putting it off costs nothing. ---------- */
  function monthly() {
    const s = S(), a = s.profile().assessment, first = !a, xpDue = s.checkinXpDue(), xp = A().xp, now = a ? stageOf(a.stage) : null;
    const earns = xpDue ? html`<p>It earns <strong>${xp} XP</strong>.</p>` : '';
    const earnsLater = xpDue ? html` It earns <strong>${xp} XP</strong>.` : '';
    return ui.dialog({
      title: first ? 'Find your Learning Pathway' : 'Time for your monthly check-in', cls: 'dlg-wide dlg-checkin',
      body: html`<div class="welcome"><div class="welcome-art">${FD.pip('hello', { size: 110 })}</div>
        <div class="welcome-intro">${first
          ? html`<p class="welcome-lede">Let\u2019s find where you are on the Copilot Learning Pathway, so your puzzles and packs fit you.</p>${earns}`
          : html`<p class="welcome-lede">It\u2019s a new month, so it\u2019s a good time to see how your Copilot skills are growing.</p>
            <p>Last time you were on <strong>${now.name}</strong>. I\u2019ll check you still know it, then see what\u2019s new. It takes a few minutes.${earnsLater}</p>
            <p class="muted small">Not now? That\u2019s fine. You can take the Knowledge Check-in any time from the Feature Library, and I\u2019ll ask again next month.</p>`}</div></div>`,
      actions: [{ id: 'later', label: first ? 'Not now' : 'Not this month' }, { id: 'start', label: 'Start check-in', cls: 'btn-primary' }],
      onClose: (v) => {
        s.checkinHandled(); ui.pipRefresh();
        if (v === 'start') ui.go('/knowledge?monthly=1');
        else ui.toast(first ? 'No problem. Click Pip on the home page whenever you\u2019re ready.' : 'No problem. You can take the Knowledge Check-in any time from the Feature Library.', { icon: 'info', ms: 5200 });
      }
    });
  }
  FD.assessUI = { monthly };

  /* ---------- the screens ---------- */
  const KIND = { feature: ['Which feature?', 'orange'], scenario: ['Scenario', 'purple'], about: ['About you', 'blue'] };
  const TAG = { exp: 'Previously selected' };

  FD.views.knowledge = {
    title: 'Knowledge Check-in',
    render(main, ctx) {
      const E2 = E(), profile = () => S().profile();
      let run = E2.readRun(profile());
      let shown = 0; /* the bar only moves forward (the estimate is redone after every answer), until Back */

      const head = (title, lede, eyebrow) => html`<header class="hub-head"><p class="eyebrow">${eyebrow || 'Your Learning Pathway'}</p><h1 id="kt-h">${title}</h1>${lede ? html`<p class="lede">${lede}</p>` : ''}</header>`;
      const shell = (inner) => html`<div class="container hub kt">${inner}</div>`;
      const put = (inner, focus) => {
        main.innerHTML = flat(shell(inner));
        ui.scrollTop();
        const el = $(focus || 'h1', main); if (el) { el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); }
      };
      const li = (icon, bold, text) => html`<li>${FD.icon(icon, { size: 22 })}<span><strong>${bold}</strong> ${text}</span></li>`;

      /* ---------- the intro, and picking up where you left off ---------- */
      function intro() {
        const a = profile().assessment, first = !a, now = a ? stageOf(a.stage) : null, xpDue = S().checkinXpDue();
        const back = lockOf('/library') ? ['#/', 'Back home'] : ['#/library', 'Back to the Feature Library'];
        const gov = FD.pathway && FD.pathway.itOn && FD.pathway.itOn() ? ` Your work includes managing and securing technology, so you\u2019ll also get a few scenarios on ${(FD.lib.pathById.it || {}).name || 'Governance & Security'}.` : '';
        put(html`${head('Knowledge Check-in', first
            ? 'Let\u2019s find your place on the Copilot Learning Pathway, so your puzzles and packs fit you.'
            : `You\u2019re on ${now.name}. I\u2019ll check you still know it, then see how far past it you\u2019ve come.`, first ? 'Your Learning Pathway' : 'Check in again')}
          <section class="card kt-card" aria-labelledby="kt-how">
            <h2 id="kt-how">How it works</h2>
            <ul class="kt-list">
              ${first
                ? li('user', 'About your Copilot use.', 'Which Copilot experiences you\u2019ve tried, how you use Copilot at the moment, and what you want most from it. Just pick your answers, there\u2019s nothing to type.')
                : li('refresh', 'What\u2019s new since last time.', 'Tick any new Copilot experiences you\u2019ve tried (the ones you picked before stay ticked), and say what you want most from Copilot now.')}
              ${li('target', 'It follows your answers.', first
                ? `Just getting started? There are no scenarios to answer. Further along? You\u2019ll get a few scenarios on each pathway, until I can see where you are.${gov}`
                : `I\u2019ll start with ${now.name} to see you still know it, then try the pathways above it to find where you are now. The more you\u2019ve moved on, the more questions there are.${gov}`)}
              ${li('book', 'Which feature fits the job?', 'Some questions ask which Copilot feature you\u2019d use for a task. They\u2019re the same features you\u2019ll meet in the games, so the ones you miss lead your packs.')}
              ${li('check', 'No score and no pressure.', 'Not sure? Choose \u201CI\u2019m not sure\u201D. You won\u2019t be told what was right or wrong along the way.')}
              ${li('package', 'Your Learning Pathway and packs.', html`You\u2019ll see where you are, why, and one or more packs made for you under Packs. Nothing is added to your stats or Feature Library cards. ${xpDue ? html`Finish it for <strong>${A().xp} XP</strong>. It\u2019s worth that once a month.` : 'You\u2019ve had this month\u2019s XP already, so another check-in earns no more until next month.'}`)}
            </ul>
            <div class="btn-row"><button class="btn btn-primary btn-lg" type="button" data-action="kt-start" id="kt-go">${first ? 'Start' : 'Start check-in'}</button><a class="btn btn-ghost btn-lg" href="${first ? '#/' : back[0]}">${first ? 'Not now' : back[1]}</a></div>
          </section>`, '#kt-h');
      }
      function resume() {
        const n = E2.answered(run);
        put(html`${head('Pick up where you left off?', `You\u2019re part-way through your check-in (${plural(n, 'question')} answered so far). Carry on, or start over.`, 'Knowledge Check-in')}
          <div class="btn-row"><button class="btn btn-primary btn-lg" type="button" data-action="kt-resume" id="kt-go">Carry on</button><button class="btn btn-ghost btn-lg" type="button" data-action="kt-start">Start over</button></div>`, '#kt-h');
      }

      /* ---------- the questions ---------- */
      function ask() {
        const d = E2.question(run);
        if (!d) { finish(); return; }
        const multi = d.type === 'multi', pre = d.pre ? d.pre.v : [], scenario = d.kind === 'scenario', plain = d.sentences, tag = TAG[d.id] || 'Previously selected';
        const none = d.opts.find((o) => o.exclusive);
        shown = Math.max(shown, d.progress || 0);
        const pct = Math.round(shown * 100);
        const option = (o) => {
          const on = o.locked || pre.includes(o.id), label = o.locked ? html` <span class="kt-tag">${tag}</span>` : '';
          return html`<label class="kt-opt${on ? ' is-on' : ''}${o.locked ? ' is-locked' : ''}${o.exclusive ? ' is-none' : ''}"><input type="${multi ? 'checkbox' : 'radio'}" name="kt-v" value="${o.id}"${attrs({ checked: on, disabled: !!o.locked, 'data-locked': o.locked ? '1' : false, 'data-exclusive': o.exclusive ? '1' : false })} aria-describedby="kt-hint"><span class="kt-opt-t">${plain ? html`<span class="kt-opt-line">${o.name}${label}</span>` : html`<strong>${o.name}${label}</strong>${o.text ? html`<span>${o.text}</span>` : ''}`}</span></label>`;
        };
        const list = html`<div class="kt-opts${plain ? ' is-sentences' : d.id === 'exp' ? ' is-compact' : ''}">${d.opts.map(option)}</div>`;
        const kind = KIND[d.topic] || KIND.about;
        put(html`<div class="kt-prog" id="kt-prog"><p class="kt-prog-n" id="kt-n">Question ${d.n}</p><div class="kt-bar" role="progressbar" aria-label="How far through the check-in you are (an estimate)" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-valuetext="About ${pct} percent of the way through"><i style="width:${Math.max(4, pct)}%"></i></div></div>
          <form class="card kt-card" id="kt-form" novalidate aria-labelledby="kt-q">
            <p class="kt-kind"><span class="chip c-${kind[1]}">${kind[0]}</span></p>
            <fieldset class="kt-set">
              <legend class="kt-q" id="kt-q">${keep(d.q)}</legend>
              <p class="kt-hint" id="kt-hint">${keep(d.hint)}</p>
              ${list}
              <p class="kt-msg" id="kt-msg" role="alert"></p>
            </fieldset>
            <div class="btn-row kt-actions">${d.n > 1 ? html`<button class="btn btn-ghost" type="button" data-action="kt-back" id="kt-back">Back</button>` : ''}${scenario ? html`<button class="btn btn-ghost" type="button" data-action="kt-unsure" id="kt-unsure">I\u2019m not sure</button>` : ''}<button class="btn btn-primary" type="submit" id="kt-next">${d.last ? 'Finish' : d.optional ? 'Skip' : 'Next'}</button></div>
          </form>`, '#kt-q');
        S().setActive('assess', run);
        const form = $('#kt-form', main), msg = $('#kt-msg', main), nextBtn = $('#kt-next', main);
        const boxes = () => Array.from(form.querySelectorAll('input[name="kt-v"]'));
        const live = () => boxes().filter((b) => !b.dataset.locked);
        /* the choices on screen: a box is ticked or not (the ones an earlier check-in chose stay ticked and cannot be changed), one that stands alone ("I haven't used Copilot yet") clears the rest,
           and a limit (up to 3 goals) switches the others off. An optional question says Skip until something is chosen. */
        const refresh = (changed) => {
          if (multi && changed && changed.checked && !changed.dataset.locked) live().forEach((b) => { if (b !== changed && (changed.dataset.exclusive || b.dataset.exclusive)) b.checked = false; });
          boxes().forEach((b) => b.closest('.kt-opt').classList.toggle('is-on', b.checked));
          if (d.max) { const full = live().filter((b) => b.checked).length >= d.max; live().forEach((b) => { b.disabled = full && !b.checked; b.closest('.kt-opt').classList.toggle('is-off', b.disabled); }); }
          if (d.optional && !d.last) nextBtn.textContent = live().some((b) => b.checked) ? 'Next' : 'Skip';
        };
        form.addEventListener('change', (e) => { msg.textContent = ''; refresh(e.target); });
        refresh(null);
        let sent = false;
        const go = () => {
          if (sent) return;
          const r = E2.answer(run, live().filter((b) => b.checked).map((b) => b.value), false);
          if (r.error) {
            msg.textContent = r.error === 'many' && d.max ? `Choose up to ${d.max}.` : d.id === 'exp' && none ? `Tick at least one, or choose \u201C${none.name}\u201D, to carry on.` : multi ? 'Choose at least one to carry on.' : 'Choose the one that fits best to carry on.';
            return;
          }
          sent = true; next();
        };
        form.addEventListener('submit', (e) => { e.preventDefault(); go(); });
        announce(`Question ${d.n}.`);
      }
      const next = () => { S().setActive('assess', run); ask(); };
      ui.actions['kt-back'] = () => { if (run && E2.back(run)) { shown = 0; S().setActive('assess', run); ask(); } };
      ui.actions['kt-unsure'] = () => { if (run && !E2.answer(run, [], true).error) next(); };

      /* ---------- finishing: it is saved, and the result is shown here ---------- */
      function finish() {
        const out = S().recordAssessment(E2.result(run));
        run = null; S().saveNow();
        if (!out) { put(html`${head('Knowledge Check-in', 'Something went wrong with your answers. Please try again.', 'Oops')}<div class="btn-row"><button class="btn btn-primary btn-lg" type="button" data-action="kt-start" id="kt-go">Start again</button></div>`, '#kt-h'); return; }
        if (ui.pipRefresh) ui.pipRefresh();
        result(out);
        if (out.levelUp || (out.newBadges && out.newBadges.length)) ui.celebrate({ levelUp: out.levelUp, newBadges: out.newBadges });
      }
      function result(out) {
        const a = profile().assessment, now = stageOf(a.stage), prev = a.prev ? stageOf(a.prev.stage) : null, made = E2.packs(a), why = whyList(a);
        const itPath = a.it && FD.lib.pathById ? FD.lib.pathById.it || null : null, itLv = itPath ? itLevel(a.it) : 0;
        const libLock = lockOf('/library'), packLock = lockOf('/packs'), badges = (out.newBadges || []).map((b) => b.name);
        const move = !prev ? 'Your first Knowledge Check-in' : a.stage > a.prev.stage ? `Up from ${prev.name}` : a.stage < a.prev.stage ? `You were on ${prev.name} last time` : 'Staying on this pathway';
        const steps = stages().map((pw, i) => {
          const state = i < a.stage ? 'done' : i === a.stage ? 'now' : 'todo';
          return html`<li class="lp-step is-${state} c-${pw.color}"${attrs({ 'aria-current': state === 'now' ? 'step' : null })}><span class="lp-dot" aria-hidden="true">${FD.icon(state === 'done' ? 'check' : pw.icon, { size: 20 })}</span><span class="lp-name">${pw.name}</span><span class="lp-state">${state === 'done' ? 'Done' : state === 'now' ? 'You are here' : 'Ahead'}</span></li>`;
        });
        const packRow = (pk) => {
          const feats = pk.items.filter((x) => x.kind === 'feature').length;
          return html`<li class="lp-pack c-${pk.color}"><span class="lp-pack-ic" aria-hidden="true">${FD.icon(pk.icon || 'package', { size: 22 })}</span><div><strong>${pk.name}</strong><span>${pk.blurb}</span><small>${plural(feats, 'feature')}, ${plural(pk.items.length, 'puzzle')}</small></div></li>`;
        };
        put(html`<header class="kt-head">
            <span class="kt-pip" aria-hidden="true">${FD.pip('cheer', { size: 72 })}</span>
            <div class="kt-head-text"><p class="eyebrow">All done</p><h1 id="kt-done-h">Thanks! Here\u2019s your Learning Pathway</h1><p class="muted">Based on your Knowledge Check-in today.</p></div>
          </header>
          <section class="card kt-card lp-card c-${now.color}" id="kt-result" aria-labelledby="lp-name">
            <div class="lp-top">
              <span class="lp-ic" aria-hidden="true">${FD.icon(now.icon, { size: 34 })}</span>
              <div><p class="eyebrow">Stage ${a.stage + 1} of ${stages().length}</p><h2 id="lp-name">${now.name}</h2><p class="lp-blurb">${now.blurb}</p></div>
            </div>
            <p class="lp-move">${FD.icon(prev && a.stage > a.prev.stage ? 'up' : 'flag', { size: 16 })}<span>${move}</span></p>
            <ol class="lp-steps" aria-label="Learning Pathway stages">${steps}</ol>
            ${itLv ? html`<p class="lp-it c-${itPath.color}"><span class="lp-it-dot" aria-hidden="true">${FD.icon(itPath.icon, { size: 16 })}</span><span class="lp-it-text"><strong>${itPath.name}:</strong> <span class="lp-it-level is-l${itLv}">${FD.pathway.itLevels[itLv - 1]}</span> <span class="lp-it-say">${IT_SAY[itLv - 1]}</span></span></p>` : ''}
          </section>
          ${out.xp ? html`<p class="note c-green kt-note">${FD.icon('star', { size: 18 })}<span><strong>+${out.xp} XP</strong> for finishing your Knowledge Check-in.</span></p>` : html`<p class="note c-blue kt-note">${FD.icon('refresh', { size: 18 })}<span>You\u2019ve had this month\u2019s XP already, so this check-in earned none. Your packs are made fresh from your new answers.</span></p>`}
          ${badges.length ? html`<p class="note c-yellow kt-note" id="kt-badges">${FD.icon('medal', { size: 18 })}<span><strong>${badges.length === 1 ? 'New badge' : 'New badges'}:</strong> ${badges.join(', ')}</span></p>` : ''}
          ${why.length ? html`<section class="card kt-card" aria-labelledby="lp-why-h">
            <h2 class="kt-h" id="lp-why-h">${FD.icon('bulb', { size: 22 })}Why this pathway</h2>
            <ul class="kt-why" id="lp-why">${why.map((w) => html`<li>${FD.icon('check', { size: 18 })}<span>${w}</span></li>`)}</ul>
          </section>` : ''}
          ${made.length ? html`<section class="card kt-card" id="lp-packs" aria-labelledby="lp-packs-h">
            <h2 class="kt-h" id="lp-packs-h">${FD.icon('package', { size: 22 })}Made for you</h2>
            <p>${made.length === 1 ? 'I\u2019ve made a pack from your answers.' : `I\u2019ve made ${made.length} packs from your answers.`} ${packLock ? 'They\u2019ll be waiting under Packs once you\u2019ve tried your first Daily Challenge.' : 'They\u2019re waiting under Packs.'}</p>
            <ul class="lp-packs">${made.map(packRow)}</ul>
            ${packLock ? '' : html`<div class="btn-row"><a class="btn btn-ghost" href="#/packs" id="kt-open-packs">${FD.icon('package', { size: 18 })}See my packs</a></div>`}
          </section>` : ''}
          <div class="btn-row lp-cta">${libLock
            ? (FD.u.isWeekend(FD.u.dateKey()) ? html`<a class="btn btn-primary btn-lg" href="#/free" id="kt-open-next">Try Free Play</a>` : html`<a class="btn btn-primary btn-lg" href="#/daily" id="kt-open-next">Play today\u2019s Daily Challenge</a>`)
            : html`<a class="btn btn-primary btn-lg" href="#/library" id="kt-open-library">${FD.icon('book', { size: 20 })}Open the Feature Library</a>`}</div>
          ${libLock ? html`<p class="muted lp-after">${libLock.text}</p>` : ''}`, '#kt-done-h');
      }

      const fresh = () => {
        run = E2.start(profile().assessment); shown = 0; S().setActive('assess', run);
        /* a refresh half-way through must pick the check-in up, not begin another */
        if (ctx && ctx.query && (ctx.query.start || ctx.query.monthly)) { try { history.replaceState(null, '', '#/knowledge'); } catch (e) { /* the address stays as it is */ } }
        route();
      };
      ui.actions['kt-start'] = fresh;
      ui.actions['kt-resume'] = () => { shown = 0; route(); };

      function route() { if (!run) intro(); else ask(); }
      /* a saved check-in: pick it up, or start over. ?start=1 begins a new one, ?monthly=1 comes from Pip's popup (straight to the questions, unless one is waiting). */
      if (ctx && ctx.query && ctx.query.start) fresh();
      else if (run && run.ans.length) resume();
      else if (ctx && ctx.query && ctx.query.monthly) fresh();
      else { run = null; route(); }
    }
  };
})();
