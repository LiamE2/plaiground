/* PLAIGROUND - Prompt Pick's ordering screen: put the four prompts of a scenario in order, from strongest to weakest, then check the order (the cards move into the true order, then the answer grows out of the same cards).
   FD.quizUI.mountRank(host, spec) is what FD.quizUI.mount (js/98-view-quiz.js) hands a Prompt Pick question to. Scenario Match never comes through here.
   Ways to reorder, all with the same result: drag a card (Pointer Events: mouse, touch and pen; the handle is the only part that holds back page scrolling on a touchscreen), the Move up and
   Move down buttons on every card, or Alt+ArrowUp / Alt+ArrowDown on a focused card. Every move is announced ("Prompt 3 moved to position 2 of 4"). The cards have no letters: the position number is their name.
   Checking: the order is scored by FD.prompts.score() (see FD.config.promptPick) and banked; if it is not the true order the SAME cards slide (FLIP, element.animate) into the true order in front of the
   player. Then the answer is ADDED to the same stage, nothing is re-rendered: the Strongest/Weakest labels and the Check button fold away, a headline (points and title) opens above the first card, each card gets
   "You put this 3rd" (a tick when it was exactly right, a cross otherwise) and a drop-down arrow that opens its ingredients, why and points, and last the buttons for the way on appear.
   #pk-stage[data-phase] is "ordering", "moving" (the cards are sliding), then "answer" (the additions are arriving); data-moving is "true" only while the cards slide, the class pk-moved is added when cards really
   moved, and data-ready="true" is set when everything has arrived (the focus has gone to the headline). With reduced motion, or when a game comes back to a checked round, the answer is simply there (pk-instant).
   spec = {
     kind: 'prompt', scn, order        the scenario and the four option indexes in the order they were first shown
     live                              the order on screen when it was last saved (a game coming back), or omitted
     solved                            { points, solved, exact, order } when the round was already checked (a saved round waiting for Next, or a Daily result being revisited)
     onMove(state)                     after every move (state.live is the new order: save it)
     record(res)                       the check: bank it and return what recording returned (it is celebrated for you). res = { tries: 1, points, solved, exact, order, picks, score }
     finish(res, out)                  what to show under the answer: { buttons, note } or { panel } (called when the answer has arrived)
     quiet, noFocus
   }
   The returned controller: { kind, scn, state: { order (as first shown), live, moved, done, wrong: [] }, host, check(), showAnswer(), shift(oi, -1 | 1), destroy() } */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, flat, $, announce } = FD.u;
  const ui = FD.ui;
  const ORD = ['1st', '2nd', '3rd', '4th'];
  const MOVE_MS = 1000, HOLD_MS = 200; /* the cards travel for MOVE_MS and rest a moment in their places; then the answer arrives over about a second */
  const MARKS_AT = 380, MARK_STEP = 90, FOOT_GAP = 300, DONE_GAP = 280;
  const same = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]);
  const n1 = (n) => String(Math.round(n * 10) / 10);
  const icon = (name, size) => FD.icon(name, { size: size || 18 });

  /* ======================================================================== the ordering screen */
  const cardHtml = (scn, oi, pos) => html`<li class="pk-card" id="pk-card-${oi}" data-oi="${oi}" tabindex="0">
        <span class="pk-handle" aria-hidden="true">${icon('grip', 22)}</span>
        <span class="pk-pos"><span class="sr-only">Position </span><b>${pos + 1}</b><span class="sr-only"> of 4</span></span>
        <span class="pl-text pk-text"><span class="sr-only">Prompt: </span>${scn.options[oi].text}</span>
        <span class="pk-moves">
          <button type="button" class="pk-mv" data-action="pk-up" data-oi="${oi}" aria-label="Move prompt ${pos + 1} up" title="Move up">${icon('up', 20)}</button>
          <button type="button" class="pk-mv" data-action="pk-down" data-oi="${oi}" aria-label="Move prompt ${pos + 1} down" title="Move down">${icon('down', 20)}</button>
        </span></li>`;
  const stageHtml = (scn, live) => html`<section class="card pk-rank" id="pk-stage" data-moving="false" data-phase="ordering" aria-labelledby="pk-rank-h">
      <h2 id="pk-rank-h" class="sr-only">Put the prompts in order, from strongest to weakest.</h2>
      <p class="sr-only" id="pk-help">Use each prompt's Move up and Move down buttons, or press Alt with the Up or Down arrow on a prompt.</p>
      <p class="pk-end pk-end-top" aria-hidden="true"><span class="pk-pill is-top">${icon('up', 16)}Strongest</span></p>
      <ol class="pk-list" id="pk-list" aria-label="The four prompts, strongest first" aria-describedby="pk-help">${live.map((oi, k) => cardHtml(scn, oi, k))}</ol>
      <p class="pk-end pk-end-bottom" aria-hidden="true"><span class="pk-pill is-bottom">${icon('down', 16)}Weakest</span></p>
      <div class="pk-actions"><button class="btn btn-primary btn-lg" type="button" id="pk-check" data-action="pk-check">${icon('check', 20)}Check my order</button></div>
      <p class="sr-only" id="pk-live" role="status" aria-live="polite"></p>
    </section>`;

  /* ======================================================================== the answer, added to the stage */
  const stateOf = (res, sc) => (!sc ? 'shown' : res.exact ? 'exact' : res.solved ? 'solved' : 'miss');
  const HEAD = { exact: 'Perfect order!', solved: 'Strongest first, well done!', miss: 'Not this time, here is the right order', shown: 'Here is the right order' };
  /* the headline block: just the points for the round and what it was (nothing about Brush Up up here: the foot has the one Brush Up note) */
  const headHtml = (res, sc, state) => html`<div class="pk-head-in"><div class="pk-head-row">${sc ? html`<span class="pl-pts pk-pts${res.points ? '' : ' is-none'}"><strong>+${res.points}</strong> points</span>` : ''}<h2 id="pk-reveal-h" class="pk-title" tabindex="-1">${HEAD[state]}</h2></div></div>`;
  /* the bit that grows out of the bottom of one card: where the player put it, and under it the whole-width strip that opens the panel (the strip is ONE button: the mark, "You put this 2nd", and the arrow).
     Hovering the card (a mouse or pen) opens the panel too; the panel holds the ingredients, why and the points for that place. The card is already in its TRUE place, so r + 1 is its position. */
  const toggleLabel = (el, open) => `${el.dataset.put ? `You put this ${el.dataset.put}. ` : ''}${open ? 'Hide' : 'Show'} why this prompt is in position ${el.dataset.pos}`;
  const afterHtml = (scn, oi, r, p, w) => {
    const o = scn.options[oi], ok = !!p && p.credit === 1, put = p ? ORD[p.at - 1] : '';
    return html`<div class="pk-after"><div class="pk-after-in">
        <div class="pk-mrow"><button type="button" class="pk-toggle" data-action="pk-toggle" aria-expanded="false" aria-controls="pk-panel-${oi}" data-pos="${r + 1}" data-put="${put}" data-rank="${ORD[r]}" aria-label="${p ? `You put this ${put}. ` : ''}Show why this prompt is in position ${r + 1}">${p
          ? html`<span class="pk-mark is-${ok ? 'exact' : 'off'}">${icon(ok ? 'check' : 'x', 16)}You put this ${put}</span>`
          : html`<span class="pk-mark is-plain">See why it is here</span>`}<span class="pk-chev" aria-hidden="true">${icon('chevdown', 22)}</span></button></div>
        <div class="pk-panel" id="pk-panel-${oi}" role="region" aria-label="Why this prompt is in position ${r + 1}"><div class="pk-panel-in">
          ${FD.quizUI.ingStrip(o.has)}
          <p class="pk-t-why"><span class="sr-only">Why: </span>${o.why}</p>
          ${p ? html`<p class="pk-t-pts"><strong>+${n1(p.points)}</strong> of ${w[r]} points</p>` : ''}</div></div></div></div>`;
  };

  /* ======================================================================== mounting it */
  function mountRank(host, spec) {
    const { scn } = spec, P = FD.prompts, U = FD.quizUI, reduce = () => FD.u.reduceMotion();
    const start = spec.order.slice(), valid = U.validOrder;
    const given = valid(spec.live) ? spec.live.slice() : start.slice();
    const st = { order: start, live: given, wrong: [], done: false, moved: !same(given, start) };
    host.innerHTML = flat(html`${U.scenarioCard('prompt', scn)}${stageHtml(scn, st.live)}<p class="sr-only" id="pl-status"></p><div class="pl-after" id="pl-after"></div>`);
    const list = $('#pk-list', host), stage = $('#pk-stage', host), live = $('#pk-live', host);
    const cards = () => Array.from(list.children);
    let drag = null, raf = 0, timer = 0, anim = null, rev = null;

    const say = (text) => { live.textContent = ''; clearTimeout(timer); timer = setTimeout(() => { live.textContent = text; }, 30); };
    /* the numbers and the end buttons follow the cards */
    function sync() {
      const cs = cards();
      st.live = cs.map((c) => +c.dataset.oi);
      cs.forEach((c, k) => {
        const b = $('.pk-pos b', c), up = $('[data-action="pk-up"]', c), down = $('[data-action="pk-down"]', c);
        if (b) b.textContent = String(k + 1);
        if (up) { up.setAttribute('aria-disabled', String(k === 0)); up.setAttribute('aria-label', `Move prompt ${k + 1} up`); }
        if (down) { down.setAttribute('aria-disabled', String(k === cs.length - 1)); down.setAttribute('aria-label', `Move prompt ${k + 1} down`); }
      });
    }
    /* move the cards, sliding every one from where it was to where it is now (nothing slides under reduced motion) */
    function flip(mutate) {
      const cs = cards(), before = cs.map((c) => c.getBoundingClientRect().top);
      cs.forEach((c) => { c.style.transition = 'none'; c.style.transform = ''; });
      mutate();
      if (!reduce()) {
        cs.forEach((c, i) => { const d = before[i] - c.getBoundingClientRect().top; if (Math.abs(d) > 0.5) c.style.transform = `translateY(${d}px)`; });
        void list.offsetHeight;
      }
      cs.forEach((c) => { c.style.transition = ''; c.style.transform = ''; });
    }
    /* put a card at an index (0 to 3). Focus stays where it was, even though the browser drops it when a node moves. */
    function place(c, to) {
      const from = cards().indexOf(c), active = document.activeElement;
      flip(() => { const rest = cards().filter((x) => x !== c); list.insertBefore(c, rest[to] || null); });
      if (active && active !== document.body && list.contains(active) && document.activeElement !== active) active.focus({ preventScroll: true });
      sync(); st.moved = true;
      say(`Prompt ${from + 1} moved to position ${to + 1} of 4`);
      if (spec.onMove) spec.onMove(st);
    }
    function shift(oi, dir) {
      if (st.done) return false;
      const c = $('#pk-card-' + oi, host); if (!c) return false;
      const at = cards().indexOf(c), to = at + dir;
      if (to < 0 || to > 3) { say(`This prompt is already ${to < 0 ? 'first' : 'last'}.`); return false; }
      place(c, to); return true;
    }

    /* ---------- dragging ---------- */
    /* where every card rests (page coordinates, from the layout, so a card still sliding from an earlier move cannot give a wrong answer) */
    function measure() {
      const cs = cards();
      cs.forEach((c) => { c.style.transition = 'none'; c.style.transform = ''; });
      const base = list.getBoundingClientRect().top + window.scrollY, rects = cs.map((c) => ({ top: base + c.offsetTop, h: c.offsetHeight }));
      cs.forEach((c) => { c.style.transition = ''; });
      return { cs, rects };
    }
    /* The dragged card follows the pointer but never leaves the list (so dragging past the top or the bottom holds it at the end). Its target place is worked out from its EDGES, not its middle:
       moving up it passes a card when its top edge is above that card's middle, moving down when its bottom edge is below it. That way a card that is taller than its neighbour can still reach the
       first and the last place (with its middle it never could: held at the top, its middle sat below the middle of a taller first card). */
    function layout() {
      const d = drag, n = d.rects.length, r = d.rects[d.idx], first = d.rects[0], last = d.rects[n - 1];
      const dy = (d.y - d.y0) + (window.scrollY - d.sy);
      const off = Math.max(first.top - r.top, Math.min(last.top + last.h - (r.top + r.h), dy));
      const top = r.top + off, bottom = top + r.h;
      let t = d.idx;
      for (let j = d.idx + 1; j < n; j++) if (bottom > d.rects[j].top + d.rects[j].h / 2) t = j;
      for (let j = d.idx - 1; j >= 0; j--) if (top < d.rects[j].top + d.rects[j].h / 2) t = j;
      d.target = t;
      d.c.style.transform = `translateY(${off}px)`;
      const step = r.h + d.gap;
      d.cs.forEach((x, j) => { if (j === d.idx) return; const s = j > d.idx && j <= t ? -step : j < d.idx && j >= t ? step : 0; x.style.transform = s ? `translateY(${s}px)` : ''; });
    }
    function tick() {
      if (!drag || !drag.active) return;
      const vh = window.innerHeight, y = drag.y, edge = 72;
      const v = y < edge ? -Math.ceil((edge - y) / 5) : y > vh - edge ? Math.ceil((y - (vh - edge)) / 5) : 0;
      if (v) { window.scrollBy(0, Math.max(-18, Math.min(18, v))); layout(); }
      raf = requestAnimationFrame(tick);
    }
    function begin() {
      drag.active = true;
      drag.c.classList.add('is-drag'); list.classList.add('is-sorting');
      drag.c.focus({ preventScroll: true });
      say(`Picked up the prompt at position ${drag.idx + 1}. Drag it to a new position.`);
      raf = requestAnimationFrame(tick);
    }
    function end(cancel) {
      const d = drag; if (!d) return;
      drag = null; cancelAnimationFrame(raf);
      try { d.c.releasePointerCapture(d.id); } catch (_) { /* already released */ }
      if (!d.active) return;
      d.c.classList.remove('is-drag');
      if (cancel || d.target === d.idx) { flip(() => {}); if (cancel) say('Move cancelled.'); else say(`The prompt stays at position ${d.idx + 1} of 4`); } else place(d.c, d.target);
      list.classList.remove('is-sorting');
    }
    list.addEventListener('pointerdown', (e) => {
      if (st.done || drag) return;
      const c = e.target.closest ? e.target.closest('.pk-card') : null;
      if (!c || !list.contains(c) || e.target.closest('.pk-moves')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.pointerType === 'touch' && !e.target.closest('.pk-handle')) return; /* a finger on the text scrolls the page */
      const { cs, rects } = measure(), sy = window.scrollY, idx = cs.indexOf(c);
      drag = { c, id: e.pointerId, cs, rects, idx, target: idx, y0: e.clientY, y: e.clientY, sy, active: false, gap: rects.length > 1 ? rects[1].top - rects[0].top - rects[0].h : 0 };
      try { c.setPointerCapture(e.pointerId); } catch (_) { /* a pointer that is already gone */ }
      if (e.pointerType === 'mouse') e.preventDefault();
    });
    list.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag.y = e.clientY;
      if (!drag.active) { if (Math.abs(drag.y - drag.y0) < 5) return; begin(); }
      layout();
      if (e.cancelable) e.preventDefault();
    });
    list.addEventListener('pointerup', (e) => { if (drag && e.pointerId === drag.id) end(false); });
    list.addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.id) end(true); });
    list.addEventListener('lostpointercapture', (e) => { if (drag && e.pointerId === drag.id) end(true); });
    list.addEventListener('contextmenu', (e) => { if (drag) e.preventDefault(); });
    list.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drag) { e.preventDefault(); end(true); return; }
      if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      const c = e.target.closest ? e.target.closest('.pk-card') : null;
      if (!c) return;
      e.preventDefault(); shift(+c.dataset.oi, e.key === 'ArrowUp' ? -1 : 1);
    });

    /* ---------- hovering a card in the answer opens its panel (a mouse or pen only; a click or tap pins it open, and a hover-opened one closes when the pointer leaves the card, panel included) ---------- */
    const canHover = () => window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const cardToggle = (c) => (st.done && c ? $('.pk-after.is-in .pk-toggle', c) : null);
    list.addEventListener('pointerover', (e) => {
      if ((e.pointerType !== 'mouse' && e.pointerType !== 'pen') || !canHover()) return;
      const c = e.target.closest ? e.target.closest('.pk-card') : null;
      if (!c || (e.relatedTarget && c.contains(e.relatedTarget))) return;
      const t = cardToggle(c); if (!t || c.dataset.shut || t.getAttribute('aria-expanded') === 'true') return;
      clearTimeout(c._ht); c._ht = setTimeout(() => { if (cardToggle(c) && c.matches(':hover')) U.setPanel(t, true, 'hover'); }, 80);
    });
    list.addEventListener('pointerout', (e) => {
      const c = e.target.closest ? e.target.closest('.pk-card') : null;
      if (!c || (e.relatedTarget && c.contains(e.relatedTarget))) return;
      clearTimeout(c._ht); delete c.dataset.shut;
      const t = $('.pk-toggle', c); if (t && t.dataset.mode === 'hover') U.setPanel(t, false, '');
    });

    /* ---------- the answer ---------- */
    /* Everything the answer needs is put on the stage at once, folded away, and then opened step by step with CSS transitions (so the end state is always reached, even where a browser never runs them):
       the Check button folds away (the Strongest and Weakest labels stay) and the headline opens, then each card's "You put this" row, then the way on, then the focus goes to the headline. */
    function settle(res, out, fresh, noFocus, moved, animate) {
      st.done = true;
      if (drag) end(true);
      const sc = res.order && valid(res.order) ? P.score(scn, res.order) : null;
      if (sc) U.noteAnswer('prompt', scn, res.order);
      const state = stateOf(res, sc), w = P.rankPoints(), target = scn.order;
      const msg = !sc ? 'The right order was shown.' : res.exact ? `Perfect order! +${res.points} points.` : res.solved ? `Strongest prompt first. +${res.points} points.` : `Not this time. ${sc.missReason === 'many' ? `${sc.wrong} prompts were out of place.` : 'The strongest prompt wasn\u2019t first.'} ${res.points ? '+' + res.points + ' points.' : 'No points.'} Added to Brush Up.`;
      /* the cards are in the true order (they already are when they have just slid there) */
      if (!same(cards().map((c) => +c.dataset.oi), target)) target.forEach((oi) => list.appendChild($('#pk-card-' + oi, host)));
      list.inert = false; stage.removeAttribute('aria-busy');
      stage.dataset.moving = 'false'; stage.dataset.phase = 'answer';
      if (moved) stage.classList.add('pk-moved');
      if (!animate) stage.classList.add('pk-instant');
      const afters = [];
      cards().forEach((c, k) => {
        const oi = +c.dataset.oi, b = $('.pk-pos b', c), p = sc ? sc.positions.find((x) => x.index === oi) : null;
        if (b) b.textContent = String(k + 1);
        c.classList.remove('is-moving'); c.removeAttribute('tabindex');
        c.insertAdjacentHTML('beforeend', flat(afterHtml(scn, oi, k, p, w)));
        afters.push(c.lastElementChild);
      });
      list.classList.add('is-answer');
      const head = document.createElement('div');
      head.className = 'pk-head is-' + state; head.id = 'pk-head';
      head.innerHTML = flat(headHtml(res, sc, state));
      stage.insertBefore(head, $('.pk-end-top', stage));
      const foot = document.createElement('div');
      foot.className = 'pk-foot-wrap'; $('#pl-after', host).appendChild(foot);
      const labels = [$('.pk-actions', stage)]; /* the Strongest and Weakest labels stay: only the Check button folds away */
      labels.forEach((x) => { if (x) x.setAttribute('aria-hidden', 'true'); });
      const check = $('#pk-check', host); if (check) { check.disabled = true; check.tabIndex = -1; }
      void stage.offsetHeight; /* the folded-away start, so the opening below is a transition */

      const timers = [];
      let step = 0;
      const doHead = () => { if (step > 0) return; step = 1; labels.forEach((x) => { if (x) x.classList.add('is-gone'); }); head.classList.add('is-in'); };
      const doMarks = () => { if (step > 1) return; step = 2; afters.forEach((a, i) => { if (animate) timers.push(setTimeout(() => a.classList.add('is-in'), i * MARK_STEP)); else a.classList.add('is-in'); }); };
      const doFoot = () => {
        if (step > 2) return; step = 3;
        const extra = (spec.finish && spec.finish(res, out)) || {}, o = Object.assign({ out }, extra), f = FD.lib.byId[scn.feature];
        foot.innerHTML = flat(extra.panel || html`<div class="pk-foot">${o.note || ''}${U.reviewNote(o.out)}<div class="btn-row">
            ${o.buttons || ''}
            <button class="btn btn-ghost" type="button" data-action="copy-prompt" data-copy="${scn.options[scn.bestIndex].text}">${icon('copy', 18)}Copy the strongest prompt</button>
            ${f ? html`<button class="btn btn-ghost" type="button" data-action="met-open" data-id="${f.id}">${icon('book', 18)}About ${f.name}</button>` : ''}
          </div></div>`);
        void foot.offsetHeight;
        foot.classList.add('is-in');
      };
      const doDone = () => {
        if (step > 3) return; step = 4;
        stage.dataset.ready = 'true'; live.textContent = '';
        $('#pl-status', host).textContent = msg;
        announce(fresh ? msg : 'The answer was shown.');
        const h = $('#pk-reveal-h', host);
        if (h && !noFocus && !spec.noFocus) {
          h.focus({ preventScroll: true });
          const r = h.getBoundingClientRect();
          if (fresh && (r.top < 70 || r.bottom > window.innerHeight)) h.scrollIntoView({ block: 'center', behavior: reduce() ? 'auto' : 'smooth' });
        }
      };
      rev = { force() { timers.forEach(clearTimeout); doHead(); doMarks(); doFoot(); doDone(); }, cancel() { timers.forEach(clearTimeout); } };
      if (!animate) { rev.force(); setTimeout(() => stage.classList.remove('pk-instant'), 80); return; }
      const tFoot = MARKS_AT + 3 * MARK_STEP + FOOT_GAP;
      doHead();
      timers.push(setTimeout(doMarks, MARKS_AT), setTimeout(doFoot, tFoot), setTimeout(doDone, tFoot + DONE_GAP));
    }

    /* The checked order is not the true one: the same cards slide into the true order in front of the player (FLIP: measure, put the DOM in the true order, start every card back where it was
       and play it forward). The cards look as they always do, a card that moves just lifts a little. Nothing can be touched meanwhile.
       Returns false when there is nothing to show (the order is already right, motion is reduced or the browser cannot animate): then the caller adds the answer at once. */
    function travel(show) {
      const target = scn.order, was = st.live.slice();
      if (reduce() || same(was, target) || typeof list.animate !== 'function') return false;
      /* the whole list in view first, so the movement is not missed */
      const lr = list.getBoundingClientRect(), vh = window.innerHeight;
      if (lr.top < 64 || lr.bottom > vh - 8) window.scrollBy({ top: lr.height + 80 > vh ? lr.top - 72 : lr.top - (vh - lr.height) / 2, behavior: 'instant' });
      stage.dataset.moving = 'true'; stage.dataset.phase = 'moving'; stage.setAttribute('aria-busy', 'true');
      list.inert = true;
      const btn = $('#pk-check', host); if (btn) btn.disabled = true;
      say('Moving the prompts into the right order.');
      const cs = cards();
      const first = new Map(cs.map((c) => [c, c.getBoundingClientRect().top]));
      target.forEach((oi) => list.appendChild($('#pk-card-' + oi, host)));
      cs.forEach((c) => { const b = $('.pk-pos b', c); if (b) b.textContent = String(target.indexOf(+c.dataset.oi) + 1); });
      const landed = new Set(), anims = [];
      let over = false, hold = 0, fallback = 0;
      const finish = () => { if (over) return; over = true; clearTimeout(fallback); clearTimeout(hold); anim = null; anims.forEach((a) => { try { a.cancel(); } catch (_) { /* done */ } }); cs.forEach((c) => c.classList.remove('is-moving')); show(true); };
      const settled = () => { if (!over && !hold) hold = setTimeout(finish, HOLD_MS); };
      cs.forEach((c) => {
        const d = first.get(c) - c.getBoundingClientRect().top;
        if (Math.abs(d) < 0.5) { landed.add(c); return; }
        c.classList.add('is-moving');
        const a = c.animate([{ transform: `translateY(${d}px)` }, { transform: 'translateY(0)' }], { duration: MOVE_MS, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'backwards' });
        anims.push(a);
        a.onfinish = () => { landed.add(c); c.classList.remove('is-moving'); if (landed.size === cs.length) settled(); };
      });
      if (landed.size === cs.length) settled();
      /* the animation is never allowed to hold the answer back: if a browser does not advance it, the answer comes anyway */
      fallback = setTimeout(settled, MOVE_MS + 300);
      anim = { force: finish, cancel() { over = true; clearTimeout(fallback); clearTimeout(hold); anims.forEach((a) => { try { a.cancel(); } catch (_) { /* done */ } }); anim = null; } };
      return true;
    }
    function check() {
      if (st.done || anim) return;
      if (drag) end(true);
      const sc = P.score(scn, st.live);
      const res = { tries: 1, points: sc.points, solved: sc.solved, exact: sc.exact, order: st.live.slice(), picks: st.live.slice(), score: sc };
      /* the round counts the moment it is checked: its points are XP, and it is added to your play history */
      const out = spec.record ? spec.record(res) : null;
      st.done = true;
      const show = (moved) => {
        settle(res, out, true, false, moved, !reduce());
        FD.fx.play(res.exact ? 'win' : res.solved ? 'hint' : 'lose'); FD.fx.haptic(res.exact ? [30, 40, 60] : res.solved ? 30 : 120);
        if (res.exact && !spec.quiet) FD.fx.confetti({ count: 90 });
        if (out) ui.celebrate(out);
      };
      if (!travel(show)) show(false);
    }
    /* the answer is shown without a check (the Daily Challenge's day ended): nothing is scored here */
    function showAnswer() {
      if (anim) { anim.force(); return; }
      if (rev) { rev.force(); return; }
      settle({ tries: 1, points: 0, solved: false, exact: false, order: null }, null, false, true, false, false);
    }

    const ctl = { kind: 'prompt', scn, state: st, host, check, showAnswer, shift, pick() {}, destroy() { cancelAnimationFrame(raf); clearTimeout(timer); if (anim) anim.cancel(); if (rev) rev.cancel(); if (FD.quizUI.active === ctl) FD.quizUI.active = null; } };
    FD.quizUI.active = ctl;
    sync();
    if (spec.solved) {
      const s = spec.solved, order = valid(s.order) ? s.order.slice() : null, sc = order ? P.score(scn, order) : null;
      /* a round saved as checked keeps the result it was saved with (an older version scored it by other rules) */
      settle({ tries: 1, points: Number.isFinite(+s.points) ? Math.max(0, +s.points) : sc ? sc.points : 0, solved: s.solved != null ? s.solved !== false : sc ? sc.solved : true, exact: sc ? sc.exact : !!s.exact, order }, null, false, false, false, false);
    } else if (!spec.noFocus) { const first = $('.pk-card', host); if (first) first.focus({ preventScroll: true }); }
    return ctl;
  }

  FD.quizUI.mountRank = mountRank;
  ui.actions['pk-check'] = () => { const c = FD.quizUI.active; if (c && c.check) c.check(); };
  ui.actions['pk-up'] = (el) => { const c = FD.quizUI.active; if (c && c.shift) c.shift(+el.dataset.oi, -1); };
  ui.actions['pk-down'] = (el) => { const c = FD.quizUI.active; if (c && c.shift) c.shift(+el.dataset.oi, 1); };
  /* open or close the panel under a card. mode: 'hover' (it closes when the pointer leaves) or 'pin' (it stays until it is clicked again). aria-expanded always tells the truth. */
  FD.quizUI.setPanel = (el, open, mode) => {
    const panel = document.getElementById(el.getAttribute('aria-controls')); if (!panel) return;
    el.setAttribute('aria-expanded', String(open));
    el.setAttribute('aria-label', toggleLabel(el, open));
    el.dataset.mode = open ? (mode || 'pin') : '';
    panel.classList.toggle('is-open', open);
  };
  /* the whole strip under a card: a click opens the panel and keeps it open, closes a kept-open one (it stays shut until the pointer has left the card), and keeps a panel that hover opened */
  ui.actions['pk-toggle'] = (el) => {
    const card = el.closest('.pk-card'), open = el.getAttribute('aria-expanded') === 'true';
    if (card) clearTimeout(card._ht);
    if (open && el.dataset.mode === 'hover') { el.dataset.mode = 'pin'; return; }
    if (open && card && card.matches(':hover')) card.dataset.shut = '1';
    FD.quizUI.setPanel(el, !open, 'pin');
  };
})();
