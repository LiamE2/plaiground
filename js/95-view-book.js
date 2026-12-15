/* PLAIGROUND · Feature Library (collection). Every feature is open: tap one to see everything about it, in three layers that match the three game modes:
     Know it     (Feature Hunt: what it does and why it matters)
     Use it      (Scenario Match: the example scenarios)
     Prompt it   (Prompt Pick: a starter prompt, and the prompts you find by playing)
   A feature is Not collected until one of its puzzles is done, Collected once any puzzle is done and Mastered once all of them are.
   The Library opens with the player's learning pathway (where they are on the journey, and the Knowledge Check-in that found it), then the features grouped by learning pathway. */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, flat, $, mount } = FD.u;
  const ui = FD.ui;
  const META = FD.puzzles.META;
  /* how many features a page of the Feature Library shows */
  const PAGE = 20;

  /* three pies below the text of a card: a layer's icon filling in as its puzzles are done (a feature with no Prompt Pick prompts yet has two) */
  function pies(L) {
    const list = FD.puzzles.KINDS.filter((k) => k !== 'prompt' || L.prompt.total);
    return html`<span class="lpies" aria-hidden="true">${list.map((k) => { const pr = FD.result.progressOf(k, L); return ui.pie(k, pr.done, pr.total, { size: 30 }); })}</span><span class="sr-only">${list.map((k) => `${META[k].verb}: ${FD.result.progressText(k, L)}.`).join(' ')}</span>`;
  }

  /* White and grey until something is done, a wash of its pathway colour once any puzzle is done, and the full colour once every puzzle is. The status always sits above the pies. */
  function cardHtml(p, f) {
    const L = FD.scoring.layers(p, f), st = FD.scoring.bookState(p, f), pw = FD.data.pathMeta(f.pathway);
    return html`<li><button class="fcard is-${st} c-${pw.color}" type="button" data-fid="${f.id}" aria-haspopup="dialog">
      <span class="fcard-ic" aria-hidden="true">${FD.icon(pw.icon || 'sparkle', { size: 28 })}</span>
      <span class="fcard-name">${f.name}</span>
      <span class="fcard-foot">${ui.stateChip(st)}${pies(L)}</span>
      <span class="sr-only">${st === 'new' ? '' : pw.name + '. '}Opens the full details.</span>
    </button></li>`;
  }

  /* ---------- the popup: the three layers of a feature (Know it, Use it, Prompt it) ---------- */
  function detail(f) {
    const p = FD.store.profile(), st = FD.scoring.bookState(p, f), pw = FD.data.pathMeta(f.pathway);
    const d = ui.dialog({
      title: f.name, cls: 'dlg-wide dlg-book',
      body: html`<div class="detail-chips">${ui.pathChip(f.pathway)}${ui.stateChip(st, pw.color)}</div>
        ${FD.result.learn(f, { idp: 'bk-' })}`,
      onClose: () => { if (/^#\/(library|book)\//.test(location.hash)) history.replaceState(null, '', '#/library'); }
    });
    /* a link to another screen closes the popup on its way */
    d.addEventListener('click', (e) => { if (e.target.closest('[data-close-dlg]')) d.close(); });
    return d;
  }
  FD.bookDetail = detail;
  /* what the player can use at work (js/21-access.js): the dialog behind the What I can use button and the Change what I can use link */
  ui.actions['access-open'] = () => { FD.access.openDialog({ source: 'library' }); };
  ui.actions['met-open'] = (el) => { const f = FD.lib.byId[el.dataset.id]; if (f) detail(f); };

  /* ---------- your learning pathway: the journey, the Knowledge Check-in that found it, and how it has moved ---------- */
  const when = (t) => { try { return new Date(t).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } };
  const whenShort = (t, withYear) => { try { return new Date(t).toLocaleDateString('en-AU', withYear ? { day: 'numeric', month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' }); } catch (e) { return ''; } };
  /* The journey is a real progress bar through the stages: reaching a stage (the Knowledge Check-in placed the player on it) means starting its content, and the bar then fills across that stage as its puzzles are done (30% of the way
     to the next stage is a bar 30% along). Every stage has a stretch of bar after it, and the last stage's runs to an end bubble (a trophy, outlined until it is reached). A stage keeps its own icon once it is passed (there are no ticks), and hovering, focusing or tapping a stage
     says what that learning pathway is about. A player who cannot use the last pathways (Copilot Studio, say) is at the end of the last one they can use, not stuck at the start of it (FD.pathway.slot). The optional Governance & Security pathway
     (switched on by the player's access to the Admin Centres) is not on it: it sits to the right, past a gap and a vertical line, with a bar of its own, with its icon in the middle, that fills with how they did on its questions in the last Knowledge Check-in. */
  function journeyHtml() {
    const p = FD.store.profile(), stages = FD.lib.stages, taken = FD.pathway.taken(), cur = FD.pathway.stage(), now = FD.pathway.meta();
    const n = stages.length, pct = taken ? FD.pathway.progress() : 0, pctText = Math.round(pct * 100), fill = taken && n ? ((cur + pct) / n) * 100 : 0;
    const steps = stages.map((pw, i) => {
      const state = !taken ? 'todo' : i < cur ? 'passed' : i === cur ? 'now' : 'todo', tip = ui.pathBubble(pw);
      return html`<li class="jr-step info-wrap is-${state} c-${pw.color}"${FD.u.attrs({ 'aria-current': state === 'now' ? 'step' : '' })}>
        <button class="jr-tip" type="button" data-action="info-toggle" aria-describedby="${tip.id}"><span class="jr-node" aria-hidden="true">${FD.icon(pw.icon, { size: 18 })}</span><span class="jr-name">${pw.name}</span></button>
        ${tip.pop}
        <span class="sr-only">${state === 'passed' ? 'Passed.' : state === 'now' ? (pct >= 1 ? 'You are here, at the end of it.' : `You are here, ${pctText}% of the way through it.`) : 'Still ahead.'}</span>
      </li>`;
    });
    /* after the last stage the bar runs to an end bubble (a place the same size as a stage), outlined until the player reaches it and filled in the colour of the last pathway once they have */
    const ended = taken && n > 0 && cur === n - 1 && pct >= 1, redo = taken && !!(FD.assess && FD.assess.flow(p.assessment).done), endTip = ended ? 'You have reached the end of the learning pathway.' : 'The end of the learning pathway, still ahead.';
    steps.push(html`<li class="jr-tail is-${ended ? 'ended' : 'todo'} c-${(stages[n - 1] || {}).color || 'blue'}"><span class="jr-node" aria-hidden="true">${FD.icon('trophy', { size: 18 })}</span><span class="jr-name" aria-hidden="true">Learning pathway<br>complete</span><span class="sr-only">${endTip}</span></li>`);
    const hist = Array.isArray(p.assessHistory) ? p.assessHistory : [];
    const it = FD.lib.pathById.it, lvl = FD.pathway.itLevel(), lvlName = lvl ? FD.pathway.itLevels[lvl - 1] : 'Not checked yet';
    /* Governance & Security looks like one more stage on a bar of its own, after a gap and a line: its icon stays in the middle of the bar, which fills with the level (a third for each level), with the name under it */
    const itTip = it && ui.pathBubble(it);
    const itBox = it && FD.pathway.itOn()
      ? html`<span class="jr-div" aria-hidden="true"></span>
        <div class="jr-it info-wrap c-${it.color} ${lvl ? 'is-on' : 'is-todo'}" role="group" aria-labelledby="jr-it-h" style="--fill:${Math.round((lvl / 3) * 100)}">
          <div class="jr-it-rail" role="progressbar" aria-labelledby="jr-it-h" aria-valuemin="0" aria-valuemax="3" aria-valuenow="${lvl}" aria-valuetext="${lvlName}"><span class="jr-it-fill"></span></div>
          <button class="jr-tip jr-it-pin" type="button" data-action="info-toggle" aria-describedby="${itTip.id}" aria-label="${it.name}"><span class="jr-node" aria-hidden="true">${FD.icon(it.icon, { size: 18 })}</span></button>
          <span class="jr-name" id="jr-it-h">${it.name}</span>
          ${itTip.pop}
        </div>`
      : '';
    return html`<section class="card journey" aria-labelledby="jr-h">
      <div class="jr-top">
        <div class="jr-pip" aria-hidden="true">${FD.pip(taken ? 'cheer' : 'think', { size: 64 })}</div>
        <div class="jr-intro">
          <h2 id="jr-h">Your learning pathway</h2>
          ${taken
            ? html`<p>${ended ? html`Congratulations, you\u2019ve reached the end of the learning pathway! Keep exploring and learning new features until you\u2019ve mastered everything.` : html`You\u2019re on <strong>${now.name}</strong>${cur < n - 1 ? html`, on your way to <strong>${stages[cur + 1].name}</strong>` : ', the last pathway'}. ${now.blurb}.`}</p>`
            : html`<p>Take a Knowledge Check-in to find your place on the learning pathway. It\u2019s a short set of questions, and it tailors your puzzles and packs to you. Until then, everything starts at the beginning.</p>`}
        </div>
        <div class="jr-go"><a class="btn ${taken ? 'btn-ghost' : 'btn-primary'}" href="#/knowledge">${FD.icon('target', { size: 20 })}${taken ? (redo ? 'Re-explore pathways' : 'Do a Knowledge Check-in') : 'Take your first Knowledge Check-in'}</a></div>
      </div>
      <div class="jr-prog">
        <ol class="jr-track${taken && now ? ' c-' + now.color : ''}${ended ? ' is-ended' : ''}" style="--n:${stages.length + 1};--fill:${fill}" aria-label="Learning pathway stages">${steps}</ol>
        ${itBox}
      </div>
      ${hist.length ? html`<div class="jr-tl"><button class="btn btn-ghost btn-sm" type="button" id="jr-tl-btn" aria-expanded="false" aria-controls="jr-tl-panel">${FD.icon('up', { size: 16 })}<span class="jr-tl-label">Show my timeline</span></button>
        <div class="jr-tl-panel" id="jr-tl-panel" hidden></div></div>` : ''}
    </section>`;
  }

  /* the timeline: a line graph of where each Knowledge Check-in placed the player (the height is the stage). It is drawn at the width it is shown at, so its writing stays readable on a phone. */
  function timelineHtml(width) {
    const stages = FD.lib.stages, last = stages.length - 1;
    /* each saved stage is read onto the pathways the player can use (FD.pathway.slot): one they cannot use is the next one they can, or the top of the graph when it was past the last */
    const hist = (FD.store.profile().assessHistory || []).slice(-24).map((h) => ({ at: h.at, stage: FD.pathway.slot(h.stage).index })), n = hist.length;
    const W = Math.max(280, Math.round(width)), wide = W >= 600, G = wide ? 206 : 34, R = 20, T = 16, rowH = 40, B = 40, H = T + rowH * last + B + 8;
    const plotW = W - G - R, y = (s) => T + (last - s) * rowH + 6, x = (i) => (n === 1 ? G + plotW / 2 : G + 16 + ((plotW - 32) * i) / (n - 1));
    const years = new Set(hist.map((h) => new Date(h.at).getFullYear())), withYear = years.size > 1;
    let step = Math.max(1, Math.ceil(n / Math.max(1, Math.floor((plotW - 32) / 56))));
    while (n > 1 && (n - 1) % step !== 0 && step < n - 1) step++;
    const esc = FD.u.esc;
    const grid = stages.map((pw, s) => `<line class="tl-grid" x1="${G - 8}" x2="${W - R}" y1="${y(s)}" y2="${y(s)}"/><text class="tl-ylab" x="${G - 14}" y="${y(s) + 4}" text-anchor="end">${wide ? esc(pw.name) : s + 1}</text>`).join('');
    const line = n > 1 ? `<polyline class="tl-line" points="${hist.map((h, i) => x(i) + ',' + y(h.stage)).join(' ')}"/>` : '';
    const dots = hist.map((h, i) => { const pw = stages[Math.max(0, Math.min(last, h.stage))]; return `<g class="c-${pw.color}"><circle class="tl-dot${i === n - 1 ? ' is-last' : ''}" cx="${x(i)}" cy="${y(h.stage)}" r="${i === n - 1 ? 10 : 7}"/></g>`; }).join('');
    const xlabs = hist.map((h, i) => (i % step === 0 || i === n - 1 ? `<text class="tl-xlab" x="${x(i)}" y="${H - 12}" text-anchor="middle">${esc(whenShort(h.at, withYear))}</text>` : '')).join('');
    const first = hist[0], lastH = hist[n - 1], name = (s) => stages[Math.max(0, Math.min(last, s))].name;
    const label = n > 1 ? `Your learning pathway over time, from ${name(first.stage)} on ${when(first.at)} to ${name(lastH.stage)} on ${when(lastH.at)}.` : `Your first Knowledge Check-in, on ${when(first.at)}, placed you on ${name(first.stage)}.`;
    return html`<svg class="tl-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${label}">${FD.u.raw(grid + line + dots + xlabs)}</svg>
      ${wide ? '' : html`<ol class="tl-key" aria-hidden="true">${stages.map((pw, s) => html`<li class="c-${pw.color}"><span class="tl-key-n">${s + 1}</span>${pw.name}</li>`)}</ol>`}
      <ol class="sr-only">${hist.map((h) => html`<li>${when(h.at)}: ${name(h.stage)}</li>`)}</ol>`;
  }

  /* ---------- features by learning pathway ---------- */
  const barColor = (k) => (META[k].color === 'blue-50' ? 'blue' : META[k].color);
  const layerKey = { hunt: 'know', match: 'use', prompt: 'prompt' };
  /* one pathway opened up: how many of its puzzles are done in each game mode (a ring and a bar for each) */
  function pathwayDetail(row) {
    const c = row.pathway, pz = row.puzzles, sum = (k) => pz[layerKey[k]];
    const done = FD.puzzles.KINDS.reduce((a, k) => a + sum(k).done, 0), total = FD.puzzles.KINDS.reduce((a, k) => a + sum(k).total, 0);
    return html`<div class="trk-head"><h3 id="trk-detail-h">${c.name}<small>${row.total} ${row.total === 1 ? 'feature' : 'features'} \u00B7 ${row.mastered} mastered</small></h3><div class="trk-actions"><button class="btn btn-ghost btn-sm" type="button" data-action="pw-play" data-id="${c.id}">${FD.icon('shuffle', { size: 16 })}Play this pathway</button><button class="btn btn-ghost btn-sm" type="button" data-action="trk-close">${FD.icon('x', { size: 16 })}Close</button></div></div>
      <div class="coll-grid">
        <div class="coll-ring">${ui.ring(total ? (done / total) * 100 : 0, { size: 128, stroke: 14, color: c.color, label: `${done}/${total}`, sub: 'puzzles' })}</div>
        <div class="coll-bars">${FD.puzzles.KINDS.map((k) => { const M = META[k], pr = sum(k); return html`<div class="cb"><span class="cb-label"><span class="chip c-${M.color}">${FD.icon(M.icon, { size: 14 })}${M.verb}</span><small>${M.name}</small></span>${ui.bar(pr.total ? (pr.done / pr.total) * 100 : 0, barColor(k), `${M.verb} puzzles done in ${c.name}`)}<span class="cb-n">${pr.done}/${pr.total}</span></div>`; })}</div>
      </div>`;
  }

  FD.views.book = {
    title: 'Feature Library',
    render(main, ctx) {
      const lib = FD.lib, p = FD.store.profile();
      const states = Object.fromEntries(lib.features.map((x) => [x.id, FD.scoring.bookState(p, x)]));
      const have = lib.features.filter((x) => states[x.id] === 'collected' || states[x.id] === 'mastered').length;
      const master = FD.badges.masterStatus(p, lib);
      const offPaths = FD.access.hiddenPathways(); /* what the player said they cannot use: a learning pathway with nothing left in it stays on the list, greyed */
      const f = { q: '', path: 'all', status: 'all', page: 1 };
      let openPath = '';

      main.innerHTML = flat(html`<div class="container hub">
        <header class="hub-head book-head">
          <div><p class="eyebrow">Your collection</p><h1>Feature Library</h1>
            <p class="lede">${ui.MODE_TEXT.book}</p></div>
          <div class="book-ring">${ui.ring(lib.features.length ? (have / lib.features.length) * 100 : 0, { size: 112, stroke: 12, color: 'green', label: `${have}/${lib.features.length}`, sub: 'collected' })}</div>
        </header>
        ${journeyHtml()}
        <section class="card master-card tracker" aria-labelledby="trk-h">
          <div class="trk-top"><h2 id="trk-h">Features by learning pathway</h2>
            <button class="btn btn-ghost btn-sm acc-btn" type="button" id="bk-access" data-action="access-open" aria-haspopup="dialog">${FD.icon('sliders', { size: 16 })}What I can use</button></div>
          <p class="muted">Collect a feature with any puzzle, and master it by finishing them all. Select a learning pathway to see your progress across each game mode.</p>
          <ul class="master-list" aria-labelledby="trk-h">${master.rows.map((r) => { return html`<li><button class="mtile c-${r.pathway.color} ${r.master ? 'is-master' : ''}" type="button" data-action="trk-open" data-path="${r.pathway.id}" aria-expanded="false" aria-controls="trk-detail"><span class="m-ic" aria-hidden="true">${FD.icon(r.master ? 'crown' : r.pathway.icon || 'sparkle', { size: 20 })}</span><span class="m-name">${r.pathway.name}</span>${ui.nbar(r.have, r.mastered, r.total, r.pathway.color)}<span class="m-nums"><span class="sr-only">${r.have} of ${r.total} features collected, ${r.mastered} of ${r.total} mastered.</span><span aria-hidden="true"><strong>${r.have}/${r.total}</strong> collected<span class="m-sep"></span><strong>${r.mastered}/${r.total}</strong> mastered</span></span></button></li>`; })}
            ${offPaths.map((pw) => html`<li><div class="mtile mtile-off c-${pw.color}"><span class="m-ic" aria-hidden="true">${FD.icon('lock', { size: 20 })}</span><span class="m-name">${pw.name}</span><span class="m-nums">Not available to you</span></div></li>`)}</ul>
          <div class="trk-detail" id="trk-detail" role="region" aria-labelledby="trk-detail-h" hidden></div>
        </section>
        <div class="book-bar"><form class="book-filters" role="search" aria-label="Filter the Feature Library">
          <div class="field grow"><label for="bk-q">Search</label><div class="search"><span aria-hidden="true">${FD.icon('search', { size: 18 })}</span><input id="bk-q" class="input" type="search" placeholder="Search features\u2026" autocomplete="off"></div></div>
          <div class="field"><label for="bk-path">Learning pathway</label><select id="bk-path" class="select"><option value="all">All</option>${lib.pathways.filter((c) => lib.features.some((x) => x.pathway === c.id)).map((c) => html`<option value="${c.id}">${c.name}</option>`)}</select></div>
          <div class="field"><label for="bk-st">Show</label><select id="bk-st" class="select"><option value="all">Everything</option><option value="new">Not collected</option><option value="collected">Collected</option><option value="mastered">Mastered</option></select></div>
        </form>
        <nav class="pager" id="bk-pager" aria-label="Feature Library pages" hidden></nav></div>
        <p class="muted" id="bk-count" aria-live="polite"></p>
        <ul class="fgrid" id="bk-grid"></ul>
      </div>`);

      /* the pathway tiles: tapping one opens its progress under the tiles (tapping it again, or Close, puts it away) */
      const detailEl = $('#trk-detail', main), tiles = Array.from(main.querySelectorAll('.mtile'));
      function paintTracker(focusTile) {
        tiles.forEach((t) => { const on = t.dataset.path === openPath; t.classList.toggle('is-open', on); t.setAttribute('aria-expanded', String(on)); });
        const row = master.rows.find((r) => r.pathway.id === openPath);
        detailEl.hidden = !row;
        detailEl.className = 'trk-detail' + (row ? ' c-' + row.pathway.color : '');
        detailEl.innerHTML = row ? flat(pathwayDetail(row)) : '';
        if (row) detailEl.scrollIntoView({ block: 'nearest', behavior: FD.u.reduceMotion() ? 'auto' : 'smooth' });
        if (focusTile) { const t = tiles.find((x) => x.dataset.path === openPath) || tiles[0]; if (t) t.focus({ preventScroll: true }); }
      }
      ui.actions['trk-open'] = (el) => { openPath = openPath === el.dataset.path ? '' : el.dataset.path; paintTracker(false); };
      ui.actions['trk-close'] = () => { const was = openPath; openPath = ''; paintTracker(false); const t = tiles.find((x) => x.dataset.path === was); if (t) t.focus(); };
      ui.actions['pw-play'] = (el) => {
        const meta = FD.store.state.meta;
        meta.free = Object.assign({}, meta.free, { pathway: [el.dataset.id] });
        FD.store.save();
        ui.go('/free');
      };

      const grid = $('#bk-grid', main), pager = $('#bk-pager', main);
      /* the page numbers: three at a time (this one and its neighbours), with a gap mark on a side that has more pages beyond it */
      function pageList(pages) {
        if (pages <= 3) return Array.from({ length: pages }, (_, i) => i + 1);
        const start = Math.max(1, Math.min(pages - 2, f.page - 1)), out = [];
        if (start > 1) out.push(0);
        for (let n = start; n < start + 3; n++) out.push(n);
        if (start + 2 < pages) out.push(0);
        return out;
      }
      function drawPager(pages) {
        pager.hidden = pages < 2;
        if (pages < 2) { pager.innerHTML = ''; return; }
        pager.innerHTML = flat(html`<button class="pg-btn pg-arrow" type="button" data-page="${f.page - 1}" aria-label="Previous page"${FD.u.attrs({ disabled: f.page <= 1 })}>${FD.icon('left', { size: 18 })}</button>
          <ol class="pg-list">${pageList(pages).map((n) => (n ? html`<li><button class="pg-btn${n === f.page ? ' is-on' : ''}" type="button" data-page="${n}" aria-label="Page ${n} of ${pages}"${FD.u.attrs({ 'aria-current': n === f.page ? 'page' : '' })}>${n}</button></li>` : html`<li class="pg-gap" aria-hidden="true">\u2026</li>`))}</ol>
          <button class="pg-btn pg-arrow" type="button" data-page="${f.page + 1}" aria-label="Next page"${FD.u.attrs({ disabled: f.page >= pages })}>${FD.icon('right', { size: 18 })}</button>`);
      }
      function draw() {
        const q = FD.match.norm(f.q);
        const list = lib.features.filter((x) => {
          const s = states[x.id];
          if (f.path !== 'all' && x.pathway !== f.path) return false;
          if (f.status === 'collected' ? !(s === 'collected' || s === 'mastered') : f.status !== 'all' && s !== f.status) return false; /* Collected includes the mastered ones */
          if (q && !FD.match.norm(x.name).includes(q) && !x.aliases.some((a) => FD.match.norm(a).includes(q))) return false;
          return true;
        });
        const pages = Math.max(1, Math.ceil(list.length / PAGE));
        f.page = Math.max(1, Math.min(pages, f.page));
        const from = (f.page - 1) * PAGE, shown = list.slice(from, from + PAGE);
        mount(grid, shown.map((x) => cardHtml(p, x)));
        $('#bk-count', main).textContent = list.length ? `Showing ${from + 1} to ${from + shown.length} of ${list.length}${list.length === lib.features.length ? '' : ' matching'} features` : 'No features match.';
        drawPager(pages);
      }
      draw();
      $('.book-filters', main).addEventListener('submit', (e) => e.preventDefault());
      $('#bk-q', main).addEventListener('input', (e) => { f.q = e.target.value; f.page = 1; draw(); });
      $('#bk-path', main).addEventListener('change', (e) => { f.path = e.target.value; f.page = 1; draw(); });
      $('#bk-st', main).addEventListener('change', (e) => { f.status = e.target.value; f.page = 1; draw(); });
      /* another page: the screen stays where it is (the page buttons are above the cards), and the focus stays on the page buttons */
      pager.addEventListener('click', (e) => {
        const b = e.target.closest('[data-page]'); if (!b || b.disabled) return;
        f.page = +b.dataset.page; draw();
        const on = pager.querySelector('.pg-btn.is-on'); if (on) on.focus({ preventScroll: true });
      });

      /* the timeline of Knowledge Check-ins opens under the journey as a graph, and is redrawn if the page is resized */
      const tlBtn = $('#jr-tl-btn', main), tlPanel = $('#jr-tl-panel', main);
      let tlObs = null, tlWidth = 0;
      const drawTl = () => { tlWidth = tlPanel.clientWidth; tlPanel.innerHTML = flat(timelineHtml(Math.max(280, tlWidth - 34))); };
      if (tlBtn) {
        tlBtn.addEventListener('click', () => {
          const open = tlBtn.getAttribute('aria-expanded') !== 'true';
          tlBtn.setAttribute('aria-expanded', String(open));
          tlBtn.querySelector('.jr-tl-label').textContent = open ? 'Hide my timeline' : 'Show my timeline';
          tlPanel.hidden = !open;
          if (tlObs) { tlObs.disconnect(); tlObs = null; }
          if (open) {
            drawTl();
            if (window.ResizeObserver) { tlObs = new ResizeObserver(() => { if (Math.abs(tlPanel.clientWidth - tlWidth) > 1) drawTl(); }); tlObs.observe(tlPanel); }
          }
        });
      }
      grid.addEventListener('click', (e) => { const b = e.target.closest('[data-fid]'); if (b) detail(lib.byId[b.dataset.fid]); });
      if (ctx.params.id && lib.byId[ctx.params.id] && FD.access.featureOk(ctx.params.id)) detail(lib.byId[ctx.params.id]);
      return () => { if (tlObs) tlObs.disconnect(); };
    }
  };
})();
