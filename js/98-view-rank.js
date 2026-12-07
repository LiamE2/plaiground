/* PLAIGROUND - Prompt Pick's ordering screen: put the four prompts of a scenario in order, from strongest to weakest, then check the order (the cards move into the true order, then the reveal shows why).
   FD.quizUI.mountRank(host, spec) is what FD.quizUI.mount (js/98-view-quiz.js) hands a Prompt Pick question to. Scenario Match never comes through here.
   Ways to reorder, all with the same result: drag a card (Pointer Events: mouse, touch and pen; the handle is the only part that holds back page scrolling on a touchscreen), the Move up and
   Move down buttons on every card, or Alt+ArrowUp / Alt+ArrowDown on a focused card. Every move is announced ("Prompt B moved to position 2 of 4").
   Checking: the order is scored by FD.prompts.score() (see FD.config.promptPick) and banked; if it is not the true order the SAME cards slide (FLIP, element.animate) into the true order
   in front of the player, #pk-stage carries data-moving="true" while that runs (and "false" afterwards, with the class pk-moved when cards really moved), then the reveal replaces the stage.
   With reduced motion, or when nothing needs to move, the reveal is shown at once. A game that comes back to a checked round shows the reveal at once too. spec = {
     kind: 'prompt', scn, order        the scenario and the four option indexes in the order they were first shown (the letters A to D belong to that order)
     live                              the order on screen when it was last saved (a game coming back), or omitted
     solved                            { points, solved, exact, order } when the round was already checked (a saved round waiting for Next, or a Daily result being revisited)
     onMove(state)                     after every move (state.live is the new order: save it)
     record(res)                       the check: bank it and return what recording returned (it is celebrated for you). res = { tries: 1, points, solved, exact, order, picks, score }
     finish(res, out)                  what to show under the reveal: { buttons, note } or { panel }
     quiet, noFocus
   }
   The returned controller: { kind, scn, state: { order (as first shown), live, moved, done, wrong: [] }, host, check(), showAnswer(), shift(oi, -1 | 1), destroy() } */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, flat, $, announce } = FD.u;
  const ui = FD.ui;
  const LETTERS = ['A', 'B', 'C', 'D'];
  const ORD = ['1st', '2nd', '3rd', '4th'];
  const RANK_LABEL = ['Strongest', '2nd', '3rd', 'Weakest'];
  const MOVE_MS = 1000, HOLD_MS = 260; /* the cards travel for MOVE_MS, rest a moment in their places, then the reveal comes: well under 1.6 s in all */
  const same = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]);
  const n1 = (n) => String(Math.round(n * 10) / 10);
  const icon = (name, size) => FD.icon(name, { size: size || 18 });

  /* ======================================================================== the ordering screen */
  const cardHtml = (scn, oi, start, pos) => {
    const L = LETTERS[start.indexOf(oi)];
    return html`<li class="pk-card" id="pk-card-${oi}" data-oi="${oi}" tabindex="0">
        <span class="pk-handle" aria-hidden="true">${icon('grip', 22)}</span>
        <span class="pk-pos"><span class="sr-only">Position </span><b>${pos + 1}</b><span class="sr-only"> of 4</span></span>
        <span class="pl-letter pk-letter" aria-hidden="true">${L}</span>
        <span class="pl-text pk-text"><span class="sr-only">Prompt ${L}: </span>${scn.options[oi].text}</span>
        <span class="pk-moves">
          <button type="button" class="pk-mv" data-action="pk-up" data-oi="${oi}" aria-label="Move up, prompt ${L}" title="Move up">${icon('up', 20)}</button>
          <button type="button" class="pk-mv" data-action="pk-down" data-oi="${oi}" aria-label="Move down, prompt ${L}" title="Move down">${icon('down', 20)}</button>
        </span></li>`;
  };
  const stageHtml = (scn, live, start) => html`<section class="card pk-rank" id="pk-stage" data-moving="false" aria-labelledby="pk-rank-h">
      <h2 id="pk-rank-h" class="pk-h">Put the prompts in order, from strongest to weakest.</h2>
      <p class="pk-help" id="pk-help">Drag a prompt by its handle, or use its Move up and Move down buttons. On a keyboard, press Alt with the Up or Down arrow on a prompt.</p>
      <p class="pk-end pk-end-top" aria-hidden="true"><span class="pk-pill is-top">${icon('up', 16)}Strongest</span></p>
      <ol class="pk-list" id="pk-list" aria-label="The four prompts, strongest first" aria-describedby="pk-help">${live.map((oi, k) => cardHtml(scn, oi, start, k))}</ol>
      <p class="pk-end pk-end-bottom" aria-hidden="true"><span class="pk-pill is-bottom">${icon('down', 16)}Weakest</span></p>
      <div class="pk-actions"><button class="btn btn-primary btn-lg" type="button" id="pk-check" data-action="pk-check">${icon('check', 20)}Check my order</button></div>
      <p class="sr-only" id="pk-live" role="status" aria-live="polite"></p>
    </section>`;

  /* ======================================================================== the reveal */
  /* the prompts in their TRUE order, each with how the player placed it. sc: FD.prompts.score() for the order the player checked, or null when there is none (the answer was just shown) */
  function revealHtml(scn, res, start, sc) {
    const P = FD.prompts, U = FD.quizUI, w = P.rankPoints(), max = P.maxRoundPoints();
    const state = !sc ? 'shown' : res.exact ? 'exact' : res.solved ? 'solved' : 'miss';
    const head = { exact: 'Perfect order!', solved: 'Strongest prompt first!', miss: 'Not this time. Here is the right order.', shown: 'Here is the right order.' }[state];
    const near = sc ? sc.positions.filter((p) => p.credit > 0 && p.credit < 1) : [], right = sc ? sc.positions.filter((p) => p.credit === 1) : [];
    const L = (oi) => LETTERS[start.indexOf(oi)];
    const why = sc && sc.missReason === 'many'
      ? `You put the strongest prompt first, but ${sc.wrong} prompts were out of place (three or more is a miss).`
      : `The strongest prompt wasn\u2019t first. It was Prompt ${L(scn.bestIndex)}. See what it includes that the others don\u2019t.`;
    const lede = {
      exact: 'Every prompt was in exactly the right place.',
      solved: `You put the strongest prompt first, and ${right.length} of 4 prompts were in exactly the right place.`,
      miss: `${why} This puzzle goes to Brush Up.`,
      shown: `The strongest prompt was Prompt ${L(scn.bestIndex)}. See what it includes that the others don\u2019t.`
    }[state];
    const items = scn.order.map((oi, r) => {
      const o = scn.options[oi], p = sc ? sc.positions.find((x) => x.index === oi) : null, st = !p ? '' : p.credit === 1 ? 'exact' : p.credit > 0 ? 'near' : 'off';
      const mark = !p ? '' : html`<span class="pk-mark is-${st}">${icon(st === 'exact' ? 'check' : st === 'near' ? 'info' : 'x', 16)}You put this ${ORD[p.at - 1]}${st === 'near' ? html` <span class="pk-mark-sub">(one place out, half points)</span>` : ''}</span>`;
      return html`<li class="pk-t r${r + 1}${st ? ' is-' + st : ''}">
          <div class="pk-t-top"><span class="pk-rk r${r + 1}">${RANK_LABEL[r]}</span><span class="pk-t-name">Prompt ${L(oi)}</span>${mark}${p ? html`<span class="pk-t-pts"><strong>+${n1(p.points)}</strong> of ${w[r]}</span>` : ''}</div>
          <p class="pk-t-text">${o.text}</p>
          ${U.ingStrip(o.has)}
          <p class="pk-t-why"><span class="sr-only">Why: </span>${o.why}</p></li>`;
    });
    const sum = (() => {
      if (!sc) return '';
      const rp = right.reduce((a, p) => a + p.points, 0), np = near.reduce((a, p) => a + p.points, 0), parts = [];
      if (right.length) parts.push(`${right.length} in exactly the right place (+${n1(rp)})`);
      if (near.length) parts.push(`${near.length} one place out, half points (+${n1(np)})`);
      if (!parts.length) parts.push('none in the right place or next to it');
      return html`<p class="pk-sum">${parts.join(', ')}. <strong>${res.points} of ${max} points.</strong></p>`;
    })();
    return html`<section class="card pk-reveal is-${state}" aria-labelledby="pk-reveal-h">
        <div class="pl-win-top">${sc ? html`<span class="pl-pts${res.points ? '' : ' is-none'}"><strong>+${res.points}</strong> points</span>` : ''}<h2 id="pk-reveal-h" tabindex="-1">${head}</h2></div>
        <p class="pk-lede">${lede}</p>
        <ol class="pk-true" aria-label="The prompts from strongest to weakest">${items}</ol>
        ${sum}
        ${scn.tip ? html`<p class="pl-tip">${icon('bulb', 20)}<span><strong>The takeaway:</strong> ${scn.tip}</span></p>` : ''}
        <p class="pk-links"><button class="btn btn-link btn-sm" type="button" data-action="pl-recipe">${icon('bulb', 16)}What makes a good prompt?</button>${P.learn ? html`<a class="btn btn-link btn-sm" href="${P.learn.url}" target="_blank" rel="noopener noreferrer" data-action="doc-open" data-native>${P.learn.label}${icon('external', 16)}<span class="sr-only"> (opens in a new tab)</span></a>` : ''}</p>
      </section>`;
  }

  /* ======================================================================== mounting it */
  function mountRank(host, spec) {
    const { scn } = spec, P = FD.prompts, U = FD.quizUI, reduce = () => FD.u.reduceMotion();
    const start = spec.order.slice(), valid = U.validOrder;
    const given = valid(spec.live) ? spec.live.slice() : start.slice();
    const st = { order: start, live: given, wrong: [], done: false, moved: !same(given, start) };
    host.innerHTML = flat(html`${U.scenarioCard('prompt', scn)}${stageHtml(scn, st.live, start)}<p class="sr-only" id="pl-status"></p><div class="pl-after" id="pl-after"></div>`);
    const list = $('#pk-list', host), stage = $('#pk-stage', host), live = $('#pk-live', host);
    const cards = () => Array.from(list.children);
    const letter = (oi) => LETTERS[start.indexOf(oi)];
    let drag = null, raf = 0, timer = 0, anim = null;

    const say = (text) => { live.textContent = ''; clearTimeout(timer); timer = setTimeout(() => { live.textContent = text; }, 30); };
    /* the numbers and the end buttons follow the cards */
    function sync() {
      const cs = cards();
      st.live = cs.map((c) => +c.dataset.oi);
      cs.forEach((c, k) => {
        const b = $('.pk-pos b', c), up = $('[data-action="pk-up"]', c), down = $('[data-action="pk-down"]', c);
        if (b) b.textContent = String(k + 1);
        if (up) up.setAttribute('aria-disabled', String(k === 0));
        if (down) down.setAttribute('aria-disabled', String(k === cs.length - 1));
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
      const oi = +c.dataset.oi, active = document.activeElement;
      flip(() => { const rest = cards().filter((x) => x !== c); list.insertBefore(c, rest[to] || null); });
      if (active && active !== document.body && list.contains(active) && document.activeElement !== active) active.focus({ preventScroll: true });
      sync(); st.moved = true;
      say(`Prompt ${letter(oi)} moved to position ${to + 1} of 4`);
      if (spec.onMove) spec.onMove(st);
    }
    function shift(oi, dir) {
      if (st.done) return false;
      const c = $('#pk-card-' + oi, host); if (!c) return false;
      const to = cards().indexOf(c) + dir;
      if (to < 0 || to > 3) { say(`Prompt ${letter(oi)} is already ${to < 0 ? 'first' : 'last'}.`); return false; }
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
      say(`Picked up prompt ${letter(+drag.c.dataset.oi)}. Drag it to a new position.`);
      raf = requestAnimationFrame(tick);
    }
    function end(cancel) {
      const d = drag; if (!d) return;
      drag = null; cancelAnimationFrame(raf);
      try { d.c.releasePointerCapture(d.id); } catch (_) { /* already released */ }
      if (!d.active) return;
      d.c.classList.remove('is-drag');
      if (cancel || d.target === d.idx) { flip(() => {}); if (cancel) say('Move cancelled.'); else say(`Prompt ${letter(+d.c.dataset.oi)} stays at position ${d.idx + 1} of 4`); } else place(d.c, d.target);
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

    /* ---------- the answer ---------- */
    function settle(res, out, fresh, noFocus, moved) {
      st.done = true;
      if (drag) end(true);
      const sc = res.order && valid(res.order) ? P.score(scn, res.order) : null;
      if (sc) U.noteAnswer('prompt', scn, res.order);
      const extra = (spec.finish && spec.finish(res, out)) || {}, o = Object.assign({ out }, extra), f = FD.lib.byId[scn.feature];
      const foot = extra.panel || html`<div class="pk-foot">${o.note || ''}${U.reviewNote(o.out)}<div class="btn-row">
          ${o.buttons || ''}
          <button class="btn btn-ghost" type="button" data-action="copy-prompt" data-copy="${scn.options[scn.bestIndex].text}">${icon('copy', 18)}Copy the strongest prompt</button>
          ${f ? html`<button class="btn btn-ghost" type="button" data-action="met-open" data-id="${f.id}">${icon('book', 18)}About ${f.name}</button>` : ''}
        </div></div>`;
      stage.dataset.moving = 'false';
      if (moved) stage.classList.add('pk-moved');
      stage.hidden = true;
      $('#pl-after', host).innerHTML = flat(html`${revealHtml(scn, res, start, sc)}${foot}`);
      const msg = !sc ? 'The right order was shown.' : res.exact ? `Perfect order! +${res.points} points.` : res.solved ? `Strongest prompt first. +${res.points} points.` : `Not this time. ${sc.missReason === 'many' ? `${sc.wrong} prompts were out of place.` : 'The strongest prompt wasn\u2019t first.'} ${res.points ? '+' + res.points + ' points.' : 'No points.'} Added to Brush Up.`;
      $('#pl-status', host).textContent = msg;
      announce(fresh ? msg : 'The answer was shown.');
      const h = $('#pk-reveal-h', host);
      if (h && !noFocus && !spec.noFocus) { h.focus({ preventScroll: true }); if (fresh) h.scrollIntoView({ block: 'start', behavior: reduce() ? 'auto' : 'smooth' }); }
    }

    /* The checked order is not the true one: the same cards slide into the true order in front of the player (FLIP: measure, put the DOM in the true order, start every card back where it was
       and play it forward). A card that moves says where it is going (an arrow and "To 2nd"), then "Now 2nd" when it lands; a card that was right says so. Nothing can be touched meanwhile.
       Returns false when there is nothing to show (the order is already right, motion is reduced or the browser cannot animate): then the caller shows the reveal at once. */
    function travel(show) {
      const target = scn.order, was = st.live.slice();
      if (reduce() || same(was, target) || typeof list.animate !== 'function') return false;
      /* the whole list in view first, so the movement is not missed */
      const lr = list.getBoundingClientRect(), vh = window.innerHeight;
      if (lr.top < 64 || lr.bottom > vh - 8) window.scrollBy({ top: lr.height + 80 > vh ? lr.top - 72 : lr.top - (vh - lr.height) / 2, behavior: 'instant' });
      stage.dataset.moving = 'true'; stage.setAttribute('aria-busy', 'true');
      list.inert = true;
      const btn = $('#pk-check', host); if (btn) btn.disabled = true;
      say('Moving the prompts into the right order.');
      const cs = cards(), moves = cs.map((c) => $('.pk-moves', c));
      /* each card's buttons are replaced by its label, the same width so no text re-wraps and no card changes height */
      cs.forEach((c, i) => {
        const oi = +c.dataset.oi, k = target.indexOf(oi), j = was.indexOf(oi), m = moves[i];
        m.style.width = m.offsetWidth + 'px'; m.style.justifyContent = 'center';
        m.innerHTML = flat(k === j ? html`<span class="pk-tag is-still">${icon('check', 14)}In place</span>` : html`<span class="pk-tag is-go">${icon(k < j ? 'up' : 'down', 14)}To ${ORD[k]}</span>`);
        c.classList.add(k === j ? 'is-still' : 'is-moving');
      });
      const first = new Map(cs.map((c) => [c, c.getBoundingClientRect().top]));
      target.forEach((oi) => list.appendChild($('#pk-card-' + oi, host)));
      const landed = new Set(), anims = [], topPill = $('.pk-pill.is-top', stage), bottomPill = $('.pk-pill.is-bottom', stage);
      let over = false, hold = 0, fallback = 0;
      const land = (c) => {
        if (landed.has(c)) return; landed.add(c);
        const k = target.indexOf(+c.dataset.oi), b = $('.pk-pos b', c), tag = $('.pk-tag', c);
        if (b) b.textContent = String(k + 1);
        if (c.classList.contains('is-moving')) {
          c.classList.remove('is-moving'); c.classList.add('is-landed');
          if (tag) { tag.className = 'pk-tag is-landed'; tag.innerHTML = flat(html`${icon('check', 14)}Now ${ORD[k]}`); }
          if (k === 0 && topPill) topPill.classList.add('is-hit');
          if (k === 3 && bottomPill) bottomPill.classList.add('is-hit');
        }
      };
      const finish = () => { if (over) return; over = true; clearTimeout(fallback); clearTimeout(hold); anim = null; anims.forEach((a) => { try { a.cancel(); } catch (_) { /* done */ } }); show(true); };
      const settled = () => { cs.forEach(land); if (!over && !hold) hold = setTimeout(finish, HOLD_MS); };
      cs.forEach((c) => {
        const d = first.get(c) - c.getBoundingClientRect().top;
        if (Math.abs(d) < 0.5) { land(c); return; }
        const a = c.animate([{ transform: `translateY(${d}px)` }, { transform: 'translateY(0)' }], { duration: MOVE_MS, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'backwards' });
        anims.push(a);
        a.onfinish = () => { land(c); if (landed.size === cs.length) settled(); };
      });
      if (landed.size === cs.length) settled();
      /* the animation is never allowed to hold the answer back: if a browser does not advance it, everything lands and the reveal comes anyway */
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
        settle(res, out, true, false, moved);
        FD.fx.play(res.exact ? 'win' : res.solved ? 'hint' : 'lose'); FD.fx.haptic(res.exact ? [30, 40, 60] : res.solved ? 30 : 120);
        if (res.exact && !spec.quiet) FD.fx.confetti({ count: 90 });
        if (out) ui.celebrate(out);
      };
      if (!travel(show)) show(false);
    }
    /* the answer is shown without a check (the Daily Challenge's day ended): nothing is scored here */
    function showAnswer() {
      if (anim) { anim.force(); return; }
      settle({ tries: 1, points: 0, solved: false, exact: false, order: null }, null, false, true);
    }

    const ctl = { kind: 'prompt', scn, state: st, host, check, showAnswer, shift, pick() {}, destroy() { cancelAnimationFrame(raf); clearTimeout(timer); if (anim) anim.cancel(); if (FD.quizUI.active === ctl) FD.quizUI.active = null; } };
    FD.quizUI.active = ctl;
    sync();
    if (spec.solved) {
      const s = spec.solved, order = valid(s.order) ? s.order.slice() : null, sc = order ? P.score(scn, order) : null;
      /* a round saved as checked keeps the result it was saved with (an older version scored it by other rules) */
      settle({ tries: 1, points: Number.isFinite(+s.points) ? Math.max(0, +s.points) : sc ? sc.points : 0, solved: s.solved != null ? s.solved !== false : sc ? sc.solved : true, exact: sc ? sc.exact : !!s.exact, order }, null, false);
    } else if (!spec.noFocus) { const first = $('.pk-card', host); if (first) first.focus({ preventScroll: true }); }
    return ctl;
  }

  FD.quizUI.mountRank = mountRank;
  ui.actions['pk-check'] = () => { const c = FD.quizUI.active; if (c && c.check) c.check(); };
  ui.actions['pk-up'] = (el) => { const c = FD.quizUI.active; if (c && c.shift) c.shift(+el.dataset.oi, -1); };
  ui.actions['pk-down'] = (el) => { const c = FD.quizUI.active; if (c && c.shift) c.shift(+el.dataset.oi, 1); };
})();
