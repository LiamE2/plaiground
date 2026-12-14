/* PLAIGROUND · Home + Daily Challenge views.
   The Daily Challenge is one puzzle a weekday, the same for everyone, and it can be any of the three game modes:
   a Feature Hunt, a Scenario Match question or a Prompt Pick question. */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, flat, $ } = FD.u;
  const ui = FD.ui;

  /* "Daily Challenge #23 · Monday 16 November". A weekend has no challenge, so it has no number either. */
  const dailyTitle = (key) => { const n = FD.daily.number(key); return `Daily Challenge${n ? ' #' + n : ''} \u00B7 ${FD.u.fmtDateLong(key)}`; };

  /* what each kind of day asks (the daily card on the home screen) */
  const ASKS = {
    hunt: 'Five hints, one Copilot feature. Which one is it?',
    match: 'A real work scenario and four Copilot features. Which one fits best?',
    prompt: 'Put four prompts in order, from strongest to weakest.'
  };

  /* Fridays and weekends: remind players with a streak that a weekend never breaks a Daily streak (no streak, nothing to protect) */
  function weekendNote(streak, key) {
    if (!FD.daily.weekendSafeDay(key) || !(streak > 0)) return '';
    const weekend = FD.u.isWeekend(key);
    const text = weekend ? `Your ${streak}-day streak is safe. Weekends never reset it.` : `Weekend ahead: your ${streak}-day streak won\u2019t reset on Saturday or Sunday.`;
    return html`<p class="weekend-note">${FD.icon('shield', { size: 18 })}<span>${text}</span></p>`;
  }

  /* a streak pause that is running (set from the profile): the streak is on hold until its last day */
  function pauseNote() {
    const st = FD.store.pauseState();
    if (st.kind !== 'active') return '';
    return html`<p class="weekend-note pause-note">${FD.icon('snow', { size: 18 })}<span>Your streak is paused until ${FD.u.fmtDateShort(st.end)}. <a href="#/profile">Change your pause</a></span></p>`;
  }

  /* The revolver in the hero: the four game modes take turns in one small pill, sliding up every few seconds, and each is a link to that mode. It stops while the pointer or focus is on it, and does
     not turn by itself at all for anyone who prefers reduced motion (the little arrow still turns it by hand). Only the showing mode can be tabbed to. */
  const REEL = [
    { name: 'Feature Hunt', href: '#/hunt', icon: 'search' },
    { name: 'Scenario Match', href: '#/match', icon: 'puzzle' },
    { name: 'Prompt Pick', href: '#/prompts', icon: 'flask' },
    { name: 'Packs', href: '#/packs', icon: 'package' }
  ];
  function startReel(main) {
    const reel = main.querySelector('.hero-reel'); if (!reel) return undefined;
    const items = Array.from(reel.querySelectorAll('.reel-item')), still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let i = 0, hold = false, timer = null;
    const show = (n) => {
      const next = (n + items.length) % items.length; if (next === i) return;
      items[i].classList.remove('is-on'); items[i].classList.add('is-out');
      const gone = items[i]; setTimeout(() => gone.classList.remove('is-out'), 700);
      items[next].classList.add('is-on'); i = next;
    };
    const next = reel.querySelector('.reel-next');
    if (next) next.addEventListener('click', () => show(i + 1));
    reel.addEventListener('pointerenter', () => { hold = true; }); reel.addEventListener('pointerleave', () => { hold = false; });
    reel.addEventListener('focusin', () => { hold = true; }); reel.addEventListener('focusout', () => { hold = false; });
    /* every mode, Feature Hunt (showing when Home opens) included, takes the same turn */
    const TURN = 3800, FIRST = TURN, tick = () => { if (!hold && !document.hidden) show(i + 1); timer = setTimeout(tick, TURN); };
    if (!still) timer = setTimeout(tick, FIRST);
    return () => { if (timer) clearTimeout(timer); };
  }

  /* ---------- HOME ---------- */
  /* Home is drawn the moment the feature library is in. The Daily card and the monthly spotlight need the Scenario Match and Prompt Pick questions and the Daily plan, which are read just after
     (js/99-app.js), so until then each holds its place with a quiet outline of the same size, and fill() swaps the real ones in. */
  function dailySection() {
    const today = FD.u.dateKey();
    const info = FD.daily.info(today);
    const res = FD.store.dailyResult(today);
    const act = info.weekend ? null : FD.store.getActive('daily:' + today);
    const inProgress = !res && !!act;
    const streak = FD.store.dailyStreak();
    const kind = info.kind || 'hunt';
    const kindChip = ui.kindChip(kind);
    let dailyState, dailyCta, chips;
    if (info.weekend) {
      chips = html`<span class="chip chip-solid c-blue">Weekend break</span>`;
      dailyState = html`<p class="daily-msg">${FD.icon('calendar', { size: 20 })}<span>There\u2019s no Daily Challenge on Saturdays and Sundays. See you on Monday! In the meantime, try Free Play or a Pack.</span></p>`;
      dailyCta = html`<a class="btn btn-primary btn-lg" href="#/free">${FD.icon('shuffle', { size: 22 })}Free Play</a>`;
    } else if (res) {
      const unit = (res.kind || 'hunt') === 'hunt' ? 'hint' : 'guess';
      chips = html`${kindChip}<span class="chip chip-solid ${res.won ? 'c-green' : 'c-orange'}">${res.won ? 'Solved' : 'Revealed'}</span>`;
      dailyState = res.won
        ? (res.kind === 'prompt'
          ? html`<p class="daily-msg">${FD.icon('check', { size: 20 })}<span>${res.exact ? 'Perfect order' : 'Strongest prompt first'} for <strong>${res.score} points</strong>. Lovely work!</span></p>`
          : html`<p class="daily-msg">${FD.icon('check', { size: 20 })}<span>Solved in <strong>${res.hints} ${res.hints === 1 ? unit : unit === 'guess' ? 'guesses' : unit + 's'}</strong> for <strong>${res.score} points</strong>. Lovely work!</span></p>`)
        : html`<p class="daily-msg">${FD.icon('bulb', { size: 20 })}<span>Not this time. ${res.kind === 'prompt' && res.score ? `That order didn\u2019t solve it (the strongest prompt has to be first, with no more than 2 out of place), so it was ${res.score} points. ` : ''}You\u2019ve met today\u2019s ${(res.kind || 'hunt') === 'hunt' ? 'feature' : 'answer'} now. Have a read of the learning card.</span></p>`;
      dailyCta = html`<a class="btn btn-primary btn-lg" href="#/daily">See today\u2019s result</a>`;
    } else if (inProgress) {
      chips = html`${kindChip}<span class="chip chip-solid c-blue">In progress</span>`;
      if (act.fid) {
        const g = FD.Game.restore(act, { realtime: true });
        dailyState = html`<p class="daily-msg">${FD.icon('target', { size: 20 })}<span>You\u2019re on <strong>hint ${Math.min(act.guesses.length + 1, FD.config.maxAttempts)} of ${FD.config.maxAttempts}</strong>. The clock keeps running while you\u2019re away: <strong class="bonus-live" data-clock="${g ? g.startedAt : ''}" data-paused="${g ? g.pausedMs : 0}">${ui.bonusText(g ? g.activeMs : 0)}</strong>.</span></p>`;
      } else {
        const wrong = Array.isArray(act.wrong) ? act.wrong.length : 0;
        dailyState = html`<p class="daily-msg">${FD.icon('target', { size: 20 })}<span>${wrong ? `${FD.u.plural(wrong, 'weaker guess', 'weaker guesses')} so far. ` : 'You\u2019ve opened today\u2019s question. '}The clock keeps running while you\u2019re away: <strong class="bonus-live" data-clock="${act.startedAt || ''}" data-paused="0">${ui.bonusText(Date.now() - (act.startedAt || Date.now()))}</strong>.</span></p>`;
      }
      dailyCta = html`<a class="btn btn-primary btn-lg" href="#/daily">Continue today\u2019s challenge</a>`;
    } else {
      chips = html`${kindChip}<span class="chip">Not started</span>`;
      dailyState = html`<p class="daily-msg">${FD.icon('target', { size: 20 })}<span>${ASKS[kind]}</span></p>`;
      dailyCta = html`<a class="btn btn-primary btn-lg" href="#/daily">Play today\u2019s challenge</a>`;
    }

    return html`
          <section class="daily-card card" id="home-daily" aria-labelledby="daily-h">
            <div class="daily-main">
              <p class="eyebrow">${dailyTitle(today)}</p>
              <h2 id="daily-h">${info.weekend ? 'No challenge today' : 'Today\u2019s challenge'}</h2>
              <div class="chips">${chips}</div>
              ${dailyState}
              ${weekendNote(streak, today)}
              ${pauseNote()}
              <div class="btn-row">${dailyCta}${res ? html`<a class="btn btn-ghost" href="#/free">${FD.icon('shuffle', { size: 20 })}Free Play</a>` : ''}</div>
            </div>
            <div class="daily-side">
              <div class="streak-big ${streak ? 'is-on' : ''}">${FD.icon('flame', { size: 44 })}<strong>${streak}</strong><span>day streak</span></div>
              <p class="countdown">${FD.icon('timer', { size: 16 })} ${!info.weekend && !res ? html`Today\u2019s challenge ends in <strong data-countdown="end">${FD.u.fmtClock(FD.u.msToMidnight())}</strong>` : html`Next challenge in <strong data-countdown>${FD.daily.countdownText()}</strong>`}</p>
            </div>
          </section>
        `;
  }
  function spotSection() {
    const spotRow = FD.packs && FD.packs.homeSpot ? FD.packs.homeSpot() : null;
    return spotRow ? html`<section class="section home-spot" id="home-spot" aria-labelledby="spot-h">
            <div class="section-head"><h2 id="spot-h">Monthly spotlight</h2></div>
            ${spotRow}
          </section>` : html`<section class="section home-spot" id="home-spot" aria-labelledby="spot-h"><div class="section-head"><h2 id="spot-h">Packs</h2></div><div class="btn-row"><a class="btn btn-ghost" href="#/packs">${FD.icon('package', { size: 20 })}Browse all packs</a></div></section>`;
  }
  const dailyHolder = () => html`<section class="daily-card card is-loading" id="home-daily" aria-busy="true" aria-label="Today\u2019s challenge, getting ready"><div class="daily-main"><span class="ph ph-eyebrow"></span><span class="ph ph-title"></span><span class="ph ph-line"></span><span class="ph ph-line ph-short"></span><span class="ph ph-btn"></span></div><div class="daily-side"><span class="ph ph-streak"></span></div></section>`;
  const spotHolder = () => html`<section class="section home-spot is-loading" id="home-spot" aria-busy="true" aria-label="Monthly spotlight, getting ready"><div class="section-head"><span class="ph ph-title"></span></div><span class="ph ph-row"></span></section>`;

  FD.views.home = {
    title: '',
    render(main) {
      const ready = !FD.boot || FD.boot.ready;
      main.innerHTML = flat(html`
        <div class="container home-page">
          <section class="hero" aria-labelledby="home-h">
            <div class="hero-pill">
              <h1 id="home-h" class="hero-title">${FD.wordmark({ cls: 'wm-hero' })}</h1>
              <p class="hero-lede">Know it, Use it, Prompt it: learn Microsoft Copilot one friendly puzzle at a time. Solve puzzles, learn something new, and build your streak.</p>
              <div class="hero-cta">
                <a class="btn btn-accent btn-lg" href="#/free">${FD.icon('shuffle', { size: 22 })}Free Play</a>
                <div class="hero-reel" role="group" aria-label="Game modes">
                  <div class="reel-window">${REEL.map((m, i) => html`<a class="reel-item ${i === 0 ? 'is-on' : ''}" href="${m.href}" data-reel="${i}">${FD.icon(m.icon, { size: 22 })}<span>${m.name}</span></a>`)}</div>
                  <button class="reel-next" type="button" aria-label="Show the next game mode">${FD.icon('right', { size: 18 })}</button>
                </div>
              </div>
            </div>
            <div class="hero-art">
              <span class="float-tile ft1" aria-hidden="true">C</span><span class="float-tile ft2" aria-hidden="true">?</span><span class="float-tile ft3" aria-hidden="true">P</span><span class="float-tile ft4" aria-hidden="true">!</span>
              ${ui.pipButton()}
            </div>
          </section>

          ${ready ? dailySection() : dailyHolder()}

          <section class="section" aria-labelledby="modes-h">
            <div class="section-head"><h2 id="modes-h">Ways to play</h2></div>
            <div class="mode-grid">
              <a class="mode-card c-blue" href="#/hunt"><span class="mode-ic">${FD.icon('search', { size: 30 })}</span><span class="mode-kick">Know it</span><h3>Feature Hunt</h3><p>${ui.MODE_TEXT.hunt}</p></a>
              <a class="mode-card c-purple" href="#/match"><span class="mode-ic">${FD.icon('puzzle', { size: 30 })}</span><span class="mode-kick">Use it</span><h3>Scenario Match</h3><p>${ui.MODE_TEXT.match}</p></a>
              <a class="mode-card c-blue-50" href="#/prompts"><span class="mode-ic">${FD.icon('flask', { size: 30 })}</span><span class="mode-kick">Prompt it</span><h3>Prompt Pick</h3><p>${ui.MODE_TEXT.prompts}</p></a>
            </div>
          </section>

          ${ready ? spotSection() : spotHolder()}
        </div>`);
      return startReel(main);
    },
    /* the questions, the plan and What's New are in: the real Daily card and monthly spotlight take the place of the outlines */
    fill() {
      const swap = (old, node) => { const t = document.createElement('div'); t.innerHTML = flat(node); old.replaceWith(t.firstElementChild); };
      const d = document.getElementById('home-daily'), s = document.getElementById('home-spot');
      if (d && d.classList.contains('is-loading')) swap(d, dailySection());
      if (s && s.classList.contains('is-loading')) swap(s, spotSection());
    }
  };

  /* ---------- DAILY ---------- */
  /* The Daily Challenge's clock starts the moment it opens and keeps running in real time, so opening it by accident would cost someone its Speed Bonus. A game that this visit started
     (nothing was saved before) and that is left within FD.config.dailyPeekMs with nothing answered is therefore forgotten, and the next visit starts a fresh clock. It applies when the
     player leaves the screen and when the page is closed or reloaded. answered() says whether anything was guessed, picked or finished. */
  function quickPeek(key, fresh, answered) {
    const openedAt = Date.now();
    const apply = () => {
      if (!fresh || answered() || Date.now() - openedAt >= FD.config.dailyPeekMs) return;
      FD.store.clearActive(key); FD.store.saveNow();
    };
    window.addEventListener('pagehide', apply);
    return () => { window.removeEventListener('pagehide', apply); apply(); };
  }

  /* a Scenario Match or Prompt Pick Daily Challenge: one question. Scenario Match is worth 50, 30 or 10 points by the pick it is found on, plus the Speed Bonus. Prompt Pick is one check of an order of
     four prompts: its rank points (up to 80, see FD.prompts.score), plus the Speed Bonus when the puzzle is solved (the strongest prompt first, no more than 2 prompts out of place), which is also what counts as won (any other order is a miss: it still earns its points and keeps the streak). It is saved the moment it opens (and, for Prompt Pick, after every move), with its own real-time clock, so leaving never loses it and the day's end still ends it. */
  function dailyQuestion(main, today, info) {
    const { kind, scenario: scn, feature: f } = info, Q = FD.quiz(kind), key = 'daily:' + today, maxTries = Q.maxTries();
    const res = FD.store.dailyResult(today);
    let st = null, fresh = false;
    if (!res) {
      const saved = FD.store.getActive(key);
      const reuse = saved && saved.kind === kind && saved.id === scn.id && FD.quizUI.validOrder(saved.order);
      st = reuse
        ? { order: saved.order, wrong: Array.isArray(saved.wrong) ? saved.wrong : [], live: kind === 'prompt' && FD.quizUI.validOrder(saved.live) ? saved.live : null, startedAt: +saved.startedAt || Date.now() }
        : { order: FD.quizUI.freshOrder(), wrong: [], live: null, startedAt: Date.now() };
      fresh = !reuse;
      FD.store.setActive(key, { kind, id: scn.id, ...st });
    }
    main.innerHTML = flat(html`<div class="container play-wrap pl-wrap" id="daily-q">
      ${FD.quizUI.head(kind, [dailyTitle(today), FD.puzzles.name(kind)], html`<div class="play-chips">${res ? '' : ui.bonusChip(st.startedAt)}</div>`)}
      <div id="pl-body"></div>
      <div class="result-host" id="result-host" tabindex="-1"></div>
      <div id="learn-host"></div></div>`);
    const actions = [
      { label: 'Free Play', href: '#/free', icon: 'shuffle', cls: 'btn-primary' },
      { label: 'Leaderboard', href: '#/leaderboard', icon: 'trophy' }
    ];
    const base = { kind, feature: f, scn, number: info.number, mode: 'daily', dateKey: today };
    const showResult = (d, fresh) => {
      const head = $('.pl-head', main); if (head) head.hidden = true; /* the answer block takes over the top of the page */
      FD.result.renderQuestion($('#result-host', main), { ...base, ...d }, { actions, learnHost: $('#learn-host', main) });
      if (fresh) setTimeout(() => { const h = $('#result-host', main); if (h) { h.scrollIntoView({ behavior: FD.u.reduceMotion() ? 'auto' : 'smooth', block: 'start' }); h.focus({ preventScroll: true }); } }, 450);
    };
    const stored = (r) => ({ won: !!r.won, expired: !!r.expired, tries: r.hints, timeMs: r.timeMs, breakdown: r.breakdown || null, xp: r.xp || 0, bonusXp: r.bonusXp || [], dailyStreak: FD.store.dailyStreak(), revisit: true, exact: !!r.exact });
    let ctl = null, finished = !!res, timer = 0;
    ctl = FD.quizUI.mount($('#pl-body', main), {
      kind, scn, order: res ? FD.u.shuffle([0, 1, 2, 3], FD.u.seeded('fd|daily-letters|' + today)) : st.order, wrong: res ? [] : st.wrong, live: res ? null : st.live,
      solved: res ? (kind === 'prompt'
        ? { tries: 1, points: res.points || 0, solved: !!res.won, exact: !!res.exact, order: res.order || null }
        : { tries: Math.min(maxTries, Math.max(1, res.hints || maxTries)), points: res.won ? Q.pointsFor(res.hints) : 0, solved: !!res.won }) : null,
      quiet: true, noFocus: !!res,
      onWrong: (oi, s) => FD.store.setActive(key, { kind, id: scn.id, order: s.order, wrong: s.wrong, startedAt: st.startedAt }),
      onMove: (s) => FD.store.setActive(key, { kind, id: scn.id, order: s.order, wrong: [], live: s.live.slice(), startedAt: st.startedAt }),
      /* Scenario Match: the right pick scores the pick it was found on plus the Speed Bonus; every pick missed (three) reveals the answer and earns nothing, but the streak carries on.
         Prompt Pick: the one check scores its rank points, plus the Speed Bonus when it is solved (won); otherwise it is a miss that still keeps its points and the streak */
      record: (r) => { finished = true; return FD.store.recordDailyQuiz(kind, { scn, feature: f, tries: r.tries, timeMs: Date.now() - st.startedAt, dateKey: today, won: r.solved !== false, points: r.points, exact: r.exact, order: r.order }); },
      finish: (r, out) => {
        if (res) showResult(stored(res), false);
        else if (out) showResult({ won: r.solved !== false, tries: r.tries, timeMs: out.timeMs, breakdown: out.breakdown, xp: out.xp, bonusXp: out.bonusXp, dailyStreak: out.dailyStreak, review: out.review, revisit: false, exact: !!r.exact }, true);
        return { panel: html`<p class="sr-only">Answered. Your result is below.</p>` };
      }
    });
    /* the day ended before it was answered: it is expired (the streak ends), and the answer is shown so the day still teaches something */
    const expire = () => {
      if (finished || FD.u.dateKey() === today) return;
      finished = true;
      const out = FD.store.recordDailyQuiz(kind, { scn, feature: f, tries: maxTries, timeMs: 0, dateKey: today, won: false, expired: true });
      ctl.state.done = true;
      if (kind === 'prompt') ctl.showAnswer(); else scn.options.forEach((o, oi) => { if (!ctl.state.wrong.includes(oi)) FD.quizUI.reveal(ctl.host, kind, scn, oi, o.best ? 'best' : 'other', 0); });
      showResult({ won: false, expired: true, tries: maxTries, timeMs: 0, breakdown: null, xp: out.xp, bonusXp: out.bonusXp, dailyStreak: out.dailyStreak, review: out.review, revisit: false }, true);
      ui.celebrate(out);
    };
    if (!res) timer = setInterval(expire, 1000);
    const peek = res ? null : quickPeek(key, fresh, () => finished || ctl.state.wrong.length > 0 || ctl.state.moved || ctl.state.done);
    return () => { clearInterval(timer); expire(); ctl.destroy(); if (peek) peek(); };
  }

  /* the ready step: opening the Daily Challenge never starts it. Its clock (and its Speed Bonus) begins when Start is pressed, so a player can read what is coming first.
     A challenge that is already started, or finished, opens straight away. */
  let readyFor = '';
  function dailyReady(main, today, info) {
    const kind = info.kind || 'hunt', M = FD.puzzles.META[kind], cfg = FD.config, mins = Math.round(FD.scoring.speedWindowMs / 60000);
    main.innerHTML = flat(html`<div class="container hub"><section class="card daily-ready" aria-labelledby="dr-h">
      <div class="ss-top">${FD.pip('hello', { size: 130, plain: true })}<div><p class="eyebrow">${dailyTitle(today)}</p><h1 id="dr-h">Ready for today\u2019s challenge?</h1>
        <p class="lede">Today it\u2019s a <strong>${M.name}</strong> puzzle.</p></div></div>
      <ul class="plain dr-facts">
        <li>${FD.icon('timer', { size: 18 })}<span>Answer quickly for up to <strong>+${cfg.speedBonus.max} bonus points</strong>. The bonus runs out after ${mins} minutes.</span></li>
        <li>${FD.icon('flame', { size: 18 })}<span>Have a go to keep your daily streak going, solved or not. If the day ends before you finish, the streak ends.</span></li>
      </ul>
      ${FD.howto && FD.howto.has(kind === 'prompt' ? 'prompts' : kind) ? FD.howto.card(kind === 'prompt' ? 'prompts' : kind) : ''}
      <div class="btn-row"><button class="btn btn-primary btn-lg" type="button" data-action="daily-start">${FD.icon('play', { size: 22 })}Start today\u2019s challenge</button><a class="btn btn-ghost" href="#/">Not yet</a></div>
    </section></div>`);
    const h = main.querySelector('#dr-h'); if (h) h.setAttribute('tabindex', '-1');
  }
  ui.actions['daily-start'] = () => { readyFor = FD.u.dateKey(); ui.render(); };

  FD.views.daily = {
    title: 'Daily Challenge',
    render(main) {
      const today = FD.u.dateKey(), info = FD.daily.info(today);
      if (info.weekend) {
        const streak = FD.store.dailyStreak();
        main.innerHTML = flat(html`<div class="container hub"><section class="card weekend-card" aria-labelledby="wk-h">
          <div class="ss-top">${FD.pip('hello', { size: 130 })}<div><p class="eyebrow">${dailyTitle(today)}</p><h1 id="wk-h">No Daily Challenge on weekends</h1>
            <p class="lede">The Daily Challenge takes a break on Saturdays and Sundays. See you on Monday!</p></div></div>
          ${weekendNote(streak, today)}
          <p class="next-daily">${FD.icon('calendar', { size: 18 })} Next challenge in <strong data-countdown>${FD.daily.countdownText()}</strong></p>
          <div class="btn-row"><a class="btn btn-primary" href="#/free">${FD.icon('shuffle', { size: 20 })}Free Play</a><a class="btn btn-ghost" href="#/packs">${FD.icon('package', { size: 20 })}Try a pack</a><a class="btn btn-ghost" href="#/library">${FD.icon('book', { size: 20 })}Feature Library</a></div>
        </section></div>`);
        return;
      }
      if (!info.feature) { main.innerHTML = flat(html`<div class="container section"><div class="card"><h1>No challenge today</h1><p>The feature library is empty.</p></div></div>`); return; }
      if (!FD.store.dailyResult(today) && !FD.store.getActive('daily:' + today) && readyFor !== today) { dailyReady(main, today, info); return; }
      if (info.kind !== 'hunt' && info.scenario) return dailyQuestion(main, today, info);

      const res = FD.store.dailyResult(today);
      let game, fresh = false;
      if (res) {
        game = FD.Game.restore({ fid: res.id, mode: 'daily', key: today, guesses: res.guesses || [], status: res.won ? 'won' : 'lost', activeMs: res.timeMs || 0, expired: !!res.expired });
      } else {
        const saved = FD.store.getActive('daily:' + today);
        game = saved && saved.fid ? FD.Game.restore(saved, { realtime: true }) : null;
        if (!game || game.f.id !== info.feature.id || game.over) { game = new FD.Game(info.feature, { mode: 'daily', key: today }); fresh = true; }
      }
      main.innerHTML = '<div class="container play-wrap" id="play-root"></div>';
      const ctl = FD.play.mount($('#play-root', main), game, {
        mode: 'daily', title: dailyTitle(today), number: info.number, dateKey: today, persistKey: 'daily:' + today, realtime: true,
        finished: res || null,
        actions: [
          { label: 'Free Play', href: '#/free', icon: 'shuffle', cls: 'btn-primary' },
              { label: 'Leaderboard', href: '#/leaderboard', icon: 'trophy' }
        ]
      });
      const peek = res ? null : quickPeek('daily:' + today, fresh, () => game.over || game.hintsShown > 1 || game.guesses.length > 0);
      return () => { ctl.destroy(); if (peek) peek(); };
    }
  };
})();
