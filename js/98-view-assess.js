/* PLAIGROUND · Knowledge Check-in: the screens (the engine is js/67-assess.js, the questions are in js/67-assess-bank.js, the setup is `assessment` in js/05-config.js).
   An intro, then the questions one at a time: the ones about the player (the Copilot experiences they have used, in groups; how they use Copilot at the moment, in a first check-in, only when they have not used it yet; what they can use at work and what they want from it, in the first check-in only: at most 8 goals; for a player who has finished every learning pathway, which pathways to look back at) and scenarios that
   follow their answers. How many there are depends on the answers, so the bar is an estimate and the number only counts up. Nothing is said about right or wrong while they answer, and every
   question waits for its Next button: the only answer that moves on by itself is "I'm not sure". A check-in that is left part-way is saved (profile.active.assess), and waits to be picked up.
   It ends on its own result screen: the Learning Pathway they are on and why, a row of tiles for the stages (with Governance & Security as a sixth tile beside them, only for whoever's work switches that
   pathway on and a check-in that asked about it), the XP it earned (once a month), any new badges, a "Review your answers" control (what they picked in each knowledge question and what was right, kept
   in memory only: the result screen cannot be drawn again, and nothing about the review is saved) and the packs made for them. The Feature Library
   (js/95-view-book.js) keeps the journey and its timeline. FD.assessUI.monthly() is the popup Pip opens on the Home page: the first time (nobody has done a check-in yet) and then monthly. */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, flat, $, announce, attrs, plural } = FD.u;
  const ui = FD.ui;

  const A = () => FD.config.assessment, E = () => FD.assess, S = () => FD.store;
  /* the full list of stages, whatever the player can use: FD.lib.stages holds only the open ones (see js/21-access.js), and a saved stage counts from the full list */
  const stages = () => (FD.lib && (FD.lib.allStages || FD.lib.stages)) || [];
  /* a stage saved while a pathway was open can be above the highest one the player can use now (it is kept as saved, so turning the access back on restores it): what is shown is the highest they can use */
  const stageShown = (st) => { const n = Math.max(0, Math.round(+st) || 0); const E1 = FD.assess; return E1 && typeof E1.lastOk === 'function' ? Math.min(n, E1.lastOk()) : n; };
  const stageOf = (i) => { const L = stages(); return L[Math.max(0, Math.min(L.length - 1, Math.round(+i) || 0))] || { id: '', name: 'Copilot', blurb: '', color: 'blue', icon: 'sparkle' }; };
  const lockOf = (path) => (FD.gates && FD.gates.lockFor ? FD.gates.lockFor(path) : null);
  const whyList = (a) => (Array.isArray(a.why) ? a.why : a.why ? [String(a.why)] : []);
  /* "check-in" has a hyphen, and a heading must not break there */
  const keep = (s) => String(s).split(/(check-in)/).map((p) => (p === 'check-in' ? html`<span class="kt-nb">check-in</span>` : p));
  /* how the player did on the Governance & Security scenarios (only asked when their work switches that pathway on): 1 Just starting, 2 Building up, 3 Confident, 0 when none were asked.
     The level and its name come from FD.pathway.itLevel and FD.pathway.itLevels (js/45-pathway.js), so the Feature Library always shows the same level as this page. */
  const itLevel = (it) => FD.pathway.itLevel(it || null);

  /* ---------- the review of the answers, at the end: the same look as the review at the end of Scenario Match and Prompt Pick (css/review.css), one entry for each knowledge question in the order they were asked.
     It is drawn from FD.assess.review, which uses the marks the result used, so it always agrees with the result. It shows no score, and nothing in it is saved. ---------- */
  const RV_STATE = { right: ['check', 'Right', 'is-right'], part: ['info', 'Partly right', 'is-part'], wrong: ['x', 'Not right', 'is-no'], unsure: ['minus', 'You weren\u2019t sure', 'is-unsure'] };
  const rvOpt = (o) => (o.f && FD.quizUI && FD.quizUI.featChip && FD.lib.byId[o.f] ? html`<div class="ar-opt">${FD.quizUI.featChip(FD.lib.byId[o.f], o.name)}</div>` : html`<p class="ar-prompt">${o.name}</p>`);
  const rvCard = (cls, pill, icon, tag, o, extra) => html`<li class="ar-card ${cls}"><p class="ar-card-h">${pill ? html`<span class="ar-pn">${pill}</span>` : ''}<span class="ar-tag">${FD.icon(icon, { size: 14 })}${tag}</span></p>${rvOpt(o)}${extra || ''}</li>`;
  /* one plain sentence on how the question went */
  function rvSum(e) {
    const picked = e.opts.filter((o) => o.picked), good = e.opts.filter((o) => o.ok).length, hits = picked.filter((o) => o.ok).length, wrong = picked.length - hits;
    if (e.state === 'unsure') return 'You weren\u2019t sure on this one.';
    if (!e.multi) return e.state === 'right' ? 'You picked the best answer.' : e.state === 'part' ? 'You picked a fair answer, but not the best one.' : 'You picked an answer that wasn\u2019t right.';
    if (hits === good && !wrong) return 'You ticked every right answer, and nothing else.';
    const left = !hits ? (good === 1 ? 'You didn\u2019t tick the right answer' : 'You didn\u2019t tick any of the right answers') : hits === good ? 'You ticked every right answer' : `You ticked ${hits} of the ${good} right answers`;
    return `${left}${wrong ? `, and ${wrong} that ${wrong === 1 ? 'wasn\u2019t' : 'weren\u2019t'} right` : ''}.`;
  }
  function rvRound(e) {
    const st = RV_STATE[e.state] || RV_STATE.wrong, best = e.opts.filter((o) => o.ok), pick = e.opts.find((o) => o.picked), hit = !!pick && pick.ok;
    const kind = e.it ? e.path : e.which ? 'Which feature?' : e.multi ? 'Choose all that apply' : 'Scenario';
    const why = [e.why ? html`<p class="ar-why"><span class="ar-why-l">Why it works:</span> ${e.why}</p>` : '', e.about ? html`<p class="ar-why"><span class="ar-why-l">About ${e.about.name}:</span> ${e.about.text}</p>` : ''];
    let cards;
    if (!e.multi) {
      const fair = e.state === 'part';
      cards = [];
      if (pick) cards.push(rvCard(hit ? 'is-best' : fair ? 'is-part' : 'is-wrong', 'Your answer', hit ? 'check' : fair ? 'info' : 'x', hit ? 'The best answer' : fair ? 'A fair answer, not the best' : 'Not right', pick, hit ? why : ''));
      if (!hit) best.forEach((o) => cards.push(rvCard('is-best', '', 'check', 'The best answer', o, why)));
    } else {
      cards = e.opts.filter((o) => o.picked || o.ok).map((o) => (o.picked ? rvCard(o.ok ? 'is-best' : 'is-wrong', 'You ticked this', o.ok ? 'check' : 'x', o.ok ? 'Right' : 'Not right', o) : rvCard(e.u ? 'is-best' : 'is-missed', e.u ? '' : 'Not ticked', 'check', 'Right answer', o)));
    }
    return html`<li class="ar-round ${st[2]}" data-id="${e.id}" data-state="${e.state}">
        <div class="ar-top"><h3 class="ar-rh">Question ${e.n} <span class="kt-ar-kind">${kind}</span></h3><span class="ar-result ${st[2]}">${FD.icon(st[0], { size: 16 })}${st[1]}</span></div>
        <p class="ar-sit">${e.q}</p>
        <p class="kt-ar-sum">${rvSum(e)}</p>
        <ol class="ar-cards" aria-label="${e.multi ? 'The answers you ticked and the right answers' : 'Your answer and the best answer'}">${cards}</ol>
        ${e.multi ? why : ''}</li>`;
  }
  /* The "Review your answers" control and its panel: a button with aria-expanded that opens one entry per question (the same markup and ids as the review at the end of a game, so it is opened by the same
     'ar-toggle' action). Gives '' when there is nothing to review (a player just getting started has no scenarios), so then there is no control, and it never throws. */
  function reviewSection(list) {
    try {
      if (!Array.isArray(list) || !list.length) return '';
      return html`<div class="ar kt-ar" id="ar">
        <h2 class="ar-h" id="ar-h"><button class="ar-toggle" type="button" id="ar-toggle" data-action="ar-toggle" aria-expanded="false" aria-controls="ar-panel">
          <span class="ar-ic" aria-hidden="true">${FD.icon('eye', { size: 20 })}</span>
          <span class="ar-t"><strong>Review your answers</strong><span class="ar-sub">See what you picked in each question, and what was right.</span></span>
          <span class="ar-state" aria-hidden="true"></span><span class="ar-chev" aria-hidden="true">${FD.icon('chevdown', { size: 20 })}</span></button></h2>
        <div class="ar-panel" id="ar-panel" hidden><p class="kt-ar-intro">This is just for looking back. It doesn\u2019t change your pathway or your stats.</p><ol class="ar-list">${list.map(rvRound)}</ol></div></div>`;
    } catch (err) { if (typeof console !== 'undefined') console.warn('The answer review could not be drawn:', err); return ''; }
  }
  ui.actions['ar-toggle'] = ui.actions['ar-toggle'] || ((btn) => {
    const panel = document.getElementById(btn.getAttribute('aria-controls')); if (!panel) return;
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open)); panel.hidden = !open;
  });

  /* ---------- the popup Pip opens on the Home page: the first time, and then once a month. Putting it off costs nothing. ---------- */
  function monthly() {
    const s = S(), a = s.profile().assessment, first = !a, xpDue = s.checkinXpDue(), xp = A().xp, now = a ? stageOf(stageShown(a.stage)) : null;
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
        const a = profile().assessment, first = !a, now = a ? stageOf(stageShown(a.stage)) : null, xpDue = S().checkinXpDue(), fl = E2.flow(a);
        const back = lockOf('/library') ? ['#/', 'Back home'] : ['#/library', 'Back to the Feature Library'];
        const gov = FD.pathway && FD.pathway.itOn && FD.pathway.itOn() ? ` Your work includes managing and securing technology, so you\u2019ll also get a few scenarios on ${(FD.lib.pathById.it || {}).name || 'Governance & Security'}.` : '';
        /* the first bullet follows what this player is asked (see `flow` in js/67-assess.js): one question about them, never two that say the same thing */
        const about = first
          ? li('user', 'About your Copilot use.', `Which Copilot experiences you\u2019ve tried (they come in groups, like Word, PowerPoint or Excel), and what you want most from Copilot. ${fl.access ? 'Say what you can use at work, so we only show you what is relevant. ' : ''}If you haven\u2019t used Copilot yet, I\u2019ll also ask how you use it. Just pick your answers, there\u2019s nothing to type.`)
          : fl.done
            ? li('refresh', 'Look back, if you like.', 'You\u2019ve finished every learning pathway. Pick any pathway you\u2019d like to look back at, or choose none. The questions are a step harder now.')
            : fl.all
              ? li('refresh', 'Anything to relook at?', 'You\u2019ve ticked every group of Copilot experiences already, so tick any you\u2019d like another look at, or choose none.')
              : li('refresh', 'What\u2019s new since last time.', 'Tick any new Copilot experiences you\u2019ve tried, or choose nothing new. What you ticked before stays ticked, and you can ask for another look at any of it.');
        put(html`${head('Knowledge Check-in', first
            ? 'Let\u2019s find your place on the Copilot Learning Pathway, so your puzzles and packs fit you.'
            : `You\u2019re on ${now.name}. I\u2019ll check you still know it, then see how far past it you\u2019ve come.`, first ? 'Your Learning Pathway' : 'Check in again')}
          <section class="card kt-card" aria-labelledby="kt-how">
            <h2 id="kt-how">How it works</h2>
            <ul class="kt-list">
              ${about}
              ${li('target', 'It follows your answers.', first
                ? `Haven\u2019t really used Copilot yet? There are no scenarios to answer. Further along? You\u2019ll get a few scenarios on each pathway, until I can see where you are.${gov}`
                : fl.done
                  ? `You\u2019ve finished every pathway, so the questions are a step harder, with a few more on any pathway you choose to look back at. You stay where you are, and if something has slipped I\u2019ll make a pack to touch it up.${gov}`
                  : `I\u2019ll start with ${now.name} to see you still know it, then try the next pathway up to see if you\u2019re ready to move on. You never move down: if something has slipped, I\u2019ll make a pack to touch it up.${gov}`)}
              ${li('book', 'Which feature fits the job?', 'Some questions ask which Copilot feature you\u2019d use for a task. They\u2019re the same features you\u2019ll meet in the games, so the ones you miss lead your packs.')}
              ${li('check', 'No score and no pressure.', 'Not sure? Choose \u201CI\u2019m not sure\u201D. You won\u2019t be told what was right or wrong along the way, but you can review your answers at the end.')}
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
        const multi = d.type === 'multi', pre = d.pick || [], scenario = d.kind === 'scenario', plain = d.sentences, later = d.id === 'exp' && !d.first && !d.paths, T = A().tags;
        const none = d.opts.find((o) => o.exclusive);
        /* a later check-in's experiences: what an earlier check-in had ticked stays ticked, in grey, and cannot be changed (it records what the player has tried); a separate box under the list, "I'd like another look at
           something I've already tried", opens that same set to choose from, one by one, for another look. When nothing new is left to tick (`d.again`) there is nothing to lock: every experience is offered for another look. */
        const locks = later && !d.again, olds = d.opts.filter((o) => o.prev), look = locks && olds.length > 0, L = A().ask.expLook;
        shown = Math.max(shown, d.progress || 0);
        const pct = Math.round(shown * 100);
        const option = (o, name, locked) => {
          const on = locked || pre.includes(o.id);
          /* colour is never the only cue: a locked one says "Already ticked" (and for a screen reader "in an earlier check-in"); when everything was ticked before, a ticked one says "Look at this again" (it keeps its room whether ticked or not, so nothing moves when it is ticked) */
          const label = locked ? html` <span class="kt-tag kt-tag-done">${T.done}<span class="sr-only">${T.doneSr}</span></span>` : !later || o.exclusive || !o.prev ? ''
            : html` <span class="kt-tag kt-tag-again">${T.again}</span>`;
          return html`<label class="kt-opt${on && !locked ? ' is-on' : ''}${o.prev ? ' is-prev' : ''}${locked ? ' is-locked' : ''}${o.exclusive ? ' is-none' : ''}"><input type="${multi ? 'checkbox' : 'radio'}" name="${name || 'kt-v'}" value="${o.id}"${attrs({ checked: on, disabled: locked, 'data-locked': locked ? '1' : false, 'data-prev': o.prev ? '1' : false, 'data-exclusive': o.exclusive ? '1' : false, 'data-all': d.access && o.id === 'notsure' ? '1' : false })} aria-describedby="kt-hint"><span class="kt-opt-t">${plain ? html`<span class="kt-opt-line">${o.name}${label}</span>` : html`<strong>${o.name}${label}</strong>${o.text ? html`<span>${o.text}</span>` : ''}`}</span></label>`;
        };
        const list = html`<div class="kt-opts${plain ? ' is-sentences' : d.id === 'exp' || d.access ? ' is-compact' : ''}${d.access ? ' is-access' : ''}${d.id === 'goals' ? ' is-goals' : ''}">${d.opts.map((o) => option(o, 'kt-v', locks && o.prev))}</div>`;
        const lookOn = look && olds.some((o) => pre.includes(o.id));
        const lookBox = !look ? '' : html`<div class="kt-look" id="kt-look">
                <label class="kt-opt kt-look-opt${lookOn ? ' is-on' : ''}"><input type="checkbox" id="kt-look-on" value="look" aria-controls="kt-look-list"${attrs({ checked: lookOn })}><span class="kt-opt-t"><span class="kt-opt-line">${L.box}</span></span></label>
                <div class="kt-look-list" id="kt-look-list" role="group" aria-labelledby="kt-look-h"${attrs({ hidden: !lookOn })}><p class="kt-hint kt-look-h" id="kt-look-h">${L.which}</p><div class="kt-opts is-compact">${olds.map((o) => option(Object.assign({}, o, { prev: false, text: '' }), 'kt-again', false))}</div></div>
              </div>`;
        const kind = KIND[d.topic] || KIND.about;
        put(html`<div class="kt-prog" id="kt-prog"><p class="kt-prog-n" id="kt-n">Question ${d.n}</p><div class="kt-bar" role="progressbar" aria-label="How far through the check-in you are (an estimate)" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-valuetext="About ${pct} percent of the way through"><i style="width:${Math.max(4, pct)}%"></i></div></div>
          <form class="card kt-card" id="kt-form" novalidate aria-labelledby="kt-q">
            <p class="kt-kind"><span class="chip c-${kind[1]}">${kind[0]}</span></p>
            <fieldset class="kt-set">
              <legend class="kt-q" id="kt-q">${keep(d.q)}</legend>
              <p class="kt-hint" id="kt-hint">${keep(d.hint)}</p>
              ${list}
              ${lookBox}
              <p class="kt-msg" id="kt-msg" role="alert"></p>
            </fieldset>
            <div class="btn-row kt-actions">${d.n > 1 ? html`<button class="btn btn-ghost" type="button" data-action="kt-back" id="kt-back">Back</button>` : ''}${scenario ? html`<button class="btn btn-ghost" type="button" data-action="kt-unsure" id="kt-unsure">I\u2019m not sure</button>` : ''}<button class="btn btn-primary" type="submit" id="kt-next">${d.last ? 'Finish' : d.optional ? 'Skip' : 'Next'}</button></div>
          </form>`, '#kt-q');
        S().setActive('assess', run);
        const form = $('#kt-form', main), msg = $('#kt-msg', main), nextBtn = $('#kt-next', main);
        const boxes = () => Array.from(form.querySelectorAll('input[name="kt-v"]')).filter((b) => !b.dataset.locked);
        const looks = () => Array.from(form.querySelectorAll('input[name="kt-again"]')), lookToggle = $('#kt-look-on', form), lookList = $('#kt-look-list', form);
        const live = boxes;
        /* the choices on screen: a box is ticked or not (one that was locked is not a choice), one that stands alone ("I haven't used Copilot yet", "Nothing new for now") clears the rest (the "another look" box too), any other
           tick clears it, and a limit (up to 3 goals) switches the others off. The "another look" box shows its own list while it is ticked, and unticking it clears that list. An optional question says Skip until something is chosen. */
        const refresh = (changed) => {
          if (multi && changed && changed.checked) {
            const alone = boxes().find((b) => b.dataset.exclusive);
            if (changed.dataset.exclusive) { boxes().forEach((b) => { if (b !== changed) b.checked = false; }); if (lookToggle) lookToggle.checked = false; } else if (alone) alone.checked = false;
          }
          /* the access question: "I'm not sure, show me everything" ticks every box, and unticking any box clears it */
          const every = d.access ? boxes().find((b) => b.dataset.all) : null;
          if (every && changed) { if (changed === every) boxes().forEach((b) => { b.checked = every.checked; }); else if (!changed.checked) every.checked = false; }
          if (lookToggle) { if (!lookToggle.checked) looks().forEach((b) => { b.checked = false; }); lookList.hidden = !lookToggle.checked; }
          boxes().concat(looks(), lookToggle ? [lookToggle] : []).forEach((b) => b.closest('.kt-opt').classList.toggle('is-on', b.checked));
          if (d.max) { const full = live().filter((b) => b.checked).length >= d.max; live().forEach((b) => { b.disabled = full && !b.checked; b.closest('.kt-opt').classList.toggle('is-off', b.disabled); }); }
          if (d.optional && !d.last) nextBtn.textContent = live().some((b) => b.checked) ? 'Next' : 'Skip';
        };
        form.addEventListener('change', (e) => { msg.textContent = ''; refresh(e.target); });
        refresh(null);
        let sent = false;
        const go = () => {
          if (sent) return;
          const ids = live().filter((b) => b.checked).map((b) => b.value), more = looks().filter((b) => b.checked).map((b) => b.value);
          if (lookToggle && lookToggle.checked && !more.length) { msg.textContent = L.none; return; }
          const r = E2.answer(run, ids.concat(more), false);
          if (r.error) {
            msg.textContent = r.error === 'many' && d.max ? `Choose up to ${d.max}.` : d.access ? A().ask.access.error : d.id === 'exp' && none ? (!d.first ? `Tick something, or choose \u201C${none.name}\u201D, to carry on.` : `Tick at least one, or choose \u201C${none.name}\u201D, to carry on.`) : multi ? 'Choose at least one to carry on.' : 'Choose the one that fits best to carry on.';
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
        /* the review is worked out from the answers before the run is put away: it is kept only for the result screen, and nothing about it is saved */
        const rev = E2.review(run);
        const out = S().recordAssessment(E2.result(run));
        run = null; S().saveNow();
        if (!out) { put(html`${head('Knowledge Check-in', 'Something went wrong with your answers. Please try again.', 'Oops')}<div class="btn-row"><button class="btn btn-primary btn-lg" type="button" data-action="kt-start" id="kt-go">Start again</button></div>`, '#kt-h'); return; }
        if (ui.pipRefresh) ui.pipRefresh();
        result(out, rev);
        if (out.levelUp || (out.newBadges && out.newBadges.length)) ui.celebrate({ levelUp: out.levelUp, newBadges: out.newBadges });
      }
      function result(out, rev) {
        const a = profile().assessment, cs = stageShown(a.stage), now = stageOf(cs), ps = a.prev ? stageShown(a.prev.stage) : 0, prev = a.prev ? stageOf(ps) : null, made = E2.packs(a), why = whyList(a);
        const itPath = a.it && FD.lib.pathById ? FD.lib.pathById.it || null : null, itLv = itPath ? itLevel(a.it) : 0, itWord = itLv ? FD.pathway.itLevels[itLv - 1] : '';
        const libLock = lockOf('/library'), packLock = lockOf('/packs'), badges = (out.newBadges || []).map((b) => b.name);
        const move = !prev ? 'Your first Knowledge Check-in' : cs > ps ? `Up from ${prev.name}` : 'Staying on this pathway';
        /* only the pathways they can use (FD.access): the one they are on always shows */
        const open = stages().map((pw, i) => ({ pw, i })).filter((x) => x.i === cs || !(FD.access && typeof FD.access.pathwayOk === 'function') || FD.access.pathwayOk(x.pw.id) !== false);
        /* the stages: a tick on the ones passed, "You are here" on the current one, and words only for screen readers on the rest */
        const steps = open.map(({ pw, i }) => {
          const state = i < cs ? 'done' : i === cs ? 'now' : 'todo';
          return html`<li class="lp-step is-${state} c-${pw.color}"${attrs({ 'aria-current': state === 'now' ? 'step' : null })}><span class="lp-dot" aria-hidden="true">${FD.icon(state === 'done' ? 'check' : pw.icon, { size: 20 })}</span><span class="lp-name">${pw.name}</span>${state === 'now' ? html`<span class="lp-state">You are here</span>` : html` <span class="sr-only">${state === 'done' ? 'Passed.' : 'Still ahead.'}</span>`}</li>`;
        });
        /* Governance & Security is not a stage: it is a sixth tile after the five, set apart by a line, with the level they showed where "You are here" goes */
        const itTile = itLv ? html`<li class="lp-step is-it is-l${itLv} c-${itPath.color}"><span class="lp-dot" aria-hidden="true">${FD.icon(itPath.icon, { size: 20 })}</span><span class="lp-name" aria-hidden="true">${itPath.name}</span><span class="lp-state" aria-hidden="true">${itWord}</span> <span class="sr-only">${itPath.name}: ${itWord}.</span></li>` : '';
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
              <div><p class="eyebrow">Stage ${open.findIndex((x) => x.i === cs) + 1} of ${open.length}</p><h2 id="lp-name">${now.name}</h2><p class="lp-blurb">${now.blurb}</p></div>
            </div>
            <p class="lp-move">${FD.icon(prev && cs > ps ? 'up' : 'flag', { size: 16 })}<span>${move}</span></p>
            <ol class="lp-steps${itLv ? ' has-it' : ''}" aria-label="${itLv ? 'Learning Pathway stages, and your Governance & Security level beside them' : 'Learning Pathway stages'}">${steps}${itTile}</ol>
          </section>
          ${out.xp ? html`<p class="note c-green kt-note">${FD.icon('star', { size: 18 })}<span><strong>+${out.xp} XP</strong> for finishing your Knowledge Check-in.</span></p>` : html`<p class="note c-blue kt-note">${FD.icon('refresh', { size: 18 })}<span>You\u2019ve had this month\u2019s XP already, so this check-in earned none. Your packs are made fresh from your new answers.</span></p>`}
          ${badges.length ? html`<p class="note c-yellow kt-note" id="kt-badges">${FD.icon('medal', { size: 18 })}<span><strong>${badges.length === 1 ? 'New badge' : 'New badges'}:</strong> ${badges.join(', ')}</span></p>` : ''}
          ${why.length ? html`<section class="card kt-card" aria-labelledby="lp-why-h">
            <h2 class="kt-h" id="lp-why-h">${FD.icon('bulb', { size: 22 })}Why this pathway</h2>
            <ul class="kt-why" id="lp-why">${why.map((w) => html`<li>${FD.icon('check', { size: 18 })}<span>${w}</span></li>`)}</ul>
          </section>` : ''}
          ${reviewSection(rev)}
          ${made.length ? html`<section class="card kt-card" id="lp-packs" aria-labelledby="lp-packs-h">
            <h2 class="kt-h" id="lp-packs-h">${FD.icon('package', { size: 22 })}Made for you</h2>
            <p>${made.length === 1 ? 'I\u2019ve made a pack from your answers.' : `I\u2019ve made ${made.length} packs from your answers.`} ${packLock ? 'They\u2019ll be waiting under Packs once you\u2019ve tried your first Daily Challenge.' : 'They\u2019re waiting under Packs.'}</p>
            <ul class="lp-packs">${made.map(packRow)}</ul>
            ${packLock ? '' : html`<div class="btn-row"><a class="btn btn-ghost" href="#/packs" id="kt-open-packs">${FD.icon('package', { size: 18 })}See my packs</a></div>`}
          </section>` : ''}
          <div class="btn-row lp-cta">${libLock
            ? (FD.u.isWeekend(FD.u.dateKey()) ? html`<a class="btn btn-primary btn-lg" href="#/free" id="kt-open-next">Try Free Play</a>` : html`<a class="btn btn-primary btn-lg" href="#/daily" id="kt-open-next">Play today\u2019s Daily Challenge</a>`)
            : html`<a class="btn btn-primary btn-lg" href="#/library" id="kt-open-library">${FD.icon('book', { size: 20 })}Open the Feature Library</a>`}</div>`, '#kt-done-h');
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
