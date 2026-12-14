/* PLAIGROUND · boot, routes, midnight ticker, PWA bits */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, flat, $, $$ } = FD.u;
  const ui = FD.ui;

  function routes() {
    ui.route('/', FD.views.home);
    ui.route('/daily', FD.views.daily);
    ui.route('/hunt', FD.views.hunt);
    ui.route('/match', FD.views.match);
    ui.route('/prompts', FD.views.prompts);
    ui.route('/free', FD.views.free);
    ui.route('/speed', { title: 'Free Play', render() { ui.go('/free'); } }); /* the timed round is gone: its old link lands on Free Play */
    ui.route('/packs', FD.views.packs);
    ui.route('/knowledge', FD.views.knowledge);
    ui.route('/profile', FD.views.profile);
    ui.route('/pack/:id', FD.views.pack);
    ui.route('/team', { title: 'Free Play', render() { ui.go('/free'); } }); /* Team Battle is retired: its old link lands on Free Play */
    ui.route('/play/:id', FD.views.play);
    ui.route('/c/:code', FD.views.challenge);
    ui.route('/library/:id?', FD.views.book);
    ui.route('/book/:id?', FD.views.book); /* the old name of the Feature Library: its links still land there */
    ui.route('/stats', { title: 'Your profile', render() { ui.go('/profile'); } }); /* the Stats page is part of Your profile now: its old link lands there */
    ui.route('/leaderboard', FD.views.leaderboard);
    ui.route('/about', FD.views.about);
    ui.route('/settings', FD.views.settings);
  }

  /* the player changed what they can use (or another profile was opened): a screen that lists features is drawn again where it was. A game in progress is never touched. */
  document.addEventListener('fd:access', (e) => {
    const p = ui.current().path;
    if (!(p === '/' || /^\/(library|book|packs|profile)(\/|$)/.test(p))) return;
    const y = window.scrollY, src = e && e.detail && e.detail.source;
    ui.render().then(() => {
      window.scrollTo(0, y);
      const b = src === 'library' ? document.getElementById('bk-access') : null;
      if (b) b.focus({ preventScroll: true });
    });
  });

  /* once a second: countdowns, the running Daily clock on the home tile, and the roll-over at local midnight */
  function ticker() {
    let key = FD.u.dateKey();
    setInterval(() => {
      const t = FD.daily.countdownText(), end = FD.u.fmtClock(FD.u.msToMidnight());
      $$('[data-countdown]').forEach((el) => { el.textContent = el.dataset.countdown === 'end' ? end : t; });
      $$('.bonus-live').forEach((el) => { const s = +el.dataset.clock; if (s) el.textContent = ui.bonusText(Date.now() - s - (+el.dataset.paused || 0)); });
      const now = FD.u.dateKey();
      if (now !== key) {
        key = now;
        const p = ui.current().path;
        /* someone playing the Daily Challenge at midnight sees it end on their screen; everything else is settled quietly */
        if (p !== '/daily') FD.store.expireDailies();
        if (p === '/' || p === '/daily') ui.render();
      }
    }, 1000);
  }

  function pwa() {
    window.addEventListener('offline', () => ui.toast(html`You\u2019re offline. ${FD.nameHtml()} keeps working!`, { icon: 'offline' }));
    window.addEventListener('online', () => ui.toast('Back online', { icon: 'check' }));
    /* an isolated test or demo slot (?ns=) is never served from the offline cache, so what you test is what is on disk */
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !/[?&]ns=/.test(location.search)) {
      navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is a bonus */ });
      /* a new version took over: on the home screen load it straight away, anywhere else (a game may be on screen) say it is ready */
      const hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController) return;
        if (ui.current().path === '/') location.reload();
        else ui.toast(html`A new version of ${FD.nameHtml()} is ready. It loads next time you open the game.`, { icon: 'check' });
      });
    }
  }

  /* false until the questions, the Daily plan and What's New are in; ui.render holds every screen except Home back until then */
  let settle;
  FD.boot = { ready: false, whenReady: new Promise((res) => { settle = res; }) };

  /* an address the game does not have (a mistyped or old link): a short note and a way home */
  FD.views.notFound = {
    title: 'Page not found',
    render(main) {
      main.innerHTML = flat(html`<div class="container section nf-page"><div class="card nf-card">
        <span class="nf-pip" aria-hidden="true">${FD.pip('think', { size: 110 })}</span>
        <p class="eyebrow">404</p>
        <h1>We can\u2019t find that page</h1>
        <p>That address isn\u2019t part of the game, or it has moved. Let\u2019s get you back to the fun.</p>
        <div class="btn-row"><a class="btn btn-primary btn-lg" href="#/">${FD.icon('home', { size: 22 })}Home</a></div>
      </div></div>`);
    }
  };

  async function boot() {
    FD.store.load();
    FD.store.applySettings();
    /* coming back from Microsoft: the address bar is tidied before anything else looks at it */
    const callback = FD.auth.takeCallback();
    routes();
    ui.renderShell();
    if (callback) $('#main').innerHTML = '<div class="container boot"><p>Signing you in\u2026</p></div>';
    try {
      FD.data.build(await FD.data.load());
    } catch (e) {
      console.error(e);
      $('#main').innerHTML = flat(html`<div class="container section"><div class="card"><h1>Hmm, the feature library didn\u2019t load</h1><p>Pip couldn\u2019t find <code>data/features.json</code>. If you opened the page straight from a folder, try the single-file edition or serve the folder with <code>tools\\serve.ps1</code>.</p></div></div>`);
      return;
    }
    /* finish a sign-in before anything is settled, so everything below happens to the right player */
    const signedIn = callback ? await FD.auth.complete(callback) : null;
    if (location.hash === '' || location.hash === '#') history.replaceState(null, '', '#/');
    /* Home is drawn now, with the feature library alone. The Prompt Pick and Scenario Match questions, the Daily plan and What's New are read after it (all five files were asked for at the same
       moment, so they are nearly here); any other screen waits for them (ui.render), and Home swaps in its Daily card and monthly spotlight when they are in. */
    ui.render();
    try {
      await Promise.all([FD.prompts.load(), FD.scenarios.load(), FD.changelog.load()]); /* the questions are also each feature's example scenarios */
      FD.access.apply(); /* both sets of questions are in: what the player cannot use (js/21-access.js) is taken out of them too (the Daily Challenge keeps reading the full lists) */
      await FD.daily.load(); /* the Daily plan (data/daily.json), which can name a question as well as a feature; with none, the random rotation covers every day */
      FD.store.expireDailies(); /* anything left over from earlier days is settled before the Daily card is drawn */
    } catch (e) { console.error(e); }
    FD.boot.ready = true; settle();
    if (ui.current().path === '/') { FD.views.home.fill(); ui.pipRefresh(); }
    if (signedIn) ui.toast(signedIn.ok ? `Signed in as ${signedIn.display}` : signedIn.message, { icon: signedIn.ok ? 'check' : 'x', ms: signedIn.ok ? 4000 : 8000 });
    /* a brand-new player meets Pip (?nowelcome keeps tests and screenshots clean). Everyone else is told about an update (What's New) or the monthly check-in by a speech bubble from
       Pip on the Home page, which they click to open (see ui.pipNote), so nothing pops up uninvited. */
    if (!/[?&]nowelcome\b/.test(location.search) && !FD.store.onboarded()) ui.welcome();
    ticker();
    pwa();
    document.documentElement.classList.add('is-ready');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
