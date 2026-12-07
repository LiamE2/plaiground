/* PLAIGROUND - "Take a demo". Pip walks a player round the app: Home, the Daily Challenge (today's real one is never opened) and Play. Straight after Play come the game modes: for each one
   (Feature Hunt, Scenario Match and Prompt Pick) a small animated worked example of an easy puzzle, played by a pretend player and narrated by Pip (js/90-demo.js draws it inside Pip's panel). On those stops Pip's box
   (the steps) sits right under the title, then comes the puzzle, then the controls; there is no paragraph of text.
   An example never starts by itself: Pip's words and the puzzle are there to read, and a big Start button in the middle begins it. Then the Feature Library (which is also home to the
   learning pathway), the Leaderboard, the profile menu (Your profile) and What's New. It ends by saying how to get this demo again and Pip's welcome comes back.
   When it is over (finished, or skipped) Pip's welcome opens again. The pages are shown as they are, but nothing on them can be clicked while the demo runs (Pip's panel is a modal popup),
   and nothing is saved: a demo changes no progress, streak, XP or badges. While it runs the locks on Play, the Feature Library and the Leaderboard are lifted (FD.gates.bypass) so a new
   player can see those pages too; they go back on however the demo ends. A light spot picks out what Pip is talking about. */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, flat, $, $$ } = FD.u;
  const ui = FD.ui;

  const kindInfo = (kind, name) => { const i = FD.demo && FD.demo.info ? FD.demo.info(kind) : null; return i || { name, lede: '' }; };
  const HUNT = kindInfo('hunt', 'Feature Hunt'), MATCH = kindInfo('match', 'Scenario Match'), PROMPTS = kindInfo('prompts', 'Prompt Pick');

  /* each stop: where to be (the Daily stop stays on Home: the real Daily is never opened), what to light up (selectors: the first one showing for each is lit, together as one box),
     and what Pip says. A stop with a `kind` is one of the worked examples: it stays on the Play page, lights nothing, and shows the animation in a stage of its own that waits for its Start button
     (`next` is the stop's Next button label). The three examples come straight after Play. */
  const STEPS = [
    { id: 'home', hash: '#/', mood: 'hello', title: 'Home', targets: ['.hero-cta .btn', '.hero-cta .hero-reel'], text: 'This is Home. Jump into Free Play or any game mode, take on today\u2019s challenge below, or pick any way to play. Everything else is just a tap away.' },
    { id: 'daily', hash: '#/', mood: 'think', title: 'Daily Challenge', targets: ['nav.nav a[href="#/daily"], .bottom-nav a[href="#/daily"]'], text: 'A new puzzle every weekday, with the same challenge for everyone. Solve it early for more points, and keep your daily streak growing for bonus XP.' },
    { id: 'play', hash: '#/free', mood: 'hello', lock: 'play', title: 'Play', targets: ['nav.seg'], text: 'Play has every game mode: Feature Hunt, Scenario Match, Prompt Pick, Free Play and Packs. Pick one or mix them, and set how many rounds you want. Games open on your own learning pathway, and you can pick others if you like.' },
    { id: 'hunt', kind: 'hunt', hash: '#/free', mood: 'think', title: HUNT.name + ' in action', targets: [], next: 'Next: ' + MATCH.name },
    { id: 'match', kind: 'match', hash: '#/free', mood: 'think', title: MATCH.name + ' in action', targets: [], next: 'Next: ' + PROMPTS.name },
    { id: 'prompts', kind: 'prompts', hash: '#/free', mood: 'think', title: PROMPTS.name + ' in action', targets: [], next: 'Next: Feature Library' },
    { id: 'book', hash: '#/library', mood: 'hello', lock: 'library', title: 'Feature Library', targets: ['section.journey, #bk-grid > li:first-child'], text: 'Every Copilot feature lives here. Collect them as you play, then open a card to see what it is, when to use it and how to prompt it. Your learning pathway lives here too: it is your path from first steps to Copilot pro, and your games open on it.' },
    { id: 'board', hash: '#/leaderboard', mood: 'hello', lock: 'leaderboard', title: 'Leaderboard', targets: ['header.hub-head, div.tabs'], text: 'The Leaderboard is coming soon. A shared one is on its way, so you can see how you rank across your organisation. Until then it shows the players on this device, and you can hide yourself from it in Settings.' },
    { id: 'profile', hash: '#/profile', mood: 'hello', title: 'Your profile', targets: ['#pf-banner'], text: 'This is your profile. Edit your name and picture here, and see your rank, stats, Daily Challenge calendar and your badges.' },
    { id: 'news', hash: '#/profile', menu: true, mood: 'hello', title: 'What\u2019s New', targets: ['#pm-new'], text: 'What\u2019s New lists the latest changes to the game and to Copilot. Pip tells you on Home when there is an update, and you can     open it here any time.' },
        { id: 'again', hash: '#/', mood: 'cheer', title: 'That\u2019s the tour!', targets: ['.hero-pip-btn'], text: 'Click me on the Home page any time to say hello again, replay this demo, or take a Knowledge Check-in. Nothing in this demo was saved. Have fun!' }
  ];

  let run = null;

  const shows = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const found = (sel) => $$(sel).find(shows) || null;
  const targetsOf = (s) => s.targets.map(found).filter(Boolean);
  const unite = (els) => {
    if (!els.length) return null;
    const rs = els.map((e) => e.getBoundingClientRect());
    return { left: Math.min(...rs.map((r) => r.left)), top: Math.min(...rs.map((r) => r.top)), right: Math.max(...rs.map((r) => r.right)), bottom: Math.max(...rs.map((r) => r.bottom)) };
  };
  const pathOf = (h) => String(h || '').replace(/^#/, '').split('?')[0] || '/';
  /* the sentence for a stop whose area is still locked for the real player (the bypass does not count), read live from the game's own lock; '' when there is nothing to say */
  const lockNote = (s) => { const G = FD.gates; return s.lock && G && G.locked(s.lock) ? G.message(s.lock) : ''; };

  function draw() {
    const i = run.idx, s = STEPS[i], last = i === STEPS.length - 1, dlg = run.dlg, stage = $('.tour-stage', dlg);
    if (run.demo) { run.demo.destroy(); run.demo = null; }
    stage.innerHTML = ''; stage.scrollTop = 0;
    stage.hidden = !s.kind;
    dlg.classList.toggle('is-stage', !!s.kind);
    if (s.kind && FD.demo) run.demo = FD.demo.mount(stage, s.kind, { autoplay: false });
    /* a worked example has no paragraph of its own: the title and Pip's box (inside the stage, straight under the title) say it all */
    const note = lockNote(s), say = note ? html`${s.text} <span class="sr-only">${note}</span>` : s.text;
    if (s.kind) dlg.removeAttribute('aria-describedby'); else dlg.setAttribute('aria-describedby', 'tour-t');
    $('.tour-pip', dlg).innerHTML = flat(FD.pip(s.mood || 'hello', { size: 72 }));
    $('.tour-main', dlg).innerHTML = flat(s.kind ? html`<p class="tour-count">Step ${i + 1} of ${STEPS.length}</p><h2 id="tour-h">${s.title}</h2>`
      : html`<p class="tour-count">Step ${i + 1} of ${STEPS.length}</p><h2 id="tour-h">${s.title}</h2><p id="tour-t">${say}</p>${note ? html`<p class="note tour-lock" role="note"><span class="tour-lock-ic" aria-hidden="true">${FD.icon('lock', { size: 20 })}</span><span class="tour-lock-t">${note}</span></p>` : ''}`);
    $('.tour-foot', dlg).innerHTML = flat(html`<button class="btn btn-ghost btn-sm" type="button" data-tour="skip">Skip tour</button>
      <ol class="tour-dots" aria-hidden="true">${STEPS.map((x, k) => html`<li class="${k === i ? 'is-on' : k < i ? 'is-past' : ''}"></li>`)}</ol>
      <span class="tour-nav"><button class="btn btn-ghost" type="button" data-tour="back"${i === 0 ? ' disabled' : ''}>Back</button><button class="btn btn-primary" type="button" data-tour="next">${last ? 'Finish' : s.next || 'Next'}</button></span>`);
    if (run.demo) run.demo.focus();
    else { const next = $('[data-tour="next"]', dlg); if (next) next.focus({ preventScroll: true }); }
  }

  /* the spot goes round whatever is being talked about. Pip's panel always stays at the bottom of the screen, on every stop (above the bottom bar on a phone), so it is in the same place each time. */
  function place() {
    if (!run) return;
    const s = STEPS[run.idx], box = unite(targetsOf(s)), spot = run.spot, dlg = run.dlg;
    dlg.classList.remove('at-top'); dlg.classList.add('at-bottom');
    if (!box) { spot.hidden = true; return; }
    const pad = 8;
    spot.style.left = Math.round(box.left - pad) + 'px'; spot.style.top = Math.round(box.top - pad) + 'px';
    spot.style.width = Math.round(box.right - box.left + 2 * pad) + 'px'; spot.style.height = Math.round(box.bottom - box.top + 2 * pad) + 'px';
    spot.hidden = false;
  }
  /* the page is moved so that what Pip is talking about sits in the free space above his panel (a tall thing is lined up under the top bar instead) */
  function bring(s) {
    const el = targetsOf(s)[0];
    if (!el || el.closest('.site-header, .bottom-nav')) return;
    const box = unite(targetsOf(s)), hdr = document.querySelector('.site-header'), dlgTop = run.dlg.getBoundingClientRect().top;
    const topEdge = (hdr ? hdr.getBoundingClientRect().bottom : 0) + 16, bottomEdge = Math.max(topEdge + 80, dlgTop - 16), h = box.bottom - box.top;
    const want = h >= bottomEdge - topEdge ? topEdge : topEdge + (bottomEdge - topEdge - h) / 2;
    window.scrollBy({ top: Math.round(box.top - want), behavior: 'auto' });
  }
  /* the page can still be settling after a move (fonts, images, a smooth scroll), so the spot is placed again a few times */
  const clearTimers = () => { (run.timers || []).forEach(clearTimeout); run.timers = []; };
  const later = (...ms) => { ms.forEach((m) => run.timers.push(setTimeout(() => { if (run) place(); }, m))); };

  async function show(i) {
    if (!run) return;
    const my = ++run.token, s = STEPS[i];
    clearTimers(); run.idx = i;
    ui.pinMenu(!!s.menu);
    if (s.hash && location.hash !== s.hash) location.hash = s.hash;
    draw();
    /* the page behind may still be drawing: wait for what Pip is pointing at (or give up and just talk) */
    const t0 = Date.now();
    while (run && my === run.token && Date.now() - t0 < 2500 && targetsOf(s).length < s.targets.length) await new Promise((r) => setTimeout(r, 50));
    if (!run || my !== run.token) return;
    bring(s);
    place(); later(80, 260, 600);
  }

  /* why: 'finish' and 'skip' (Pip's welcome opens again), 'stop' (from code: back to where it began, no welcome) or 'away' (the player went to another page themselves: it stays there, no welcome) */
  function end(why) {
    if (!run) return;
    const r = run; run = null;
    (r.timers || []).forEach(clearTimeout); clearTimeout(r.moving);
    window.removeEventListener('resize', r.onMove); window.removeEventListener('scroll', r.onMove, true); window.removeEventListener('hashchange', r.onHash);
    if (r.demo) r.demo.destroy();
    ui.pinMenu(false);
    try { r.dlg.close(); } catch (e) { /* already closed */ }
    r.dlg.remove(); r.spot.remove();
    /* the locks go back on, however the demo ended */
    const G = FD.gates;
    if (G) { G.bypass = r.bypassWas; ui.refreshLocks(); }
    let moved = false;
    if (r.start && location.hash !== r.start && why !== 'finish' && why !== 'away') { location.hash = r.start; moved = true; }
    else if (G && G.lockFor(ui.current().path)) ui.render();
    FD.tour.last = why;
    if (why === 'finish' || why === 'skip') welcomeAfter(moved);
  }
  /* Pip's welcome opens once the page behind has settled: a dialog opened before a pending page change lands is closed by it (the demo is put back where it began first) */
  function welcomeAfter(moved) {
    const open = () => { if (!run) ui.welcome(); };
    if (!moved) { open(); return; }
    let done = false;
    const go = () => { if (done) return; done = true; window.removeEventListener('hashchange', go); setTimeout(open, 0); };
    window.addEventListener('hashchange', go);
    setTimeout(go, 500);
  }

  function start() {
    if (run) return null;
    ui.closeMenu();
    const open = document.querySelector('dialog.dlg-demo');
    if (open && open.dismiss) open.dismiss();
    const dlg = document.createElement('dialog'), spot = document.createElement('div'), G = FD.gates;
    dlg.className = 'dlg-tour at-bottom'; dlg.setAttribute('aria-labelledby', 'tour-h'); dlg.setAttribute('aria-describedby', 'tour-t');
    dlg.innerHTML = '<div class="tour-card"><div class="tour-pip" aria-hidden="true"></div><div class="tour-main" aria-live="polite"></div><div class="tour-stage" hidden></div><div class="tour-foot"></div></div>';
    spot.className = 'tour-spot'; spot.setAttribute('aria-hidden', 'true'); spot.hidden = true;
    document.body.appendChild(spot); document.body.appendChild(dlg);
    const onMove = (e) => {
      if (!run || (e && e.target && e.target.nodeType === 1 && run.dlg.contains(e.target))) return;
      clearTimeout(run.moving); run.moving = setTimeout(place, 40);
    };
    /* a page change the demo did not make itself (the browser's Back button, say) ends it */
    const onHash = () => { if (run && STEPS[run.idx].hash && pathOf(location.hash) !== pathOf(STEPS[run.idx].hash)) end('away'); };
    run = { dlg, spot, idx: 0, token: 0, timers: [], start: location.hash || '#/', onMove, onHash, demo: null, bypassWas: !!(G && G.bypass) };
    if (G) G.bypass = true;
    window.addEventListener('resize', onMove); window.addEventListener('scroll', onMove, true); window.addEventListener('hashchange', onHash);
    dlg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tour]'); if (!b || b.disabled || !run) return;
      if (b.dataset.tour === 'skip') end('skip');
      else if (b.dataset.tour === 'back') show(Math.max(0, run.idx - 1));
      else if (run.idx >= STEPS.length - 1) end('finish'); else show(run.idx + 1);
    });
    dlg.addEventListener('keydown', (e) => {
      if (!run) return;
      if (e.key === 'ArrowRight' && run.idx < STEPS.length - 1) { e.preventDefault(); show(run.idx + 1); }
      else if (e.key === 'ArrowLeft' && run.idx > 0) { e.preventDefault(); show(run.idx - 1); }
    });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); end('skip'); });
    dlg.addEventListener('close', () => { if (run && run.dlg === dlg) end('stop'); });
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    show(0);
    return dlg;
  }

  FD.tour = { start, stop: () => end('stop'), active: () => !!run, index: () => (run ? run.idx : -1), steps: STEPS, last: '' };
  ui.actions['tour-start'] = () => { start(); };
})();
