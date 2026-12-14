/* PLAIGROUND · Leaderboard (everyone on this device by default, or a shared organisation board). Tap a player to see their profile.
   A board shows 10 players a page. It opens on the page you are on (page 1 when you are not on that board), and the numbers and arrows in the top right of its box move between pages. */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, flat, $ } = FD.u;
  const ui = FD.ui;

  const TABS = [
    { id: 'daily', label: 'Today', icon: 'calendar', heading: 'Daily challenge rankings', empty: 'Nobody has finished today\u2019s challenge yet. Be the first on the board!',
      metric: (p) => html`<strong>${p.today.score}</strong><small>pts</small>`, sub: (p) => `${p.today.kind === 'prompt' ? 'Prompt order' : (p.today.kind && p.today.kind !== 'hunt' ? FD.u.plural(p.today.hints, 'guess', 'guesses') : FD.u.plural(p.today.hints, 'hint'))}${p.today.timeMs ? ' \u00B7 ' + FD.u.fmtSeconds(p.today.timeMs) : ''}` },
    { id: 'streak', label: 'Longest streak', icon: 'flame', heading: 'Longest Daily Challenge streak', empty: 'No streaks yet. Take on the Daily Challenge two weekdays running to get one going.',
      metric: (p) => html`<strong>${p.maxStreak}</strong><small>${p.maxStreak === 1 ? 'day' : 'days'}</small>`, sub: (p) => `${p.totalScore} pts overall` },
    { id: 'score', label: 'Highest scores', icon: 'star', heading: 'Highest total scores', empty: 'No scores yet \u2013 play a game to get on the board.',
      metric: (p) => html`<strong>${p.totalScore}</strong><small>pts</small>`, sub: (p) => `${FD.u.plural(p.played, 'puzzle')} played` },
    { id: 'puzzles', label: 'Most puzzles', icon: 'target', heading: 'Most puzzles played', empty: 'No puzzles yet \u2013 your first one is just a click away.',
      metric: (p) => html`<strong>${p.played}</strong><small>${p.played === 1 ? 'puzzle' : 'puzzles'}</small>`, sub: (p) => `${p.totalScore} pts overall` },
    { id: 'mastery', label: 'Mastery', icon: 'crown', heading: 'Most features mastered', noAction: true, empty: 'Nobody has mastered a feature yet. Complete every puzzle a feature has (Know it, Use it and Prompt it) to master it.',
      metric: (p) => html`<strong>${p.mastered}</strong><small>${p.mastered === 1 ? 'feature' : 'features'}</small>`, sub: (p) => `${p.collected} of ${p.collectedTotal} collected` }
  ];
  /* what the search results show for each player: their score and rank (never their XP) */
  const PAGE = 10;
  const FIND = { metric: (p) => html`<strong>${p.totalScore || 0}</strong><small>pts</small>`, sub: (p) => FD.scoring.rank(p.xp || 0).rank.name };

  FD.views.leaderboard = {
    title: 'Leaderboard',
    async render(main) {
      let tab = 'daily', data = FD.board.local(), note = '', loading = false, query = '';
      let page = null; /* the page being shown, from 0; null until the player picks one, which opens the page they are on */
      const remote = FD.board.remoteEnabled();
      const weekend = FD.u.isWeekend(FD.u.dateKey()); /* there is no Daily Challenge at the weekend, so the Today board has nothing to rank */

      const row = (t, p, i, showRank) => html`<li><button class="lb-row ${p.you ? 'is-you' : ''}" type="button" data-action="lb-open" data-pid="${p.id}" aria-haspopup="dialog">
        ${showRank ? html`<span class="lb-rank r${i + 1}" aria-label="Rank ${i + 1}">${i + 1}</span>` : ''}${FD.avatar(p.name, p.color, 40, FD.scoring.rank(p.xp || 0).rank.id, p.you ? FD.store.profile().avatar : null)}<span class="lb-name"><strong>${p.name}</strong>${p.you ? html`<span class="chip chip-solid c-blue">You</span>` : ''}<small>${t.sub(p)}</small></span><span class="lb-metric">${t.metric(p)}</span><span class="lb-go" aria-hidden="true">${FD.icon('right', { size: 18 })}</span><span class="sr-only">Open profile</span></button></li>`;

      const pageCount = (list) => Math.max(1, Math.ceil(list.length / PAGE));
      const pageOf = (list) => { const at = list.findIndex((p) => p.you); return at < 0 ? 0 : Math.floor(at / PAGE); };
      const pageNow = (list) => Math.min(pageCount(list) - 1, Math.max(0, page == null ? pageOf(list) : page));
      /* the pager: first page, previous, page numbers (the first, the last and the ones around where you are, with a gap where some are left out), next */
      function pager(list, cur) {
        const n = pageCount(list); if (n < 2) return '';
        const shown = Array.from(new Set([0, n - 1, cur - 1, cur, cur + 1].filter((x) => x >= 0 && x < n))).sort((a, b) => a - b);
        const items = []; shown.forEach((x, i) => { if (i && x - shown[i - 1] > 1) items.push(null); items.push(x); });
        const arrow = (to, label, icon, off) => html`<button class="lb-pg lb-pg-arrow" type="button" data-action="lb-page" data-page="${to}" aria-label="${label}"${FD.u.attrs({ 'aria-disabled': off ? 'true' : null })}>${FD.icon(icon, { size: 18 })}</button>`;
        return html`<nav class="lb-pager" aria-label="Leaderboard pages">${arrow(0, 'First page (top of the board)', 'chevsleft', cur === 0)}${arrow(cur - 1, 'Previous page', 'left', cur === 0)}${items.map((x) => (x == null ? html`<span class="lb-gap" aria-hidden="true">\u2026</span>` : html`<button class="lb-pg" type="button" data-action="lb-page" data-page="${x}" aria-label="Page ${x + 1}"${FD.u.attrs({ 'aria-current': x === cur ? 'page' : null })}>${x + 1}</button>`))}${arrow(cur + 1, 'Next page', 'right', cur === n - 1)}</nav>`;
      }

      function panelHtml() {
        const q = query.trim().toLowerCase();
        if (q) {
          const found = data.players.filter((p) => p.name.toLowerCase().includes(q)).sort((a, b) => (b.xp || 0) - (a.xp || 0));
          return html`<div class="section-head"><h2>Players matching \u201C${query.trim()}\u201D</h2></div>
            ${found.length ? html`<ol class="board">${found.map((p, i) => row(FIND, p, i, false))}</ol>` : html`<p class="muted">Nobody called that yet. Check the spelling, or try just the first few letters.</p>`}`;
        }
        const t = TABS.find((x) => x.id === tab), list = data[tab], cur = pageNow(list), from = cur * PAGE, shownNow = list.slice(from, from + PAGE);
        if (tab === 'daily' && weekend) return html`<div class="section-head lb-head"><h2>${t.heading}</h2></div><div class="empty-state lb-none">${FD.pip('think', { size: 100 })}<p><strong>No daily challenge today</strong><br>There is no Daily Challenge on Saturdays and Sundays. The next one starts on Monday.</p><a class="btn btn-primary" href="#/free">Play Free Play</a></div>`
        return html`<div class="section-head lb-head"><h2>${t.heading}</h2><div class="lb-tools">${pager(list, cur)}${remote ? html`<button class="btn btn-ghost btn-sm" type="button" data-action="lb-refresh">${FD.icon('refresh', { size: 16 })}${loading ? 'Refreshing\u2026' : 'Refresh'}</button>` : ''}</div></div>
          ${note ? html`<p class="banner c-orange">${FD.icon('info', { size: 18 })}<span>${note}</span></p>` : ''}
          ${list.length ? html`${list.length > PAGE ? html`<p class="muted small lb-range" id="lb-range" aria-live="polite">Showing ${from + 1}\u2013${from + shownNow.length} of ${list.length} players</p>` : ''}<ol class="board">${shownNow.map((p, i) => row(t, p, from + i, true))}</ol>`
            : html`<div class="empty-state">${FD.pip('think', { size: 100 })}<p>${t.empty}</p>${t.noAction ? '' : html`<a class="btn btn-primary" href="#/daily">Play today\u2019s challenge</a>`}</div>`}`;
      }
      function drawPanel() { $('#lb-panel', main).innerHTML = flat(panelHtml()); }
      function markTabs() {
        main.querySelectorAll('[data-tab]').forEach((b) => { b.setAttribute('aria-selected', String(b.dataset.tab === tab && !query.trim())); b.tabIndex = b.dataset.tab === tab ? 0 : -1; });
        const panel = $('#lb-panel', main); panel.setAttribute('aria-labelledby', 'tab-' + tab);
      }

      function draw() {
        main.innerHTML = flat(html`<div class="container hub">
          <header class="hub-head"><p class="eyebrow">Across the org</p><h1>Leaderboard <span class="soon-tag soon-tag-lg">Coming soon</span></h1>
            <p class="lede">A shared leaderboard is on its way, so you can see how you rank across your organisation and follow the race for the top spot. Until then, this shows the players on this device.</p></header>
          ${FD.board.hidden() ? html`<p class="banner c-blue">${FD.icon('eye', { size: 18 })}<span>You\u2019re hidden from the leaderboard. You can change this in <a href="#/settings">Settings</a>.</span></p>` : FD.account.note('You\u2019re on this board as a guest. Sign in to use your own name.')}
          <div class="field lb-search"><label for="lb-q">Find a player</label><div class="search"><span aria-hidden="true">${FD.icon('search', { size: 18 })}</span><input id="lb-q" class="input" type="search" placeholder="Search by name\u2026" autocomplete="off" value="${query}"></div></div>
          <div class="tabs" role="tablist" aria-label="Leaderboards">${TABS.map((x) => html`<button class="tab" role="tab" id="tab-${x.id}" aria-controls="lb-panel" aria-selected="${String(x.id === tab && !query.trim())}" tabindex="${x.id === tab ? 0 : -1}" data-tab="${x.id}">${FD.icon(x.icon, { size: 18 })}${x.label}</button>`)}</div>
          <section class="card lb-card" id="lb-panel" role="tabpanel" aria-labelledby="tab-${tab}"></section>

        </div>`);
        drawPanel();
        const tabs = $('.tabs', main);
        const pick = (id) => { tab = id; page = null; query = ''; $('#lb-q', main).value = ''; markTabs(); drawPanel(); $('#tab-' + tab, main).focus(); };
        tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) pick(b.dataset.tab); });
        tabs.addEventListener('keydown', (e) => {
          const i = TABS.findIndex((x) => x.id === tab);
          const n = e.key === 'ArrowRight' ? (i + 1) % TABS.length : e.key === 'ArrowLeft' ? (i - 1 + TABS.length) % TABS.length : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : -1;
          if (n >= 0) { e.preventDefault(); pick(TABS[n].id); }
        });
        $('#lb-q', main).addEventListener('input', (e) => { query = e.target.value; markTabs(); drawPanel(); });
      }
      async function refresh() {
        if (!remote) return;
        loading = true; drawPanel();
        try { data = await FD.board.fetchRemote(); note = ''; }
        catch (e) { data = FD.board.local(); note = 'Couldn\u2019t reach the shared leaderboard, so you\u2019re seeing this device only.'; }
        loading = false; draw();
      }
      ui.actions['lb-refresh'] = refresh;
      ui.actions['lb-page'] = (el) => {
        if (el.getAttribute('aria-disabled') === 'true') return;
        page = Math.max(0, +el.dataset.page || 0); drawPanel();
        /* keep focus where it was: on the same arrow or page number, or on the current page when that arrow has just gone grey */
        const label = el.getAttribute('aria-label'), buttons = Array.from(main.querySelectorAll('.lb-pager button'));
        const keep = buttons.find((b) => b.getAttribute('aria-label') === label && b.getAttribute('aria-disabled') !== 'true') || main.querySelector('.lb-pager [aria-current="page"]');
        if (keep) keep.focus({ preventScroll: true });
      };
      ui.actions['lb-open'] = (el) => { const pl = data.players.find((x) => String(x.id) === el.dataset.pid); if (pl) ui.profileDialog(pl); };
      draw();
      if (remote) refresh();
    }
  };
})();
