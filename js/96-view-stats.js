/* PLAIGROUND · the stats sections of the Your profile page (js/98-view-profile.js): the key numbers, the Daily Challenge calendar, the road to Copilot Champion and the achievement\n   badges. (There is no Stats page of its own any more: an old #/stats link opens the profile.) */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, flat, attrs } = FD.u;
  const ui = FD.ui;

  /* what is showing right now: the month the calendar shows ('' = this month) and which badges. Opening the page starts on this month and All badges. */
  const view = { month: '', badges: 'all' };

  /* ---------- the Daily Challenge calendar: one month at a time, Monday first ---------- */
  const monthOf = (k) => k.slice(0, 7);
  const monthStep = (m, n) => { const t = +m.slice(0, 4) * 12 + (+m.slice(5, 7) - 1) + n; return `${Math.floor(t / 12)}-${FD.u.pad2((t % 12) + 1)}`; };
  const monthTitle = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1, 1)).toLocaleDateString('en-AU', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  /* the first month worth showing: when the Daily Challenge began, or the first day this player has a result for, whichever is earlier */
  const firstMonth = (p) => { const ks = Object.keys(p.daily.results).sort(), e = FD.config.dailyEpoch; return monthOf(ks.length && ks[0] < e ? ks[0] : e); };
  /* the month on show: never earlier than the first month, and never later than this one (the future has nothing in it yet) */
  const calState = () => {
    const p = FD.store.profile(), today = FD.u.dateKey(), cur = monthOf(today), first = firstMonth(p);
    const m = view.month && view.month >= first && view.month <= cur ? view.month : cur;
    return { p, today, cur, first, m };
  };
  /* green = solved, light blue = tried but not solved (it still keeps the streak), light grey = not played (or started and never finished) or still to come, dashed = weekend.
     A day that has gone by also gets a diagonal line in the same style. The words are there for screen readers, and as a tooltip. */
  const dayLabel = (k, st, r, today) => {
    const d = FD.u.fmtDateLong(k);
    if (st === 'off') return `${d}: weekend, no challenge`;
    if (st === 'paused') return `${d}: streak paused`;
    if (st === 'won') return r.kind === 'prompt' ? `${d}: solved, the strongest prompt first` : `${d}: solved in ${r.kind && r.kind !== 'hunt' ? FD.u.plural(r.hints, 'guess', 'guesses') : FD.u.plural(r.hints, 'hint')}`;
    if (st === 'tried') return `${d}: tried, not solved. Your streak carried on`;
    if (r && r.expired) return `${d}: started but not finished`;
    return k === today ? `${d}: today, not played yet` : k > today ? `${d}: still to come` : `${d}: not played`;
  };
  const calCells = (p, today, m) => {
    const count = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
    const lead = (FD.u.weekdayOfKey(`${m}-01`) + 6) % 7;
    const out = Array.from({ length: lead }, () => html`<li class="blank" aria-hidden="true"></li>`);
    for (let n = 1; n <= count; n++) {
      const k = `${m}-${FD.u.pad2(n)}`, r = p.daily.results[k];
      if (!r && k < FD.config.dailyEpoch) { out.push(html`<li class="blank" aria-hidden="true"></li>`); continue; } /* before the first challenge there is nothing to show */
      const st = FD.u.isWeekend(k) ? 'off' : r ? (r.won ? 'won' : r.expired ? 'none' : 'tried') : FD.store.isPaused(k, p) ? 'paused' : 'none', past = k < today && st !== 'paused', label = dayLabel(k, st, r, today);
      out.push(html`<li class="day ${st}${k === today ? ' today' : ''}${past ? ' past' : ''}" title="${label}"><span class="sr-only">${label}</span><span class="day-n" aria-hidden="true">${n}</span>${st === 'paused' ? html`<span class="day-ic" aria-hidden="true">${FD.icon('snow', { size: 12 })}</span>` : ''}${past ? html`<svg class="day-slash" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><line x1="5" y1="90" x2="95" y2="10"></line></svg>` : ''}</li>`);
    }
    return out;
  };
  const paintCalendar = () => {
    const host = document.getElementById('cal-host'); if (!host) return;
    const { p, today, cur, first, m } = calState();
    host.innerHTML = flat(html`${calCells(p, today, m)}`);
    const t = document.getElementById('cal-month'); if (t) t.textContent = monthTitle(m);
    document.querySelectorAll('.cal-btn').forEach((b) => { if (+b.dataset.dir < 0 ? m > first : m < cur) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true'); });
  };
  ui.actions['cal-month'] = (el) => {
    const { cur, first, m } = calState(), n = monthStep(m, +el.dataset.dir || 0);
    if (n < first || n > cur) return;
    view.month = n;
    paintCalendar();
  };

  /* ---------- the Daily streak flame: warm from day 1, hot from a week, blazing from a fortnight (FD.config.streakHeat) ---------- */
  const heatOf = (streak) => { const h = FD.config.streakHeat; return streak >= h.blazing ? 3 : streak >= h.hot ? 2 : streak >= 1 ? 1 : 0; };
  const HEAT_WORD = ['', 'warming up', 'hot', 'blazing'];

  /* ---------- the badge filter ---------- */
  const BADGE_VIEWS = [['all', 'All'], ['earned', 'Earned'], ['todo', 'Not earned yet']];

  /* ---------- the badge list ---------- */
  /* a badge that counts something up shows how far along it is (a small bar and "3 / 5"); one that is earned in a single go just says Locked */
  const badgeLi = (p, b) => {
    const got = p.badges[b.id], pr = got ? null : FD.badges.progress(b, p, FD.lib), pct = pr && pr.goal ? Math.round((pr.now / pr.goal) * 100) : 0;
    const status = got ? html`<small>Earned ${FD.u.fmtDateShort(FD.u.dateKey(new Date(got)))}</small>`
      : pr ? html`<span class="bdg-prog"><span class="bdg-track" aria-hidden="true"><i style="--p:${pct}%"></i></span><small><span class="sr-only">Progress: </span>${pr.now} / ${pr.goal}</small></span>`
        : html`<small class="muted">Locked</small>`;
    return html`<li class="badge ${got ? 'is-earned' : ''}">${ui.badge(b, !!got)}<div><strong>${b.name}</strong><p>${b.desc}</p>${status}</div></li>`;
  };
  const badgeList = (p, v) => {
    const list = FD.badges.all(FD.lib).filter((b) => v === 'all' || (v === 'earned') === !!p.badges[b.id]);
    if (list.length) return html`${list.map((b) => badgeLi(p, b))}`;
    return html`<li class="bf-empty">${v === 'earned' ? 'No badges yet. Play a game and your first one is on its way!' : 'You\u2019ve earned every badge. Wow!'}</li>`;
  };
  FD.statsUI = {
    /* a visit to the page starts on this month's calendar and All badges */
    reset() { view.month = ''; view.badges = 'all'; },
    /* the key numbers */
    numbers(p) {
      const tot = FD.scoring.totals(p), streak = FD.store.dailyStreak(), heat = heatOf(streak), mastered = FD.lib.features.filter((f) => FD.scoring.layers(p, f).mastered).length;
      return html`<section class="num-grid" aria-label="Key numbers">
        <div class="num num-total card" style="--n:${String(FD.scoring.totalScore(p)).length}"><strong>${FD.scoring.totalScore(p)}</strong><span>Total score</span></div>
        <div class="num card"><strong>${tot.puzzles}</strong><span>Puzzles played</span></div>
        <div class="num card num-streak heat-${heat}"><strong><span class="heat-ic" aria-hidden="true">${FD.icon('flame', { size: 24 })}</span>${streak}</strong><span>Daily streak${heat ? html`<span class="sr-only"> (${HEAT_WORD[heat]})</span>` : ''}</span></div>
        <div class="num card"><strong>${p.daily.max}</strong><span>Best daily streak</span></div>
        <div class="num card"><strong>${mastered}</strong><span>Features mastered</span></div>
      </section>`;
    },
    /* the Daily Challenge calendar beside the road to Copilot Champion */
    columns(p) {
      const cfg = FD.config, today = FD.u.dateKey(), rk = FD.scoring.rank(p.xp), cal = calState();
      return html`<div class="stats-cols stats-top">
        <section class="card cal-card" aria-labelledby="cal-h">
          <h2 id="cal-h">Daily Challenge</h2>
          <div class="cal-bar" role="group" aria-label="Choose a month">
            <button class="cal-btn" type="button" data-action="cal-month" data-dir="-1" aria-label="Previous month"${attrs({ 'aria-disabled': cal.m > cal.first ? null : 'true' })}>${FD.icon('left', { size: 20 })}</button>
            <strong class="cal-title" id="cal-month" aria-live="polite">${monthTitle(cal.m)}</strong>
            <button class="cal-btn" type="button" data-action="cal-month" data-dir="1" aria-label="Next month"${attrs({ 'aria-disabled': cal.m < cal.cur ? null : 'true' })}>${FD.icon('right', { size: 20 })}</button>
          </div>
          <ul class="cal-head" aria-hidden="true">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => html`<li>${d}</li>`)}</ul>
          <ol class="cal" id="cal-host" aria-labelledby="cal-h cal-month">${calCells(p, today, cal.m)}</ol>
        </section>
        <section class="card road-card" aria-labelledby="rank-h">
          <h2 id="rank-h">The road to Copilot Champion</h2>
          <ol class="ladder">${cfg.ranks.map((r, i) => {
            /* your icon sits on the rank you are on; a rank you have passed is a solid circle with a tick, and one still to come shows its own border with a lock in the middle */
            const here = i === rk.index, done = i < rk.index;
            const mark = here ? FD.avatar(p.name, p.color, 30, r.id, p.avatar) : done ? html`<span class="l-done">${FD.icon('check', { size: 18 })}</span>` : FD.rankLock(r.id, 30);
            return html`<li class="c-${r.color} ${here ? 'is-here' : done ? 'is-done' : 'is-ahead'}" data-rank="${r.id}"><span class="l-ring" aria-hidden="true">${mark}</span><strong>${r.name}</strong><small>${here ? p.xp : r.xp} XP</small>${here ? html`<span class="chip chip-solid c-blue">You are here</span>` : done ? html`<span class="sr-only">Reached</span>` : html`<span class="sr-only">Not reached yet</span>`}</li>`;
          })}</ol>
        </section>
      </div>`;
    },
    /* the achievement badges, with their filter */
    badges(p) {
      const badgeDefs = FD.badges.all(FD.lib), earned = badgeDefs.filter((b) => p.badges[b.id]);
      const count = { all: badgeDefs.length, earned: earned.length, todo: badgeDefs.length - earned.length };
      return html`<section class="card" aria-labelledby="bad-h">
        <div class="section-head"><h2 id="bad-h">Achievement badges <small>${earned.length} of ${badgeDefs.length}</small></h2></div>
        <div class="pill-radios bf" role="radiogroup" aria-label="Which badges to show">${BADGE_VIEWS.map(([v, label]) => html`<label class="pill-radio"><input type="radio" name="bf" value="${v}"${attrs({ checked: view.badges === v })}><span>${label} <small>${count[v]}</small></span></label>`)}</div>
        <p class="sr-only" id="bf-say" aria-live="polite"></p>
        <ul class="badge-grid" id="bf-grid">${badgeList(p, view.badges)}</ul>
      </section>`;
    },
    /* the badge filter swaps the list in place, and says what it is showing */
    wire(main) {
      const grid = main.querySelector('#bf-grid'), say = main.querySelector('#bf-say'); if (!grid) return;
      main.querySelectorAll('input[name="bf"]').forEach((r) => r.addEventListener('change', () => {
        const p = FD.store.profile(), defs = FD.badges.all(FD.lib), n = defs.filter((b) => p.badges[b.id]).length;
        view.badges = r.value;
        grid.innerHTML = flat(badgeList(p, view.badges));
        say.textContent = view.badges === 'all' ? `Showing all ${defs.length} badges` : view.badges === 'earned' ? `Showing the ${n} badges you have earned` : `Showing the ${defs.length - n} badges you have not earned yet`;
      }));
    }
  };})();
