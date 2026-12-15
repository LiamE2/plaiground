/* PLAIGROUND · UI kit: delegated actions, router, dialogs, toasts, shell (header / nav / footer), shared components */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, flat, $, $$, mount, announce } = FD.u;
  const ui = (FD.ui = { actions: {} });
  FD.views = {};

  /* ---------- one click handler for every [data-action] ---------- */
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    const fn = ui.actions[el.dataset.action];
    if (!fn) return;
    if (el.tagName === 'A' && !el.hasAttribute('data-native')) e.preventDefault();
    fn(el, e);
  });

  /* Clicking the tab you are already on always takes you to that tab's own landing screen, even from the middle of a game or its results (the address does not change, so the
     router would never hear about it): Play goes back to the game mode selector, and a game that was left half-played waits there to be resumed. */
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a.nav-link, a.bn-item, a.brand');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.getAttribute('href') === location.hash) { e.preventDefault(); ui.render(); }
  });

  /* ---------- toasts + dialogs ---------- */
  ui.toast = (msg, o = {}) => {
    const host = $('#toasts');
    if (!host) return;
    const t = document.createElement('div');
    t.className = 'toast' + (o.kind ? ' toast-' + o.kind : '');
    t.innerHTML = flat(html`${o.icon ? FD.icon(o.icon, { size: 20 }) : ''}<span>${msg}</span>`);
    host.appendChild(t);
    requestAnimationFrame(() => t.classList.add('in'));
    setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 350); }, o.ms || 3600);
  };

  /* lock: a choice that has to be made. There is no close button, and Esc or a click outside does nothing, so the buttons are the only way out.
     titleId: the caller puts the dialog's name inside the body itself (an element with this id), so the header holds only the close button (a player profile does this, to
     show the name beside the player's icon).
     d.setActions(list): swaps the buttons along the bottom (an empty list takes the footer away), for a dialog that moves from one step to the next. */
  ui.dialog = ({ title, body, actions = [], cls = '', onClose, lock = false, titleId = '' }) => {
    const d = document.createElement('dialog');
    const foot = (list) => list.length ? html`<footer class="dlg-foot">${list.map((a) => html`<button class="btn ${a.cls || 'btn-ghost'}" type="button" data-dlg="${a.id}">${a.label}</button>`)}</footer>` : '';
    d.className = 'dlg ' + cls;
    const id = titleId || 'dlg-' + Math.random().toString(36).slice(2, 7);
    d.setAttribute('aria-labelledby', id);
    d.innerHTML = flat(html`<div class="dlg-card">
      <header class="dlg-head${titleId ? ' dlg-head-bare' : ''}">${titleId ? '' : html`<h2 id="${id}">${title}</h2>`}${lock ? '' : html`<button class="btn btn-icon btn-ghost" type="button" data-close aria-label="Close dialog">${FD.icon('x')}</button>`}</header>
      <div class="dlg-body">${body}</div>
      ${foot(actions)}
    </div>`);
    document.body.appendChild(d);
    let done = false;
    const end = (v) => { if (done) return; done = true; try { d.close(); } catch (e) { /* already closed */ } d.remove(); if (onClose) onClose(v); };
    /* a click closes it only when the press began on the backdrop too: dragging to select text and letting go outside the box must not close it */
    let pressed = null;
    d.addEventListener('pointerdown', (e) => { pressed = e.target === d; });
    d.addEventListener('click', (e) => { if (e.target === d && pressed !== false && !lock) end(''); pressed = null; });
    if (lock) d.addEventListener('cancel', (e) => e.preventDefault());
    d.addEventListener('close', () => end(d.returnValue));
    d.dismiss = () => end('');
    if (lock) d.classList.add('dlg-keep');
    const x = d.querySelector('[data-close]');
    if (x) x.addEventListener('click', () => end(''));
    d.querySelectorAll('[data-dlg]').forEach((b) => b.addEventListener('click', () => end(b.dataset.dlg)));
    d.setActions = (list) => {
      const card = d.querySelector('.dlg-card'), old = card.querySelector('.dlg-foot');
      if (old) old.remove();
      if (!list.length) return;
      card.insertAdjacentHTML('beforeend', flat(foot(list)));
      card.querySelectorAll('.dlg-foot [data-dlg]').forEach((b) => b.addEventListener('click', () => end(b.dataset.dlg)));
    };
    if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
    /* a long message with nothing to tab to still has to be scrollable from the keyboard (d.fixScroll() looks again, for a dialog whose body has changed) */
    const scroller = d.querySelector('.dlg-body');
    let stop = false;
    d.fixScroll = () => {
      if (!scroller) return;
      const tabbable = !!scroller.querySelector('a[href], button, input:not([disabled]), select, textarea, summary, [tabindex]:not([tabindex="-1"])');
      const need = scroller.scrollHeight > scroller.clientHeight + 1 && !tabbable;
      if (need && !stop) { scroller.tabIndex = 0; scroller.setAttribute('role', 'region'); scroller.setAttribute('aria-labelledby', id); stop = true; }
      else if (!need && stop) { scroller.removeAttribute('tabindex'); scroller.removeAttribute('role'); scroller.removeAttribute('aria-labelledby'); stop = false; }
    };
    d.fixScroll();
    return d;
  };
  ui.confirm = (title, message, okLabel = 'Yes', danger = false) => new Promise((res) => {
    ui.dialog({ title, body: html`<p>${message}</p>`, actions: [{ id: 'no', label: 'Cancel' }, { id: 'yes', label: okLabel, cls: danger ? 'btn-danger' : 'btn-primary' }], onClose: (v) => res(v === 'yes') });
  });

  /* a pop-up belongs to the screen it was opened on: going back, or on to another page, closes it. (A dialog that asks for a choice stays until it is answered.)
     These listeners are added before the router's, so a pop-up the new page opens for itself is never caught by them. */
  const closeAway = () => $$('dialog.dlg:not(.dlg-keep)').forEach((d) => { if (d.dismiss) d.dismiss(); });
  window.addEventListener('hashchange', closeAway);
  window.addEventListener('popstate', closeAway);

  /* a link to something that is still locked says why instead of going there (the router does the same for an address typed in) */
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#/"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !FD.gates) return;
    const lock = FD.gates.lockFor(a.getAttribute('href').slice(1).split('?')[0]);
    if (lock) { e.preventDefault(); ui.toast(lock.text, { icon: 'lock', ms: 5000 }); }
  });

  /* ---------- small components ---------- */
  /* The Daily Challenge Speed Bonus clock counts DOWN from 2 minutes: "Speed bonus ends in 85s", then "Speed bonus ended". Anything with the .bonus-live class is kept fresh
     once a second by the page-wide ticker (it reads data-clock, the moment the puzzle was opened, and data-paused, any time the clock was stopped). */
  ui.bonusText = (ms) => {
    const left = FD.scoring.speedWindowMs - Math.max(0, ms);
    return left > 0 ? `Speed bonus ends in ${Math.ceil(left / 1000)}s` : 'Speed bonus ended';
  };
  ui.bonusChip = (startedAt, pausedMs = 0) => html`<span class="chip timer-chip">${FD.icon('timer', { size: 16 })}<span class="bonus-live" data-clock="${startedAt}" data-paused="${pausedMs || 0}">${ui.bonusText(Date.now() - startedAt - (pausedMs || 0))}</span></span>`;
  /* a learning pathway as a small chip in its own colour */
  ui.pathChip = (id) => { const p = FD.data.pathMeta(id); return html`<span class="chip c-${p.color}"><span class="dot" aria-hidden="true"></span>${p.name}</span>`; };

  /* How the Feature Library describes a feature: Not collected, Collected or Mastered (see FD.scoring.bookState). One look for all three, wherever it is shown. */
  ui.STATE_TEXT = { new: 'Not collected', collected: 'Collected', mastered: 'Mastered' };
  const STATE_ICON = { new: 'minus', collected: 'check', mastered: 'crown' };
  ui.stateChip = (state, color) => html`<span class="fstate is-${state}${color ? ' c-' + color : ''}">${FD.icon(STATE_ICON[state] || 'minus', { size: 14 })}${ui.STATE_TEXT[state] || ui.STATE_TEXT.new}</span>`;

  /* A layer's icon that fills in like a pie chart as its puzzles are done: Know it (Feature Hunt), Use it (Scenario Match) or Prompt it (Prompt Pick).
     One puzzle done of two is half a pie. The icon is drawn twice, once on the empty part and once (in the fill's own text colour) on the filled part. */
  ui.pie = (kind, done, total, o = {}) => {
    const M = FD.puzzles.META[kind], size = o.size || 28, d = Math.max(0, Math.min(done, total)), pct = total ? Math.round((d / total) * 100) : 0;
    const full = total > 0 && d >= total, icon = FD.icon(M.icon, { size: Math.round(size * 0.58) });
    return html`<span class="pie c-${M.color}${full ? ' is-full' : ''}" style="--p:${pct};--sz:${size}px" title="${M.verb}: ${total ? `${d} of ${total}` : 'nothing to play yet'}" aria-hidden="true"><span class="pie-g">${icon}</span><span class="pie-g pie-top">${icon}</span></span>`;
  };

  /* The guess-feedback chip explains itself: hover, focus or tap "Same pathway" to read what the word means.
     The definition describes the idea only, and reads the same whatever the guess was, so it never gives the answer away. */
  let infoSeq = 0;
  ui.pathwayDef = () => {
    const names = FD.lib.pathways.filter((p) => FD.lib.features.some((f) => f.pathway === p.id)).map((p) => p.name);
    return html`<strong>What is a learning pathway?</strong><span class="def-line">Every feature sits in one learning pathway, from the first steps with Copilot to building your own. A guess in the same pathway is close.</span><span class="def-tags">${names.map((n) => html`<span>${n}</span> `)}</span>`;
  };
  ui.defChip = (iconName, label) => {
    const id = 'def-' + (++infoSeq);
    return html`<span class="info-wrap def-wrap"><button class="chip chip-def" type="button" data-action="info-toggle" aria-describedby="${id}">${FD.icon(iconName, { size: 14 })}${label}</button><span class="info-pop def-pop" id="${id}" role="tooltip">${ui.pathwayDef()}</span></span>`;
  };
  /* a small (i) button that explains a heading: hover, focus or tap it (the same bubble as the chips on a guess) */
  ui.infoTip = (label, title, text) => {
    const id = 'def-' + (++infoSeq);
    return html`<span class="info-wrap tip-wrap"><button class="tip-btn" type="button" data-action="info-toggle" aria-describedby="${id}" aria-label="${label}">${FD.icon('info', { size: 18 })}</button><span class="info-pop def-pop" id="${id}" role="tooltip"><strong>${title}</strong>${text}</span></span>`;
  };
  /* the bubble of a learning pathway on the journey (js/95-view-book.js): its name and what it is about, from hovering, focusing or tapping the pathway. It is put inside the element that holds the pathway (which has the info-wrap class)  */
  ui.pathBubble = (pw) => { const id = 'def-' + (++infoSeq); return { id, pop: html`<span class="info-pop def-pop" id="${id}" role="tooltip"><strong>${pw.name}</strong>${pw.blurb || ''}</span>` }; };
  ui.actions['info-toggle'] = (el) => {
    const w = el.closest('.info-wrap'), open = !w.classList.contains('is-open');
    $$('.info-wrap.is-open').forEach((x) => x.classList.remove('is-open'));
    w.classList.remove('is-dismissed');
    if (open) { placeInfo(w); w.classList.add('is-open'); }
  };
  /* keep the bubble on screen, whatever side of the page the chip sits (clientWidth leaves out any scrollbar) */
  const placeInfo = (w) => {
    const b = w.querySelector('.chip-def, .tip-btn, .jr-tip'), p = w.querySelector('.info-pop');
    if (!b || !p) return;
    const cw = document.documentElement.clientWidth;
    const r = b.getBoundingClientRect(), wr = w.getBoundingClientRect(), pw = Math.round(Math.min(320, cw * 0.86));
    const left = Math.max(8, Math.min(r.left + r.width / 2 - pw / 2, cw - pw - 8));
    p.style.width = pw + 'px';
    p.style.setProperty('--pop-x', Math.round(left - wr.left) + 'px');
    p.style.setProperty('--arrow-x', Math.round(r.left + r.width / 2 - left) + 'px');
  };
  const infoOf = (e) => (e.target && e.target.closest ? e.target.closest('.info-wrap') : null);
  document.addEventListener('mouseover', (e) => { const w = infoOf(e); if (w) placeInfo(w); });
  document.addEventListener('focusin', (e) => { const w = infoOf(e); if (w) placeInfo(w); });
  /* What scrolls: on a phone (the same width the bottom bar appears at, see css/base.css) the content under the top bar scrolls inside #scroller and the page itself does not; everywhere else it is the page. Everything that scrolls the screen or asks how far it has scrolled goes through these. */
  ui.scrollEl = () => (window.matchMedia && window.matchMedia('(max-width: 920px)').matches ? document.getElementById('scroller') : null);
  ui.scrollY = () => { const s = ui.scrollEl(); return s ? s.scrollTop : window.scrollY; };
  ui.scrollTo = (top, behavior) => { const s = ui.scrollEl(); if (s) s.scrollTo({ top, behavior: behavior || 'auto' }); else window.scrollTo({ top, behavior: behavior || 'auto' }); };
  ui.scrollBy = (dy) => { const s = ui.scrollEl(); if (s) s.scrollBy(0, dy); else window.scrollBy(0, dy); };
  /* On a phone, a text box with the focus and the keyboard up gives the page the is-typing-kbd class (the bottom bar is put away, see css/base.css) until the focus leaves every text box or the keyboard goes. The keyboard is seen as the visible part of the screen getting shorter than it has been (the browser's own toolbars sliding take far less room than a keyboard; the visible height is used on its own because a phone that scrolls the page up to show the box moves the visible area down by about as much as the keyboard took); a browser that cannot say counts focus alone. `ui.keyboard` is for the tests: true or false stands in for what the screen says. */
  {
    const root = document.documentElement, TEXTY = 'textarea, input:not([type]), input[type="text"], input[type="search"], input[type="email"], input[type="url"], input[type="tel"], input[type="number"], input[type="password"], [contenteditable=""], [contenteditable="true"]';
    const typing = (el) => !!el && !!el.matches && el.matches(TEXTY) && !el.readOnly && !el.disabled;
    const vv = window.visualViewport;
    let tallest = 0, wide = 0;
    const keyboardUp = () => {
      if (typeof ui.keyboard === 'boolean') return ui.keyboard;
      if (!vv) return true;
      if (window.innerWidth !== wide) { wide = window.innerWidth; tallest = 0; }
      /* what the screen measures with nothing being typed (and the window, which a keyboard does not shrink on an iPhone) is what a keyboard takes room from */
      tallest = Math.max(tallest, vv.height, typing(document.activeElement) ? window.innerHeight : 0);
      return tallest - vv.height > 150;
    };
    const sync = () => { const was = root.classList.contains('is-typing-kbd'); root.classList.toggle('is-typing-kbd', typing(document.activeElement) && keyboardUp()); if (was && !root.classList.contains('is-typing-kbd') && window.scrollY) window.scrollTo(0, 0); };
    ui.syncTyping = sync;
    document.addEventListener('focusin', () => { sync(); setTimeout(sync, 150); setTimeout(sync, 500); });
    document.addEventListener('focusout', () => { setTimeout(sync, 80); });
    if (vv) { vv.addEventListener('scroll', sync); vv.addEventListener('resize', sync); }
    window.addEventListener('scroll', () => { if (root.classList.contains('is-typing-kbd')) sync(); }, { passive: true });
  }
  /* Esc hides the bubble without moving focus or the pointer (WCAG 1.4.13); it comes back next time you hover or focus */
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    $$('.info-wrap').forEach((x) => { if (x.classList.contains('is-open') || x.matches(':hover, :focus-within')) { x.classList.remove('is-open'); x.classList.add('is-dismissed'); } });
  });
  const clearDismiss = (e) => { const w = infoOf(e); if (w && !w.contains(e.relatedTarget)) w.classList.remove('is-dismissed'); };
  document.addEventListener('mouseout', clearDismiss);
  document.addEventListener('focusout', clearDismiss);
  document.addEventListener('click', (e) => { if (!e.target.closest('.info-wrap')) $$('.info-wrap.is-open').forEach((x) => x.classList.remove('is-open')); });

  /* range sliders paint their filled part from --fill */
  ui.rangeFill = (el) => { const min = +el.min || 0, max = +el.max || 100; el.style.setProperty('--fill', (max > min ? ((+el.value - min) / (max - min)) * 100 : 0).toFixed(1) + '%'); };
  document.addEventListener('input', (e) => { if (e.target && e.target.matches && e.target.matches('input.range')) ui.rangeFill(e.target); });

  /* ---------- multi-select dropdown: a button that opens a list of tick boxes ----------
     For choosing several learning pathways (or features) at once. Nothing ticked means "all" (no limit): ticking "All ..." clears the others, and ticking the last one off brings
     "All ..." back. The button says what is chosen: the names of one or two, or a count ("3 pathways"). It is made of real checkboxes, so it works with a keyboard and a
     screen reader: Enter, Space or Down opens it, Tab and the arrow keys move through the boxes, Esc closes it (and focus goes back to the button).
     Options are { value, label, group? }; a group name puts a heading above its options. Everything else is looked after here, so a form only has to read ui.msel.values(root)
     when a 'change' event comes up from it. */
  const mselRows = (options, selected, allLabel) => {
    const sel = new Set(selected), row = (o) => html`<label class="msel-opt"><input type="checkbox" value="${o.value}"${FD.u.attrs({ checked: sel.has(o.value) })}><span>${o.label}</span></label>`;
    const groups = [];
    options.forEach((o) => { const name = o.group || '', last = groups[groups.length - 1]; if (last && last.name === name) last.items.push(o); else groups.push({ name, items: [o] }); });
    return html`<label class="msel-opt msel-all"><input type="checkbox" data-all${FD.u.attrs({ checked: !selected.length })}><span>${allLabel}</span></label>${groups.map((g) => (g.name ? html`<fieldset class="msel-set"><legend>${g.name}</legend>${g.items.map(row)}</fieldset>` : html`${g.items.map(row)}`))}`;
  };
  const mselBoxes = (root) => Array.from(root.querySelectorAll('.msel-panel input[type="checkbox"]'));
  const mselNames = (root) => mselBoxes(root).filter((b) => !b.hasAttribute('data-all') && b.checked).map((b) => b.nextElementSibling.textContent);
  function mselRefresh(root) {
    const names = mselNames(root), btn = root.querySelector('.msel-btn');
    root.querySelector('.msel-text').textContent = !names.length ? root.dataset.all : names.length <= 2 ? names.join(', ') : `${names.length} ${root.dataset.noun}`;
    btn.title = names.length > 1 ? names.join(', ') : '';
    root.dataset.count = String(names.length);
  }
  const mselClose = (root, back) => {
    if (!root.classList.contains('is-open')) return;
    root.classList.remove('is-open');
    root.querySelector('.msel-panel').hidden = true;
    const btn = root.querySelector('.msel-btn'); btn.setAttribute('aria-expanded', 'false');
    if (back) btn.focus();
  };
  const mselOpen = (root, focus) => {
    if (root.classList.contains('is-disabled')) return;
    $$('.msel.is-open').forEach((r) => { if (r !== root) mselClose(r); });
    root.classList.add('is-open');
    const panel = root.querySelector('.msel-panel'); panel.hidden = false;
    root.querySelector('.msel-btn').setAttribute('aria-expanded', 'true');
    if (focus) { const first = mselBoxes(root).find((b) => b.checked) || mselBoxes(root)[0]; if (first) first.focus({ preventScroll: true }); }
    panel.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  };
  ui.msel = {
    /* spec: { id, label, options, selected, allLabel ("All learning pathways"), noun ("pathways"), hint (shown beside the label while it is switched off), disabled } */
    html(o) {
      const have = o.options.map((x) => x.value), selected = FD.u.selList(o.selected).filter((v) => have.includes(v));
      const names = o.options.filter((x) => selected.includes(x.value)).map((x) => x.label);
      const text = !names.length ? o.allLabel : names.length <= 2 ? names.join(', ') : `${names.length} ${o.noun}`;
      return html`<div class="field msel${o.disabled ? ' is-disabled' : ''}" id="${o.id}" data-msel data-all="${o.allLabel}" data-noun="${o.noun}" data-count="${names.length}">
        <label id="${o.id}-l" for="${o.id}-b">${o.label}${o.hint ? html` <span class="label-hint" id="${o.id}-hint"${FD.u.attrs({ hidden: !o.disabled })}>${o.hint}</span>` : ''}</label>
        <button class="select msel-btn" type="button" id="${o.id}-b" aria-haspopup="true" aria-expanded="false" aria-controls="${o.id}-p"${FD.u.attrs({ disabled: !!o.disabled })}><span class="msel-text">${text}</span></button>
        <div class="msel-panel" id="${o.id}-p" role="group" aria-labelledby="${o.id}-l" tabindex="-1" hidden>${mselRows(o.options, selected, o.allLabel)}</div>
      </div>`;
    },
    /* the values ticked ([] means all) */
    values(root) { return mselBoxes(root).filter((b) => !b.hasAttribute('data-all') && b.checked).map((b) => b.value); },
    /* new options (a feature list that follows the pathways chosen), keeping whichever of the old choices are still on offer */
    setOptions(root, options, selected) {
      const have = options.map((x) => x.value), keep = FD.u.selList(selected == null ? ui.msel.values(root) : selected).filter((v) => have.includes(v));
      root.querySelector('.msel-panel').innerHTML = flat(mselRows(options, keep, root.dataset.all));
      mselRefresh(root);
    },
    /* switched off (and, while it is, the little hint beside its label says why) or back on */
    setDisabled(root, off) {
      root.classList.toggle('is-disabled', !!off);
      root.querySelector('.msel-btn').disabled = !!off;
      const hint = root.querySelector('.label-hint'); if (hint) hint.hidden = !off;
      if (off) mselClose(root);
    },
    refresh: mselRefresh
  };
  /* the "All" box and the others stay in step. This listens before any form does (the capture phase), so a form always reads the settled choice. */
  document.addEventListener('change', (e) => {
    const box = e.target, root = box && box.closest ? box.closest('.msel') : null;
    if (!root || box.type !== 'checkbox') return;
    const all = root.querySelector('input[data-all]'), others = mselBoxes(root).filter((b) => b !== all);
    if (box === all) { if (all.checked) others.forEach((b) => { b.checked = false; }); else if (!others.some((b) => b.checked)) all.checked = true; }
    else all.checked = !others.some((b) => b.checked);
    mselRefresh(root);
  }, true);
  document.addEventListener('click', (e) => {
    const btn = e.target.closest && e.target.closest('.msel-btn');
    if (btn) { const root = btn.closest('.msel'); if (root.classList.contains('is-open')) mselClose(root); else mselOpen(root, e.detail === 0); return; } /* a keyboard press (detail 0) moves into the list, a mouse click leaves focus on the button */
    $$('.msel.is-open').forEach((r) => { if (!r.contains(e.target)) mselClose(r); });
  });
  document.addEventListener('focusout', (e) => { const r = e.target.closest && e.target.closest('.msel.is-open'); if (r && !r.contains(e.relatedTarget)) mselClose(r); });
  document.addEventListener('keydown', (e) => {
    const root = e.target.closest && e.target.closest('.msel'); if (!root) return;
    const open = root.classList.contains('is-open');
    if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); mselClose(root, true); return; }
    if (e.target.classList.contains('msel-btn')) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); mselOpen(root, true); } return; }
    if (!open || e.target.type !== 'checkbox') return;
    const boxes = mselBoxes(root), i = boxes.indexOf(e.target);
    const to = e.key === 'ArrowDown' ? (i + 1) % boxes.length : e.key === 'ArrowUp' ? (i - 1 + boxes.length) % boxes.length : e.key === 'Home' ? 0 : e.key === 'End' ? boxes.length - 1 : -1;
    if (to >= 0) { e.preventDefault(); boxes[to].focus(); }
  });

  ui.tempChip = (t) => {
    const m = { hot: ['flame', 'Hot'], warm: ['sun', 'Warm'], cold: ['snow', 'Cold'], correct: ['check', 'Correct'], skip: ['bulb', 'Nudge'] }[t] || ['snow', 'Cold'];
    return html`<span class="chip chip-solid temp temp-${t}">${FD.icon(m[0], { size: 16 })}${m[1]}</span>`;
  };

  ui.ring = (pct, o = {}) => {
    const { size = 88, stroke = 10, color = 'blue', label = '', sub = '' } = o;
    const r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
    return html`<div class="ring c-${color}" style="--sz:${size}px">
      <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true"><circle class="ring-track" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" fill="none"/><circle class="ring-arc" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>
      <span class="ring-label"><strong>${label}</strong>${sub ? html`<small>${sub}</small>` : ''}</span></div>`;
  };
  ui.bar = (pct, color = 'blue', label = '', cls = '') => html`<div class="bar c-${color}${cls ? ' ' + cls : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}" ${FD.u.attrs({ 'aria-label': label })}><span style="width:${Math.max(0, Math.min(100, pct))}%"></span></div>`;
  /* A player's XP bar, in their rank's colour. Copilot Coach and Copilot Champion have borders made of several colours, so their bars slowly shift through those same colours
     (the shift stops, leaving the gradient, when motion is reduced). */
  const SHIFTING = { coach: 'bar-coach', champion: 'bar-champion' };
  ui.rankBar = (rk, label = 'Progress to the next rank') => ui.bar(rk.pct, rk.rank.color, label, SHIFTING[rk.rank.id] || '');

  /* The round tracker: one line, the same in every game of rounds (Free Play, Feature Hunt, Scenario Match, Prompt Pick) and in Packs, and always in the same place, under the heading.
     It says which round you are on in plain words ("Round 2 of 5"; a pack counts puzzles, so it says "Puzzle 2 of 46") and, where a game keeps score, the points so far. Nothing else
     in the heading says the round. o = { noun, n, total, points } (leave points out when there is no running score). */
  const trackPoints = (p) => html`<strong>${p}</strong> ${p === 1 ? 'point' : 'points'}`;
  ui.roundTracker = (o) => html`<div class="round-track" id="round-track"><p class="rt-n">${o.noun || 'Round'} ${o.n} of ${o.total}</p>${o.points == null ? '' : html`<p class="rt-pts">${trackPoints(o.points)}</p>`}</div>`;
  ui.setRoundPoints = (root, p) => { const el = root && root.querySelector('#round-track .rt-pts'); if (el) el.innerHTML = flat(trackPoints(p)); };
  /* A bar with two fills, for features. The grey track is every feature, the striped fill the ones collected (at least one puzzle done) and the solid fill the ones mastered (every
     puzzle done). Mastered is part of collected, so the solid fill sits over the start of the striped one and is never added to it. The bar is only a picture: the numbers beside it
     say the same in words, so it is hidden from screen readers. */
  ui.nbar = (have, mastered, total, color = 'blue') => {
    const pct = (n) => (total > 0 ? Math.round(Math.max(0, Math.min(100, (n / total) * 100)) * 10) / 10 : 0);
    return html`<span class="nbar c-${color}" aria-hidden="true"><span class="nbar-have" style="width:${pct(have)}%"></span><span class="nbar-done" style="width:${pct(Math.min(mastered, have))}%"></span></span>`;
  };

  /* answer / name-shape tiles. lvl = FD.hints.level(n); reveal = show the whole answer (flip).
     --ml is the longest word's tile count, so a narrow card (Pip's Hints) can shrink its tiles to fit instead of growing wider than its column. */
  ui.nameTiles = (name, lvl, reveal) => {
    const words = FD.hints.shape(name);
    let idx = 0, label;
    if (reveal) label = name;
    else if (lvl.first) label = 'Starts with ' + words.map((w) => w[0].c.toUpperCase()).join(' and ');
    else label = 'Word lengths: ' + words.map((w) => w.filter((c) => c.alnum).length).join(', ');
    const longest = Math.max(1, ...words.map((w) => w.length));
    return html`<div class="name-tiles" role="img" aria-label="${label}" style="--ml:${longest}">${words.map((w) => html`<span class="name-word">${w.map((ch, i) => {
      if (!ch.alnum) return html`<span class="tile tile-punct" aria-hidden="true">${ch.c}</span>`;
      const show = reveal || (lvl.first && i === 0);
      return html`<span class="tile ${show ? 'is-on' : ''} ${reveal ? 'is-flip' : ''}" style="--i:${idx++}" aria-hidden="true">${show ? ch.c.toUpperCase() : ''}</span>`;
    })}</span>`)}</div>`;
  };

  /* badge medallion */
  ui.badge = (b, earned, big) => html`<span class="medal ${earned ? 'is-earned' : 'is-locked'} c-${b.color} ${big ? 'medal-lg' : ''}" aria-hidden="true">${FD.icon(earned ? b.icon : 'lock', { size: big ? 34 : 26 })}</span>`;

  /* o.tip: a small (i) button after the heading that explains it (see ui.infoTip) */
  ui.section = (title, body, o = {}) => html`<section class="section ${o.cls || ''}" ${FD.u.attrs({ 'aria-labelledby': o.id })}><div class="section-head">${o.tip ? html`<div class="sh-title"><h2${FD.u.attrs({ id: o.id })}>${title}</h2>${o.tip}</div>` : html`<h2${FD.u.attrs({ id: o.id })}>${title}</h2>`}${o.aside || ''}</div>${body}</section>`;

  /* ---------- router (hash based: #/daily, #/library/copilot-pages, #/pack/wave-2) ---------- */
  const routes = [];
  ui.route = (pattern, view, nav) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/\/:([a-z]+)(\?)?/g, (m, k, opt) => { keys.push(k); return opt ? '(?:/([^/]+))?' : '/([^/]+)'; }) + '/?$');
    routes.push({ re, keys, view, nav });
  };
  const parse = () => {
    const h = location.hash.replace(/^#/, '') || '/';
    const [path, qs] = h.split('?');
    const query = Object.fromEntries(new URLSearchParams(qs || ''));
    return { path: path || '/', query };
  };
  ui.go = (path) => { if (('#' + path) === location.hash) render(); else location.hash = '#' + path; };
  ui.current = () => parse();
  let cleanup = null, token = 0;

  async function render() {
    const my = ++token;
    const { path, query } = parse();
    /* an area that is still locked says why, and sends the player to what unlocks it */
    const lock = FD.gates && FD.gates.lockFor(path);
    if (lock) { ui.toast(lock.text, { icon: 'lock', ms: 5000 }); history.replaceState(null, '', '#' + lock.to); return render(); }
    let route = null, params = {};
    for (const r of routes) {
      const m = r.re.exec(path);
      if (m) { route = r; r.keys.forEach((k, i) => { params[k] = m[i + 1] ? decodeURIComponent(m[i + 1]) : undefined; }); break; }
    }
    if (!route) { route = { view: FD.views.notFound || routes[0].view, keys: [] }; params = {}; } /* an address the game does not have: a short note and a way home */
    /* when this copy of the game asks everyone to sign in, nobody sees a screen until they have */
    if (FD.auth && FD.auth.gated() && FD.views.gate) { route = { view: FD.views.gate, keys: [] }; params = {}; }
    /* only Home is drawn before the questions, the Daily plan and What's New are in (js/99-app.js); every other screen waits for them, with the warming-up note still on screen */
    if (FD.boot && !FD.boot.ready && route !== routes[0] && route.view !== FD.views.notFound) { await FD.boot.whenReady; if (my !== token) return; }
    if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
    const main = $('#main');
    main.className = 'main';
    main.innerHTML = '';
    const ctx = { params, query, path, setTitle: (t) => { ctx.title = t; } };
    let res;
    try { res = await route.view.render(main, ctx); } catch (e) { console.error(e); main.innerHTML = flat(html`<div class="container section"><div class="card"><h1>Oops, something went wrong</h1><p>Pip tripped over a cable. Try refreshing the page, or head <a href="#/">back home</a>.</p></div></div>`); }
    if (my !== token) { if (typeof res === 'function') res(); return; }
    cleanup = typeof res === 'function' ? res : null;
    const t = ctx.title || route.view.title || '';
    document.title = (t ? t + ' \u00B7 ' : '') + FD.name;
    ui.markNav(path);
    ui.refreshLocks();
    const h1 = main.querySelector('h1');
    if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
    ui.scrollTo(0, 'auto');
    announce((t || 'Home') + ' page');
  }
  ui.render = render;
  window.addEventListener('hashchange', render);

  /* ---------- shell ---------- */
  const NAV = [
    { href: '#/', label: 'Home', icon: 'home', re: /^\/$/ },
    { href: '#/daily', label: 'Daily', icon: 'calendar', re: /^\/daily/ },
    { href: '#/free', label: 'Play', icon: 'shuffle', area: 'play', re: /^\/(hunt|match|prompts|free|speed|packs|pack|team|play|c)(\/|$)/ },
    { href: '#/library', label: 'Feature Library', short: 'Library', icon: 'book', area: 'library', re: /^\/(library|book|ask)(\/|$)/ },
    { href: '#/leaderboard', label: 'Leaderboard', icon: 'trophy', area: 'leaderboard', re: /^\/leaderboard/ }
  ];
  /* the phone's "More" sheet: the bottom bar has Home, Daily, Play and Feature Library (every game mode is on the Play tab), so everything else is here */
  const MORE = [
    { href: '#/profile', label: 'Your profile', icon: 'user' },
    { href: '#/leaderboard', label: 'Leaderboard', icon: 'trophy', area: 'leaderboard' },
    { action: 'changelog', label: 'What\u2019s New', icon: 'sparkle' },
    { href: '#/about', label: 'About', icon: 'info' },
    { href: '#/settings', label: 'Settings', icon: 'sliders' }
  ];
  /* a closed area (Play, the Feature Library, the Leaderboard) wears a small lock wherever it is linked from the bar */
  ui.refreshLocks = () => {
    if (!FD.gates) return;
    FD.gates.watch();
    $$('[data-nav]').forEach((a) => {
      const n = NAV[+a.dataset.nav], lock = n && n.area ? FD.gates.lock(n.area) : null, old = a.querySelector('.lock-ic');
      a.classList.toggle('is-locked', !!lock);
      if (lock && !old) a.insertAdjacentHTML('beforeend', flat(html`<span class="lock-ic">${FD.icon('lock', { size: 14 })}<span class="sr-only"> (locked)</span></span>`));
      else if (!lock && old) old.remove();
    });
  };
  ui.markNav = (path) => {
    $$('[data-nav]').forEach((a) => {
      const n = NAV[+a.dataset.nav];
      if (n && n.re.test(path)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  };

  /* The top bar is your profile menu: your icon, name and rank open a short list (your profile, What's New, About and Settings).
     The Daily streak lives on the home tile and the profile page. A guest who could sign in finds "Sign in with Microsoft" at the top of the list.
     It is a plain disclosure (a button that shows and hides a list of links and buttons): Enter, Space or Down opens it, the arrow keys move through it, Esc closes it and
     gives focus back to the button, and so does moving away or clicking elsewhere. The bar is drawn again whenever anything is saved, so it remembers whether it was open. */
  let menuOpen = false, menuDrawing = false, menuPinned = false;
  function toolsHtml() {
    const p = FD.store.profile(), rk = FD.scoring.rank(p.xp);
    const guest = !p.account && FD.auth && FD.auth.available();
    return html`<div class="pmenu${menuOpen ? ' is-open' : ''}" id="pmenu">
      <button class="tool tool-player" type="button" id="pmenu-btn" aria-haspopup="true" aria-expanded="${String(menuOpen)}" aria-controls="pmenu-list" aria-label="Your profile and menu: ${p.name}, ${rk.rank.name}">
        ${FD.avatar(p.name, p.color, 28, rk.rank.id, p.avatar)}<span class="tool-player-text"><strong>${p.name}</strong><small>${rk.rank.name}</small></span>${FD.icon('chevdown', { size: 16, cls: 'pmenu-caret' })}
      </button>
      <div class="pmenu-list" id="pmenu-list"${FD.u.attrs({ hidden: !menuOpen })}>
        <ul class="pmenu-items">
          ${guest ? html`<li><button class="pmenu-item pmenu-signin" type="button" id="pm-signin" data-action="sign-in">${FD.msLogo(20)}<span>Sign in with Microsoft</span></button></li>` : ''}
          <li><a class="pmenu-item" id="pm-profile" href="#/profile">${FD.icon('user', { size: 20 })}<span>Your profile</span></a></li>
          <li><button class="pmenu-item" type="button" id="pm-new" data-action="changelog">${FD.icon('sparkle', { size: 20 })}<span>What\u2019s New</span></button></li>
          <li><a class="pmenu-item" id="pm-about" href="#/about">${FD.icon('info', { size: 20 })}<span>About</span></a></li>
          <li><a class="pmenu-item" id="pm-settings" href="#/settings">${FD.icon('sliders', { size: 20 })}<span>Settings</span></a></li>
        </ul>
      </div>
    </div>`;
  }
  const pmItems = () => $$('#pmenu-list .pmenu-item');
  function setMenu(open, o = {}) {
    menuOpen = !!open;
    const root = $('#pmenu'), btn = $('#pmenu-btn'), list = $('#pmenu-list');
    if (!root || !btn || !list) return;
    root.classList.toggle('is-open', menuOpen); list.hidden = !menuOpen; btn.setAttribute('aria-expanded', String(menuOpen));
    if (menuOpen && o.focus) { const items = pmItems(); (o.focus === 'last' ? items[items.length - 1] : items[0]).focus(); }
    if (!menuOpen && o.back) btn.focus();
  }
  ui.closeMenu = () => setMenu(false);
  ui.menuOpen = () => menuOpen;
  /* the demo keeps the menu open while Pip points at what is in it (it stays open when focus or a click goes elsewhere) */
  ui.pinMenu = (on) => { menuPinned = !!on; setMenu(!!on); };
  ui.renderTools = () => {
    const t = $('#header-tools'); if (!t) return;
    const was = document.activeElement && document.activeElement.closest && document.activeElement.closest('#pmenu') ? document.activeElement.id : '';
    menuDrawing = true; mount(t, toolsHtml()); menuDrawing = false;
    const again = was && document.getElementById(was); if (again) again.focus({ preventScroll: true });
  };
  document.addEventListener('click', (e) => {
    const t = e.target.closest ? e.target : null; if (!t) return;
    if (t.closest('#pmenu-btn')) { setMenu(!menuOpen, { focus: !menuOpen && e.detail === 0 ? 'first' : false }); return; } /* a keyboard press (detail 0) moves into the list, a mouse click leaves focus on the button */
    const item = t.closest('#pmenu-list .pmenu-item');
    if (item) { setMenu(false); return; }
    if (menuOpen && !menuPinned && !t.closest('#pmenu')) setMenu(false);
  });
  document.addEventListener('keydown', (e) => {
    const root = e.target.closest && e.target.closest('#pmenu'); if (!root) return;
    if (e.key === 'Escape' && menuOpen) { e.preventDefault(); e.stopPropagation(); setMenu(false, { back: true }); return; }
    if (e.target.id === 'pmenu-btn') { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setMenu(true, { focus: e.key === 'ArrowUp' ? 'last' : 'first' }); } return; }
    if (!menuOpen) return;
    const items = pmItems(), i = items.indexOf(e.target);
    const to = e.key === 'ArrowDown' ? (i + 1) % items.length : e.key === 'ArrowUp' ? (i - 1 + items.length) % items.length : e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : -1;
    if (to >= 0) { e.preventDefault(); items[to].focus(); }
  });
  document.addEventListener('focusout', (e) => {
    if (!menuOpen || menuPinned || menuDrawing || !e.target.closest || !e.target.closest('#pmenu')) return;
    if (!(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('#pmenu'))) setMenu(false);
  });
  window.addEventListener('hashchange', () => { if (menuOpen && !menuPinned) setMenu(false); });

  ui.renderShell = () => {
    mount($('#site-header'), html`<div class="container header-inner">
      <a class="brand" href="#/" aria-label="${FD.name} by Engage Squared, home">
        ${FD.logo({ width: 150, cls: 'brand-logo' })}<span class="brand-sep" aria-hidden="true"></span><span class="brand-game" aria-hidden="true">${FD.nameHtml()}</span>
      </a>
      <nav class="nav" aria-label="Main">${NAV.map((n, i) => html`<a class="nav-link" href="${n.href}" data-nav="${i}">${n.label}</a>`)}</nav>
      <div class="header-tools" id="header-tools"></div>
    </div>`);
    mount($('#bottom-nav'), html`<nav class="bottom-nav" aria-label="Quick navigation">
      ${[0, 1, 2, 3].map((i) => html`<a class="bn-item" href="${NAV[i].href}" data-nav="${i}">${FD.icon(NAV[i].icon, { size: 22 })}<span>${NAV[i].short || NAV[i].label}</span></a>`)}
      <button class="bn-item" type="button" data-action="more">${FD.icon('menu', { size: 22 })}<span>More</span></button>
    </nav>`);
    mount($('#site-footer'), html`<div class="container footer-inner">
      <div class="footer-brand">${FD.logo({ width: 170 })}<p>${FD.tagline()}</p></div>
      <div class="footer-text">
        <p class="footer-note"><strong>${FD.name}</strong> is an independent learning game from Engage Squared and isn\u2019t affiliated with or endorsed by Microsoft. Microsoft, Microsoft 365, Copilot and other product names are trademarks of the Microsoft group of companies.</p>
        <p class="footer-copy">\u00A9 2026 Engage Squared. All rights reserved. The software, game design, artwork and associated materials are proprietary and licensed for use.</p>
      </div>
    </div>`);
    ui.renderTools();
    ui.refreshLocks();
    FD.store.on(ui.renderTools);
    FD.store.on(ui.refreshLocks);
  };

  /* ---------- global actions ---------- */
  ui.actions.skip = () => { const m = $('#main'); m.setAttribute('tabindex', '-1'); m.focus(); };
  ui.actions.nav = (el) => ui.go(el.dataset.href);
  ui.actions.copy = async (el) => {
    const ok = await FD.u.copyText(el.dataset.copy || '');
    ui.toast(ok ? 'Copied to your clipboard' : 'Could not copy. Select the text and copy it manually.', { icon: ok ? 'check' : 'x' });
  };
  ui.actions.more = () => {
    const guest = !FD.store.account() && FD.auth && FD.auth.available();
    const d = ui.dialog({
      title: html`More from ${FD.nameHtml()}`, cls: 'dlg-sheet',
      body: html`${guest ? html`<div class="more-signin"><p class="muted small">Playing as a guest. Sign in to put your name on the leaderboard.</p>${FD.account.button({ cls: 'btn-ms-block' })}</div>` : ''}<ul class="more-list">${MORE.map((m) => { const lock = m.area && FD.gates ? FD.gates.lock(m.area) : null, tail = lock ? FD.icon('lock', { size: 18 }) : FD.icon('right', { size: 18 }); return m.action ? html`<li><button class="more-link" type="button" data-action="${m.action}" data-close-dlg>${FD.icon(m.icon)}<span>${m.label}</span>${tail}</button></li>` : html`<li><a class="more-link${lock ? ' is-locked' : ''}" href="${m.href}" data-close-dlg>${FD.icon(m.icon)}<span>${m.label}</span>${lock ? html`<span class="sr-only"> (locked)</span>` : ''}${tail}</a></li>`; })}</ul>`
    });
    d.addEventListener('click', (e) => { if (e.target.closest('[data-close-dlg]') || e.target.closest('[data-action="sign-in"]')) d.close(); });
  };

  /* ---------- player profile (opened from the leaderboard, and from the profile menu for your own) ---------- */
  ui.profileDialog = (pl, o = {}) => {
    /* a profile shows a player's rank and four numbers: no XP, so nobody can read off how close they are to the next rank. The name sits beside the icon, above the rank. */
    const rk = FD.scoring.rank(pl.xp || 0), tid = 'pf-name-' + Math.random().toString(36).slice(2, 7);
    const stat = (label, value) => html`<div class="pf-stat"><strong>${value}</strong><span>${label}</span></div>`;
    return ui.dialog({
      title: pl.fullName || pl.name, titleId: tid, cls: 'dlg-profile' + (o.cls ? ' ' + o.cls : ''),
      body: html`<div class="pf-head"><span class="pf-icon">${FD.avatar(pl.name, pl.color, 84, rk.rank.id, pl.you ? FD.store.profile().avatar : null)}</span>
          <div class="pf-who"><h2 class="pf-name" id="${tid}">${pl.fullName || pl.name}</h2><p class="pf-rank"><strong>${rk.rank.name}</strong></p>
            ${pl.you ? html`<span class="chip chip-solid c-blue">That\u2019s you</span>` : ''}</div></div>
        <div class="pf-grid">
          ${stat('Longest Daily streak', html`${pl.maxStreak || 0}<small> ${pl.maxStreak === 1 ? 'day' : 'days'}</small>`)}${stat('Total score', pl.totalScore || 0)}
          ${stat('Puzzles played', pl.played || 0)}${stat('Features mastered', pl.mastered || 0)}
        </div>${o.after || ''}`
    });
  };

  /* what each way to play says about itself: the Play tab headers, the Home tiles and Pip's welcome all read these, so they never drift apart */
  ui.MODE_TEXT = {
    free: 'Mix and match game modes and play your way.',
    hunt: 'Read the hints and guess which Copilot feature they describe.',
    match: 'Read a work scenario and choose the Copilot feature that fits best.',
    prompts: 'Read the scenario, then drag four prompts into order, from strongest to weakest.',
    packs: 'Curated bundles that mix all three game modes together.',
    book: 'Explore every Copilot feature and learn what it is, when to use it and how.'
  };

  /* ---------- welcome: Pip says hello. The first time someone opens the game he asks what to call them, then shows what they can do (a guest is "Player" until they say, or sign in);
     opened again from Pip on the Home page, it goes straight to what they can do. Three ways on from there: test their knowledge, take a demo of the app, or just play. ---------- */
  const WELCOME_ITEMS = [
    ['calendar', 'Daily Challenge', 'A new puzzle every weekday, with the same challenge for everyone.', 'yellow'],
    ['shuffle', 'Free Play', ui.MODE_TEXT.free, 'orange'],
    ['search', 'Feature Hunt', ui.MODE_TEXT.hunt, 'blue'],
    ['puzzle', 'Scenario Match', ui.MODE_TEXT.match, 'purple'],
    ['flask', 'Prompt Pick', ui.MODE_TEXT.prompts, 'blue-50'],
    ['package', 'Packs', ui.MODE_TEXT.packs, 'red'],
    ['book', 'Feature Library', ui.MODE_TEXT.book, 'green']
  ];
  const WELCOME_ACTIONS = [
    { id: 'test', label: 'Knowledge Check-in', cls: 'btn-ghost btn-lg' },
    { id: 'tour', label: 'Take a demo', cls: 'btn-ghost btn-lg' },
    { id: 'go', label: 'Let\u2019s play', cls: 'btn-primary btn-lg' }
  ];
  ui.welcome = (o = {}) => {
    /* only a brand-new player has nothing to catch up on in What's New: someone who clicks Pip to hear it again still gets their update popup */
    const first = !FD.store.onboarded(), askName = first && !FD.store.account(); /* a first hello asks for a name (unless a Microsoft account gave one) and then says what the game has */
    const more = (hi) => html`${hi ? html`<p class="welcome-hi" id="welcome-hi">${hi}</p>` : ''}
      <h3 class="welcome-h" id="welcome-h" tabindex="-1">Here\u2019s what you can do</h3>
      <ul class="welcome-grid">${WELCOME_ITEMS.map(([icon, name, text, color]) => html`<li class="welcome-item c-${color}"><span class="welcome-ic" aria-hidden="true">${FD.icon(icon, { size: 22 })}</span><div><strong>${name}</strong><span>${text}</span></div></li>`)}</ul>
      ${FD.auth && FD.auth.available() && !FD.store.account() ? html`<div class="welcome-signin"><div><strong>Want your name on the leaderboard?</strong><span>Sign in with your Microsoft account. It only takes a few seconds, and you can always play as a guest instead.</span></div>${FD.account.button()}</div>` : ''}`;
    const nameStep = html`<form class="welcome-name" id="welcome-name" novalidate>
      <label for="wn-input">What should I call you?</label>
      <div class="welcome-name-row"><input class="input" id="wn-input" type="text" maxlength="24" autocomplete="nickname" placeholder="Your name" aria-describedby="wn-hint"><button class="btn btn-primary" type="submit">Nice to meet you</button></div>
      <p class="field-hint" id="wn-hint">Leave it blank to stay as \u201CPlayer\u201D. You can change it any time from your profile.</p>
    </form>`;
    const d = ui.dialog({
      title: 'Hi, I\u2019m Pip!', cls: 'dlg-wide dlg-welcome',
      body: html`<div class="welcome">
        <div class="welcome-art">${FD.pip('hello', { size: 120 })}</div>
        <div class="welcome-intro">
          <p class="welcome-lede">I\u2019ll help you get to know Microsoft Copilot three ways: <strong>Know it</strong>, <strong>Use it</strong> and <strong>Prompt it</strong>.</p>
        </div>
      </div>
      <div class="welcome-step" id="welcome-step">${askName ? nameStep : more()}</div>`,
      actions: askName ? [] : WELCOME_ACTIONS,
      onClose: (v) => {
        FD.store.setOnboarded();
        const t = FD.changelog && FD.changelog.token();
        if (first && t) FD.store.setChangelogSeen(t);
        ui.pipRefresh(); /* Pip on Home now has his first note for a player with no Knowledge Check-in yet */
        if (v === 'tour' && FD.tour) FD.tour.start();
        else if (v === 'test') ui.go('/knowledge');
        if (o.afterClose) o.afterClose();
      }
    });
    if (askName) {
      const step = d.querySelector('#welcome-step'), form = d.querySelector('#welcome-name'), input = d.querySelector('#wn-input');
      input.focus();
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (input.value.trim()) FD.store.updateProfile({ name: input.value });
        const named = input.value.trim() ? FD.store.profile().name : '', hi = named ? `Nice to meet you, ${named}!` : 'Nice to meet you!';
        step.innerHTML = flat(more(hi));
        d.setActions(WELCOME_ACTIONS); d.fixScroll();
        d.querySelector('#welcome-h').focus({ preventScroll: true });
      });
    }
    return d;
  };
  /* ---------- Pip's news: when there is an update to read (What's New) or the monthly check-in is due, Pip on the Home page has a speech bubble with a "!" that says so. Clicking Pip opens it
     (What's New first, then the check-in). Nothing opens by itself. ?nowelcome (tests and screenshots) keeps the bubble away, as it does the popups. ---------- */
  /* what is new for Pip to talk about: 'game' (only the game updates), 'microsoft' (only the Microsoft updates, and only the ones relevant to this player), '' (both) or null (nothing new) */
  ui.pipNews = () => {
    const token = FD.changelog && FD.changelog.token();
    if (!token || FD.store.changelogSeen() === token) return null;
    const ch = FD.changelog.changed(FD.store.changelogSeen()), ms = ((FD.changelog.data || {}).microsoft || []).some((it) => FD.changelog.relevant(it));
    return ch.game && ch.microsoft && ms ? '' : ch.game ? 'game' : ch.microsoft && ms ? 'microsoft' : null;
  };
  ui.pipNote = () => {
    if (/[?&]nowelcome\b/.test(location.search) || !FD.store.onboarded()) return null;
    const only = ui.pipNews();
    if (only !== null) return { kind: 'news', only, text: 'I have news! Click me.', label: 'Pip has news. Open What\u2019s New' };
    const opened = FD.gates ? FD.gates.opened() : [];
    if (opened.length) { const text = FD.gates.openedText(opened); return { kind: 'unlock', areas: opened, text, label: 'Pip says: ' + text + ' Click to dismiss' }; }
    if (FD.assessUI && !FD.pathway.taken()) return { kind: 'checkin', text: 'Find your learning pathway! Click me.', label: 'Pip would like you to take your first Knowledge Check-in. Open it' };
    if (FD.assessUI && FD.store.checkinDue()) return FD.assessUI.redo() ? { kind: 'checkin', text: 'Time to re-explore! Click me.', label: 'Pip has a monthly chance to re-explore the learning pathways. Open it' } : { kind: 'checkin', text: 'Monthly Knowledge Check-in time! Click me.', label: 'Pip has a monthly check-in for you. Open it' };
    return null;
  };
  /* Pip on the Home page: a button that says hello (or, with a note, shows the speech bubble) */
  ui.pipButton = () => {
    const n = ui.pipNote();
    return html`<button class="hero-pip-btn${n ? ' has-note' : ''}" type="button" data-action="welcome"${n ? html` data-note="${n.kind}"` : ''} aria-label="${n ? n.label : 'Say hi to Pip (opens the welcome message)'}" title="${n ? n.label : 'Say hi to Pip'}">${n ? html`<span class="pip-bubble" aria-hidden="true"><span class="pip-bubble-ic">!</span><span class="pip-bubble-text">${n.text}</span></span>` : ''}${FD.pip('hello', { size: 230, cls: 'hero-pip', plain: true })}</button>`;
  };
  /* draw Pip's button again (after What's New or the check-in has been seen), keeping focus on it if it had it */
  ui.pipRefresh = () => {
    const old = document.querySelector('.hero-pip-btn'); if (!old) return;
    const hadFocus = document.activeElement === old || document.activeElement === document.body, t = document.createElement('div');
    t.innerHTML = flat(ui.pipButton());
    const now = t.firstElementChild; old.replaceWith(now);
    if (hadFocus) now.focus({ preventScroll: true });
  };
  /* Pip on the home screen: click (or press Enter) to open what he has to say: the update, the monthly check-in, or (with nothing new) the welcome again */
  ui.actions.welcome = () => {
    if (document.querySelector('dialog[open]')) return;
    const n = ui.pipNote();
    if (n && n.kind === 'news') { ui.changelog(n.only ? { only: n.only } : {}); return; }
    if (n && n.kind === 'checkin') { FD.assessUI.monthly(); return; }
    if (n && n.kind === 'unlock') { FD.gates.told(n.areas); ui.pipRefresh(); return; } /* only a speech bubble: clicking Pip clears it (and Pip's next note, if any, takes its place) */
    /* saying hello to Pip again earns a badge (announced once the popup is closed, so the toast isn't hidden behind it) */
    ui.welcome({ afterClose: () => ui.celebrate({ newBadges: FD.store.bump('pipHellos') }) });
  };
  /* ---------- What's New: data/changelog.json is the one place to edit (see the README) ---------- */
  const fmtLongDate = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? FD.u.fmtDateLong(`${m[1]}-${m[2]}-${m[3]}`).replace(/^\w+ /, '') + ' ' + m[1] : String(s || ''); };
  const fmtMonth = (s) => { const m = /^(\d{4})-(\d{2})/.exec(String(s || '')); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, 1)).toLocaleDateString('en-AU', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : ''; };
  /* ui.changelog() is the whole What's New. ui.changelog({ only: 'game' }) is just the game updates and ui.changelog({ only: 'microsoft' }) just the Microsoft updates (what Pip opens when only one kind is new); the Microsoft updates always have a year and a month to choose, on the current month to start with. */
  ui.changelog = (opts = {}) => {
    const c = FD.changelog && FD.changelog.data;
    if (!c) { ui.toast('What\u2019s New isn\u2019t available right now.', { icon: 'x' }); return null; }
    const list = (items) => html`<ul class="cl-list">${items.map((it) => html`<li><strong>${it.title}</strong>${it.text ? html`<span>${it.text}</span>` : ''}</li>`)}</ul>`;
    /* a Microsoft update is its name and a short description: the month it belongs to is the one chosen above it (the old title and text still read) */
    const msItem = (it) => { const name = it.name || it.title, desc = it.description || it.text; return html`<li><strong>${name}</strong>${desc ? html`<span>${desc}</span>` : ''}</li>`; };
    const rel = FD.changelog.relevant, which = opts.only === 'game' || opts.only === 'microsoft' ? opts.only : '';
    const history = (c.history || []);
    /* every Microsoft update that is relevant to this player: a year and a month are chosen, and that month's updates are shown */
    const everything = []; const seen = new Set();
    (c.microsoft || []).concat(c.microsoftEarlier || []).filter(rel).forEach((it) => { const k = (it.name || it.title) + '|' + (it.month || ''); if (it.month && !seen.has(k)) { seen.add(k); everything.push(it); } });
    const now = new Date(), thisMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    const monthLabel = (m) => fmtMonth(m + '-01');
    const monthName = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1, 1)).toLocaleDateString('en-AU', { month: 'long', timeZone: 'UTC' });
    const picks = { extra: '' };
    const years = () => Array.from(new Set(everything.map((it) => it.month.slice(0, 4)).concat(picks.extra ? [picks.extra.slice(0, 4)] : []))).sort().reverse();
    const monthsOf = (y) => Array.from(new Set(everything.map((it) => it.month).filter((m) => m.slice(0, 4) === String(y)).concat(picks.extra && picks.extra.slice(0, 4) === String(y) ? [picks.extra] : []))).sort();
    const monthBody = (m) => { const items = everything.filter((it) => it.month === m); return items.length ? html`<ul class="cl-list cl-ms">${items.map(msItem)}</ul>` : html`<p class="cl-empty">No updates are listed for ${monthLabel(m)} yet.</p>`; };
    const monthOpts = (y, sel) => html`<option value=""${sel ? '' : ' selected'}>Month</option>${y ? monthsOf(y).map((m) => html`<option value="${m}"${m === sel ? ' selected' : ''}>${monthName(m)}</option>`) : ''}`;
    const picker = (sel) => { const y = sel ? sel.slice(0, 4) : '';
      return years().length ? html`<div class="cl-pick"><select id="cl-year" class="select" aria-label="Year"><option value=""${y ? '' : ' selected'}>Year</option>${years().map((yy) => html`<option value="${yy}"${yy === y ? ' selected' : ''}>${yy}</option>`)}</select><select id="cl-month" class="select" aria-label="Month"${y ? '' : ' disabled'}>${monthOpts(y, sel)}</select></div><div class="cl-month-out" id="cl-month-out" aria-live="polite">${sel ? monthBody(sel) : ''}</div>` : html`<p class="cl-empty">${c.microsoftEmpty || 'No Microsoft updates are listed yet.'}</p>`; };
    const wire = (d) => {
      const ys = d && d.querySelector('#cl-year'), sel = d && d.querySelector('#cl-month'), out = d && d.querySelector('#cl-month-out'); if (!ys || !sel || !out) return;
      ys.addEventListener('change', () => { sel.innerHTML = flat(monthOpts(ys.value, '')); sel.disabled = !ys.value; out.innerHTML = ''; if (d.fixScroll) d.fixScroll(); });
      sel.addEventListener('change', () => { out.innerHTML = sel.value ? flat(monthBody(sel.value)) : ''; if (d.fixScroll) d.fixScroll(); });
    };

    /* Microsoft updates come first, on the current month to start with (a year and a month can be chosen); then the game updates: this version in blue boxes, the earlier versions as bullet points in a drop-down */
    picks.extra = thisMonth;
    const dlg = ui.dialog({
      title: 'What\u2019s New', cls: 'dlg-wide dlg-changelog',
      body: html`<div class="cl">
        ${which !== 'game' ? html`<section aria-labelledby="cl-ms"><h3 id="cl-ms">${FD.icon('agent', { size: 20 })}Microsoft updates</h3>${picker(thisMonth)}</section>` : ''}
        ${which === 'microsoft' ? '' : html`<section aria-labelledby="cl-game"><h3 id="cl-game">${FD.icon('sparkle', { size: 20 })}Game updates</h3>
          <p class="cl-ver"><span class="chip chip-solid c-blue">Version ${c.version}</span><span class="muted">${fmtLongDate(c.date)}</span></p>
          ${list(c.game || [])}
          ${history.length ? html`<details class="cl-history"><summary>Earlier versions</summary>${history.map((h) => html`<div class="cl-old"><h4>Version ${h.version} <small>${fmtLongDate(h.date)}</small></h4><ul>${(h.notes || []).map((n) => html`<li>${n}</li>`)}</ul></div>`)}          </details>` : ''}</section>`}
      </div>`,
      actions: [{ id: 'ok', label: 'Got it', cls: 'btn-primary' }],
      onClose: () => { FD.store.setChangelogSeen(FD.changelog.token()); ui.pipRefresh(); }
    });
    wire(dlg);
    return dlg;
  };  ui.actions.changelog = () => ui.changelog();

  /* ---------- rank-up celebration (held back during a game of rounds so it doesn't interrupt the game) ---------- */
  let pendingRank = null, holdRank = false;
  /* a game that has several rounds (Free Play, Feature Hunt, Scenario Match, Prompt Pick) holds a rank-up until it is over or you leave it; letting go shows it a moment later, once the next screen is up */
  ui.holdRankUp = (on) => { holdRank = !!on; if (!on && pendingRank) setTimeout(ui.flushRankUp, 450); };
  ui.queueRankUp = (rank) => { if (!pendingRank || rank.xp > pendingRank.xp) pendingRank = rank; if (!holdRank) setTimeout(ui.flushRankUp, 650); };
  ui.flushRankUp = () => {
    if (!pendingRank || holdRank) return;
    const rank = pendingRank; pendingRank = null;
    const p = FD.store.profile(), rk = FD.scoring.rank(p.xp);
    const ranks = FD.config.ranks, before = ranks[Math.max(0, ranks.findIndex((r) => r.id === rank.id) - 1)];
    announce(`Rank up! You are now ${rank.name}.`);
    /* the new rank's colour fills Pip, he touches the player's icon with his hand, and its border becomes the new one (js/90-rankup.js plays the scene, and also does the confetti and sounds) */
    const d = ui.dialog({
      title: 'Rank up!', cls: 'dlg-rankup',
      body: html`<div class="rankup">
        <div class="rankup-art" aria-hidden="true" data-rank="${rank.id}">
          <div class="rankup-pip"><span class="rankup-pip-old">${FD.pip('reach', { size: 124, color: before.id })}</span><span class="rankup-pip-new">${FD.pip('reach', { size: 124, color: rank.id })}</span></div>
          <div class="rankup-who"><span class="rankup-old">${FD.avatar(p.name, p.color, 80, before.id, p.avatar)}</span><span class="rankup-new">${FD.avatar(p.name, p.color, 80, rank.id, p.avatar)}</span></div>
          <span class="rank-paint rankup-splash" data-rank="${rank.id}"></span>
        </div>
        <p class="rankup-lead">You\u2019ve reached</p>
        <h3 class="rankup-name">${rank.name}</h3>
        <p class="muted rankup-next">${rk.next ? html`${rk.toNext} XP to <strong>${rk.next.name}</strong>. Keep going!` : 'You\u2019re at the very top. Brilliant!'}</p>
      </div>`,
      actions: [{ id: 'ok', label: 'Keep going', cls: 'btn-primary btn-lg' }]
    });
    ui.playRankUp(d);
  };

  /* announce earned badges / rank-ups after every game */
  ui.celebrate = (out) => {
    if (!out) return;
    let delay = 0;
    if (out.levelUp) ui.queueRankUp(out.levelUp);
    (out.newBadges || []).forEach((b) => { setTimeout(() => { ui.toast(`Badge unlocked: ${b.name}`, { icon: b.icon, kind: 'good', ms: 5000 }); FD.fx.play('badge'); }, delay); delay += 900; });
  };
})();
