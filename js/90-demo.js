/* PLAIGROUND demo: three small, animated worked examples, one for each game mode (Feature Hunt, Scenario Match, Prompt Pick).
   Each is an EASY made-up puzzle played by a pretend player and narrated by Pip, so a newcomer sees how the mode works and how it differs from the others. Prompt Pick shows the ordering game: drag four prompts into order, strongest first, check, watch the cards slide into the true order and see the points (FD.config.promptPick.rankPoints, halfCredit and maxWrong).
   They are mock-ups built from the real game's own classes and design tokens, so they look like the real screens in any theme. They are only ever shown:
   no game is started and nothing is recorded or saved (no points, streak, XP, badges or stats), and the pages of the real games are never opened.

   FD.demo.mount(host, kind, opts)  puts one in any element and returns its controller { kind, el, play, pause, toggle, replay, next, prev, goto, state, focus, destroy }
                                    (kind: 'hunt' | 'match' | 'prompts'; opts.autoplay = false keeps it still, showing the puzzle and a big Start button, until Start is pressed)
   FD.demo.start(kind)              opens all three in one popup, on the tab for `kind` (tabs and Back / Next move between the game modes): the first visit to Play shows it once, and every How to play button opens it (90-howto.js)
   FD.demo.info(kind)               { kind, name, verb, icon, color, lede, steps } so a caller can describe a mode without mounting it
   FD.demo.active()                 true while any example is on screen

   The Pip app tour (90-tour.js) no longer has game-mode stops: it only mentions these demos on its Play stop. With reduced motion (the game's setting or the system's) nothing animates: the steps are static panels, moved on with Next step.
   Every wait, pause and typing delay in the animation is scaled by PACE (below), so the whole thing can be sped up or slowed down in one place. */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, flat, raw } = FD.u;
  const ui = FD.ui;

  const KINDS = ['hunt', 'match', 'prompts'];
  const kindOf = (k) => (k === 'prompt' ? 'prompts' : KINDS.indexOf(k) >= 0 ? k : '');
  const ic = (name, size) => FD.icon(name, { size: size || 18 });
  const pts = (a) => a.join(', ').replace(/, (\d+)$/, ' or $1');
  const NTH = ['1st', '2nd', '3rd', '4th', '5th'];
  const TICK = 60;
  /* how much longer every pause, typing delay and reveal in the animation takes than its base time: 1.3 is 30% slower, so a reader can follow along */
  const PACE = 1.3;
  const CANCEL = { cancelled: true };
  const mounted = new Set();
  let solo = null;

  const PAUSE_ICON = raw('<svg class="ic ic-pause" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg>');
  const ARROW_ICON = raw('<svg class="demo-arrow" viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M5 2.5v17.2l4.5-4.1 2.9 6.6 3.1-1.4-2.9-6.5h6.2L5 2.5Z"/></svg>');

  /* ---------- what the examples are made of: the game's own numbers and names, with plain fallbacks ---------- */
  const meta = (k) => (FD.puzzles && FD.puzzles.META && FD.puzzles.META[k]) || {};
  const huntCfg = () => { const c = FD.config || {}; return { max: c.maxAttempts || 5, pts: (c.points || [100, 80, 60, 40, 20]).slice() }; };
  const quizCfg = (kind) => { const c = (FD.config || {})[kind === 'prompts' ? 'promptPick' : 'scenarioMatch'] || {}; return { pts: (c.points || [50, 30, 10]).slice(), tries: c.maxTries || 3 }; };
  const feat = (id, name, pathId) => { const f = FD.lib && FD.lib.byId ? FD.lib.byId[id] : null; return { id, name: f ? f.name : name, pathway: f ? f.pathway : pathId }; };
  const pathOf = (id, d) => { const m = FD.data && FD.data.pathMeta ? FD.data.pathMeta(id) : null; return { name: (m && m.name) || d.name, color: (m && m.color) || d.color, icon: (m && m.icon) || d.icon }; };
  const INGS = [
    { id: 'goal', name: 'Goal', color: 'blue', text: 'What you want Copilot to do.' },
    { id: 'context', name: 'Context', color: 'purple', text: 'Why you need it, and who it is for.' },
    { id: 'source', name: 'Source', color: 'green', text: 'The files, meetings, emails or sites to use.' },
    { id: 'expectations', name: 'Expectations', color: 'orange', text: 'The format, length and tone you want back.' }
  ];
  const ings = () => (FD.prompts && FD.prompts.ingredients && FD.prompts.ingredients.length === 4 ? FD.prompts.ingredients : INGS);
  const temp = (t) => (ui && ui.tempChip ? ui.tempChip(t) : html`<span class="chip chip-solid temp temp-${t}">${t}</span>`);
  /* what each prompt is worth in Prompt Pick, strongest rank first: the game's own numbers, with the same plain fallback the how-to uses */
  const rankPoints = () => { const r = ((FD.config || {}).promptPick || {}).rankPoints; return Array.isArray(r) && r.length === 4 && r.every((n) => typeof n === 'number' && n > 0) ? r.slice() : [20, 20, 20, 20]; };
  const strip = (has) => html`<ul class="pl-strip">${ings().map((g) => { const on = has.indexOf(g.id) >= 0; return html`<li class="pl-chip c-${g.color} ${on ? 'is-on' : 'is-off'}">${ic(on ? 'check' : 'minus', 14)}${g.name}</li>`; })}</ul>`;
  const ladder = (label, list, lit, noun) => html`<p class="demo-small">${label}</p><ol class="demo-ladder">${list.map((p, i) => html`<li class="chip${i === lit ? ' chip-solid c-green is-on' : ''}">${noun} ${i + 1}<strong>${p}</strong></li>`)}</ol>`;

  /* ======================================================================== the three examples
     Each: { name, verb, icon, color, lede, build(), steps: [{ title, mood, say, hold, run(c) }] }
     build() draws the screen before anything has happened. run(c) does one step on it with the helpers in makeCtx(): the same code shows the finished step at once
     (c.fast, used for Back, Next and the static panels) or acts it out with a pretend mouse. c.fast must never change what the step ends up looking like. */
  const SPEC = {};

  /* ---------- Feature Hunt ---------- */
  SPEC.hunt = () => {
    const C = huntCfg(), M = meta('hunt');
    const ans = feat('copilot-in-powerpoint', 'Copilot in PowerPoint', 'everyday'), miss = feat('copilot-in-word', 'Copilot in Word', 'everyday');
    /* what the real game says about this guess (js/30-match.js temperature): Copilot in Word and Copilot in PowerPoint are both in the Everyday Copilot pathway and share the
       "creation" and "essentials" tags, so a guess of Word against the answer PowerPoint is Hot, and in the same pathway. */
    const HOT = 'hot', SAME = true;
    const path = pathOf(ans.pathway, { name: 'Everyday Copilot', color: 'green', icon: 'apps' });
    const H = ['Hand me a prompt or a document and I\u2019ll hand back a first draft.', 'I add slides, rewrite text, generate images and summarise what\u2019s already there.'];
    const HC = ['blue', 'purple'];
    const hint = (n) => html`<div class="hint-pip">${FD.pip(n === 1 ? 'hello' : 'think', { size: 84 })}</div>
      <div class="hint-bubble c-${HC[n - 1]}"><p class="hint-label"><span class="hint-n">Hint ${n} of ${C.max}</span><span class="hint-left">${C.max - n + 1} guesses left</span></p><p class="hint-text">${H[n - 1]}</p></div>`;
    const row = (n, f, t, same) => html`<li class="guess is-${t}"><span class="g-n">${n}</span><span class="g-name">${f.name}</span><span class="g-chips">${temp(t)}<span class="chip chip-def">${ic(same ? 'check' : 'x', 14)}${same ? 'Same pathway' : 'Different pathway'}</span></span></li>`;
    const suggest = (names) => names.map((nm) => html`<li role="option" aria-selected="false" data-d="sg"><span class="sg-name">${nm}</span></li>`);
    /* Pip's Hints, in a column on the right as in the real game (js/92-play.js extrasHtml): the learning pathway, the name shape and the first letters, each locked until its hint */
    const lockRow = (label, verb, at) => html`<li class="x-row is-locked" data-d="xrow"><span class="x-label">${ic('lock', 16)}${label}</span><small class="x-lock">${label} ${verb} at hint ${at}</small></li>`;
    const side = html`<aside class="demo-side" data-d="side" aria-label="Pip\u2019s Hints"><section class="card extras" data-d="extras">
        <h2 class="mini-h extras-h">${ic('sparkle', 18)}Pip\u2019s Hints <span class="x-count">0 of 3 unlocked</span></h2>
        <ul class="extras-list">${lockRow('Learning pathway', 'unlocks', 3)}${lockRow('Name shape', 'unlocks', 4)}${lockRow('First letters', 'unlock', 5)}</ul>
      </section></aside>`;

    /* type a few letters, the list opens, pick the first one, press Guess (the guess box comes in the first time) */
    async function guess(c, typed, names) {
      const input = c.q('[data-d="input"]'), list = c.q('[data-d="list"]'), form = c.q('[data-d="form"]');
      const msg = c.q('[data-d="msg"]'); msg.className = 'guess-msg'; msg.textContent = '';
      if (form.hidden) {
        c.show(form); c.show('[data-d="history"]'); c.pop(form); c.pop('[data-d="history"]');
        c.view('[data-d="hint"]', form, '.hint-pip');
        await c.wait(700);
      }
      c.view('[data-d="hint"]', '[data-d="form"]', '.hint-pip');
      await c.click(input, { fx: 0.3 });
      await c.type(typed);
      c.set(list, suggest(names)); c.show(list); c.view('[data-d="hint"]', list, '.hint-pip');
      await c.wait(900);
      const first = list.firstElementChild;
      await c.point(first, { fx: 0.3, ms: 650 });
      first.setAttribute('aria-selected', 'true');
      await c.wait(350);
      await c.click(first, { fx: 0.3 });
      c.q('[data-d="val"]').textContent = names[0]; c.hide(list);
      await c.wait(450);
      await c.click(c.q('[data-d="go"]'));
    }

    return {
      name: M.name || 'Feature Hunt', verb: M.verb || 'Know it', icon: M.icon || 'search', color: M.color || 'blue',
      lede: `Know it: guess the Copilot feature from up to ${C.max} sneaky hints. Fewer hints means more points.`,
      poster: (c) => { c.set('[data-d="hint"]', hint(1)); c.show('[data-d="hint"]'); },
      build: () => html`
        <div class="demo-head"><p class="eyebrow">${M.name || 'Feature Hunt'}</p><p class="demo-q">Which Copilot feature am I?</p></div>
        <div class="demo-hunt"><div class="demo-main">
        <section class="hint-card" data-d="hint" hidden></section>
        <div class="guess-form" data-d="form" hidden>
          <p class="label">Your guess</p>
          <div class="guess-row">
            <div class="combo">
              <div class="input input-lg demo-input" data-d="input"><span class="demo-ph">Start typing, then pick a feature\u2026</span><span class="demo-val" data-d="val"></span><i class="demo-caret"></i></div>
              <ul class="suggest" data-d="list" hidden></ul>
            </div>
            <span class="btn btn-primary btn-lg" data-d="go">Guess</span>
          </div>
          <p class="help">Pick a feature from the list as you type, then press Enter.</p>
          <p class="guess-msg" data-d="msg"></p>
        </div>
        <section class="history" data-d="history" hidden><p class="mini-h">Your guesses</p><p class="muted empty" data-d="empty">No guesses yet. Each wrong guess gets a hot or cold clue, then unlocks the next hint.</p><ol class="guess-list" data-d="rows" hidden></ol></section>
        <section class="card pl-win demo-win" data-d="win" hidden>
          <div class="pl-win-top"><span class="pl-pts"><strong>+${C.pts[1]}</strong> points</span><h2>Got it with two hints.</h2></div>
          <p class="demo-ans"><span class="ra-label">The answer</span><strong>${ans.name}</strong><span class="chip c-${path.color}"><span class="dot" aria-hidden="true"></span>${path.name}</span></p>
          ${ladder('Fewer hints, more points:', C.pts, 1, 'Hint')}
        </section>
        </div>${side}</div>`,
      steps: [
        { title: 'Read the hint', mood: 'think',
          say: 'Every round starts with one sneaky hint about a Copilot feature. It never says the name, so read it closely and think about what it could be.',
          run: async (c) => {
            c.follow('.demo-head', 0);
            if (c.q('[data-d="hint"]').hidden) { c.set('[data-d="hint"]', hint(1)); c.show('[data-d="hint"]'); c.pop('.hint-bubble'); }
            await c.wait(2400);
          } },
        { title: 'Guess the feature', mood: 'hello',
          say: `Type a few letters, pick a feature from the list, then press Enter. You get ${C.max} guesses, and you can only pick real features.`,
          run: async (c) => { await guess(c, 'Copilot in W', [miss.name, 'Copilot in Whiteboard', 'Copilot App for Windows']); } },
        { title: 'Is your guess hot, warm or cold?', mood: 'oops',
          say: `A wrong guess still helps. Pip will tell you if your guess was Hot, Warm or Cold, and whether it is in the same learning pathway as the answer. ${miss.name} is Hot so we know we are close.`,
          run: async (c) => {
            const input = c.q('[data-d="input"]');
            input.classList.remove('is-focus', 'has-text'); c.q('[data-d="val"]').textContent = '';
            c.hide('[data-d="empty"]'); c.show('[data-d="rows"]'); c.set('[data-d="rows"]', row(1, miss, HOT, SAME)); c.pop('[data-d="rows"] .guess');
            const msg = c.q('[data-d="msg"]'); msg.className = 'guess-msg is-hot'; msg.textContent = `Ooh, ${miss.name} is in the same family. Very warm!`;
            c.view('[data-d="hint"]', '[data-d="rows"] .guess', '.hint-pip');
            await c.wait(1200);
            /* the pointer goes to each chip in turn, in the order of the words: the Hot chip first, then the same-pathway chip */
            const chips = [c.q('[data-d="rows"] .temp'), c.q('[data-d="rows"] .chip-def')];
            for (const chip of chips) {
              await c.point(chip, { ms: 900 });
              if (!c.fast) chip.classList.add('demo-ring');
              await c.wait(1400);
            }
            await c.wait(900);
            chips.forEach((chip) => chip.classList.remove('demo-ring'));
          } },
        { title: 'Read the next hint', mood: 'think',
          say: 'Every miss unlocks the next hint, a little less sneaky than the last. Slides, text and images? That sounds like a presentation tool.',
          run: async (c) => {
            c.set('[data-d="hint"]', hint(2));
            c.view('[data-d="hint"]', '[data-d="rows"] .guess', '.hint-pip'); c.pop('.hint-bubble');
            await c.wait(3200);
          } },
        { title: 'Pip\u2019s Hints', mood: 'hello', hold: 1400,
          say: `Pip\u2019s Hints, on the right (under the round on a phone), unlock as you go: the learning pathway at hint 3, the shape of the name at hint 4 and its first letters at hint 5. Our player is doing well, so they are still locked.`,
          run: async (c) => {
            c.view('[data-d="hint"]', '[data-d="side"]', '.hint-pip');
            const rows = c.qa('[data-d="xrow"]');
            for (const r of rows) {
              await c.point(r, { fx: 0.3, ms: 800 });
              if (!c.fast) r.classList.add('demo-ring');
              await c.wait(1000);
              r.classList.remove('demo-ring');
            }
          } },
        { title: 'Guess again', mood: 'hello',
          say: 'Time to try again. Our player picks Copilot in PowerPoint from the list and presses Enter.',
          run: async (c) => { await guess(c, 'Copilot in Po', [ans.name]); } },
        { title: 'Fewer hints, more points', mood: 'cheer', hold: 2600,
          say: `Right! Two hints used, so that is ${C.pts[1]} points. One hint is worth ${C.pts[0]}, and every extra hint is worth a little less, down to ${C.pts[C.pts.length - 1]}.`,
          run: async (c) => {
            c.hide('.demo-head'); c.hide('[data-d="hint"]'); c.hide('[data-d="form"]'); c.hide('[data-d="history"]'); c.hide('[data-d="side"]');
            c.show('[data-d="win"]'); c.pop('[data-d="win"]'); c.follow('[data-d="win"]', 0);
            await c.wait(2600);
          } }
      ]
    };
  };

  /* ---------- Scenario Match ---------- */
  SPEC.match = () => {
    const Q = quizCfg('match'), M = meta('match');
    const OPT = [feat('copilot-in-word', 'Copilot in Word', 'everyday'), feat('copilot-in-outlook', 'Copilot in Outlook', 'everyday'), feat('copilot-in-excel', 'Copilot in Excel', 'everyday'), feat('researcher', 'Researcher', 'power')];
    const LETTERS = ['A', 'B', 'C', 'D'];
    const item = (f, i) => html`<li class="pl-item demo-in" data-d="item" style="--i:${i}" hidden><span class="pl-opt pl-opt-feat" data-d="opt"><span class="pl-letter" aria-hidden="true">${LETTERS[i]}</span><span class="pl-text pl-text-feat">${f.name}</span></span><div class="pl-fb" data-d="fb" hidden></div></li>`;
    const open = (c, i, state, head, why, more) => {
      const li = c.qa('[data-d="item"]')[i], fb = li.querySelector('[data-d="fb"]');
      li.classList.add('is-' + state);
      fb.innerHTML = flat(html`<div class="pl-fb-top"><p class="pl-fb-h">${ic(state === 'best' ? 'check' : 'x', 18)}${head}</p>${state === 'wrong' ? html`<span class="pl-about">${ic('book', 16)}<span>About ${OPT[i].name}</span></span>` : ''}</div><p class="pl-why">${why}</p>${more || ''}`);
      fb.hidden = false; c.pop(fb);
      return li;
    };
    return {
      name: M.name || 'Scenario Match', verb: M.verb || 'Use it', icon: M.icon || 'puzzle', color: M.color || 'purple',
      lede: `Use it: read a work scenario and pick the Copilot feature that fits best, in up to ${Q.tries} guesses.`,
      poster: (c) => { c.show('[data-d="scn"]'); },
      build: () => html`
        <div class="demo-head"><p class="eyebrow">${M.name || 'Scenario Match'}</p><p class="demo-q">Which Copilot feature fits best?</p></div>
        <section class="card pl-scenario is-match" data-d="scn" hidden><div class="pl-scn-top"><p class="pl-scn-label">Scenario</p></div><p class="pl-sit">I\u2019ve been away for a week and there\u2019s a long email thread I need to catch up on. I want a quick summary before I reply.</p></section>
        <ul class="pl-options" data-d="opts">${OPT.map((f, i) => item(f, i))}</ul>
        <section class="card pl-win demo-win" data-d="win" hidden>
          <div class="pl-win-top"><span class="pl-pts"><strong>+${Q.pts[1]}</strong> points</span><h2>Got it on the second guess.</h2></div>
          ${ladder('The sooner you find the best fit, the more you score:', Q.pts, 1, 'Guess')}
        </section>`,
      steps: [
        { title: 'Read the scenario', mood: 'think',
          say: 'You get a short work scenario and four Copilot features. Read what the person needs, then think about which feature fits it best.',
          run: async (c) => {
            if (c.q('[data-d="scn"]').hidden) { c.show('[data-d="scn"]'); c.pop('[data-d="scn"]'); }
            if (!c.fast) await c.wait(1800);
            c.qa('[data-d="item"]').forEach((li) => { li.hidden = false; c.pop(li); });
            c.follow('[data-d="scn"]', 0);
            await c.wait(3000);
          } },
        { title: 'Choose a feature', mood: 'hello',
          say: 'Our player tries Copilot in Word first. It is a good tool, but not the best fit here, so it crosses itself out and says why. You can guess again for fewer points.',
          run: async (c) => {
            c.qa('[data-d="item"]').forEach((li) => { li.hidden = false; });
            const li = c.qa('[data-d="item"]')[0];
            c.follow(li, 0.1);
            await c.wait(900);
            await c.click(li.querySelector('[data-d="opt"]'), { fx: 0.5 });
            open(c, 0, 'wrong', 'Not quite', 'It helps you write and edit documents. Your email thread lives in Outlook, so Word isn\u2019t where you\u2019d catch up on it.');
            await c.wait(3600);
          } },
        { title: 'Find the best fit', mood: 'cheer',
          say: 'The thread lives in Outlook, so Copilot in Outlook is the best fit. You always see why, so you learn something even when you miss.',
          run: async (c) => {
            const li = c.qa('[data-d="item"]')[1];
            c.follow(li, 0.1);
            await c.wait(700);
            await c.click(li.querySelector('[data-d="opt"]'), { fx: 0.5 });
            open(c, 1, 'best', 'The best fit', 'It can summarise a long email thread in seconds and help you write your reply, right where the email lives.');
            c.follow(li, 0.05);
            await c.wait(3600);
          } },
        { title: 'Fewer guesses, more points', mood: 'cheer', hold: 2400,
          say: `Found on the second guess, so that is ${Q.pts[1]} points. The first guess earns ${Q.pts[0]} and the third ${Q.pts[2]}. Miss all ${Q.tries} and there are no points, but you still see the answer.`,
          run: async (c) => {
            c.show('[data-d="win"]'); c.pop('[data-d="win"]');
            c.follow('[data-d="win"]', 0.05);
            await c.wait(2600);
          } }
      ]
    };
  };

  /* ---------- Prompt Pick ----------
     The real game gives four prompts to put in order, from strongest to weakest, by dragging them, checks the order, slides the cards into the true order and then adds the answer to the same cards: the points at the top, "You put this 3rd" in each card and a drop-down arrow that opens why.
     Every place is worth the same (FD.config.promptPick.rankPoints, 20): the right place earns it all, one place away half. It is solved when the strongest is first and no more than maxWrong are out of place. The pretend player drags the cards, presses Check my order and
     Pip shows the answer. The mock-up is built from the demo's own classes (demo-rk-*), so it never depends on the real ordering screen. */
  SPEC.prompts = () => {
    const M = meta('prompts'), G = ings(), RP = rankPoints(), MAX = RP.reduce((a, b) => a + b, 0);
    const using = feat('copilot-in-outlook', 'Copilot in Outlook', 'everyday');
    /* the four prompts in their TRUE order, strongest first; START is the order the player begins with and PLAYER the order they check */
    const P = [
      { id: 'a', text: 'Write a polite reply to this customer, who is upset that their order arrived late and damaged. Use this email thread and our returns policy. Keep it under 100 words, warm and professional.', has: ['goal', 'context', 'source', 'expectations'], why: 'It says what to do, why it matters, what to use and how the reply should sound.' },
      { id: 'b', text: 'Write a polite reply to this email in under 100 words.', has: ['goal', 'expectations'], why: 'A clear goal and a length, but no context or source to base the reply on.' },
      { id: 'c', text: 'Reply to this email.', has: ['goal'], why: 'It has a goal and nothing else, so Copilot has to guess the rest.' },
      { id: 'd', text: 'Write something nice for the customer.', has: [], why: 'It is vague. Copilot cannot tell what you want, who it is for or how it should sound.' }
    ];
    const START = ['d', 'b', 'a', 'c'], PLAYER = ['a', 'c', 'b', 'd'];
    const LABEL = ['Strongest', '2nd', '3rd', 'Weakest'];
    const byId = (id) => P.filter((p) => p.id === id)[0];
    const hc = ((FD.config || {}).promptPick || {}).halfCredit, half = (n) => Math.round(n * (typeof hc === 'number' && hc > 0 && hc < 1 ? hc : 0.5));
    /* what the player scored: the right place is worth the prompt's full points, one place away half */
    const result = (p) => {
      const t = P.indexOf(p), at = PLAYER.indexOf(p.id), d = Math.abs(t - at);
      return { t, at, kind: d === 0 ? 'exact' : d === 1 ? 'near' : 'off', pts: d === 0 ? RP[t] : d === 1 ? half(RP[t]) : 0 };
    };
    const TOTAL = P.reduce((a, p) => a + result(p).pts, 0);
    const mw = ((FD.config || {}).promptPick || {}).maxWrong, WRONG = typeof mw === 'number' ? mw : 2;
    const wrongNow = P.reduce((a, p) => a + (result(p).kind === 'exact' ? 0 : 1), 0), SOLVED = PLAYER[0] === P[0].id && wrongNow <= WRONG;
    const card = (p, i) => html`<li class="demo-rk-card" data-d="card" data-id="${p.id}"><div class="demo-rk-row"><span class="demo-grip" aria-hidden="true"></span><span class="demo-rk-n" aria-hidden="true">${i + 1}</span><span class="demo-rk-text">${p.text}</span><span class="demo-rk-mv" aria-hidden="true"><span class="demo-rk-b" data-d="up">${ic('up', 16)}</span><span class="demo-rk-b" data-d="down">${ic('down', 16)}</span></span></div><div class="demo-rk-after" data-d="res" hidden></div></li>`;
    const renumber = (list) => Array.prototype.forEach.call(list.children, (k, i) => { k.querySelector('.demo-rk-n').textContent = String(i + 1); });
    /* the cards slide to their new places: they are measured, moved, and let go from where they were */
    const slide = (list, mutate, animate) => {
      const kids = Array.prototype.slice.call(list.children), before = new Map(kids.map((k) => [k, k.getBoundingClientRect().top]));
      mutate();
      if (!animate) return;
      kids.forEach((k) => { const dy = before.get(k) - k.getBoundingClientRect().top; if (Math.abs(dy) > 1) { k.style.transition = 'none'; k.style.transform = 'translateY(' + Math.round(dy) + 'px)'; } });
      void list.offsetWidth;
      kids.forEach((k) => { k.style.transition = ''; k.style.transform = ''; });
    };
    const moveTo = (list, el, to) => { const rest = Array.prototype.slice.call(list.children).filter((k) => k !== el); list.insertBefore(el, rest[to] || null); renumber(list); };
    /* drag a card by its grip to a new place (the pointer and the card travel together), or with c.fast put it there at once */
    async function drag(c, id, to) {
      const list = c.q('[data-d="list"]'), el = c.q('[data-id="' + id + '"]');
      if (Array.prototype.indexOf.call(list.children, el) === to) return;
      if (c.fast) { moveTo(list, el, to); return; }
      await c.point(el.querySelector('.demo-grip'), { ms: 900 });
      el.classList.add('is-lift'); await c.wait(450);
      const target = list.children[to], dy = target.getBoundingClientRect().top - el.getBoundingClientRect().top;
      el.style.transform = 'translateY(' + Math.round(dy) + 'px) scale(1.02)';
      await c.point(target, { fx: 0.04, ms: 900 });
      await c.wait(300);
      slide(list, () => { el.style.transition = 'none'; el.style.transform = ''; el.classList.remove('is-lift'); moveTo(list, el, to); }, true);
      await c.wait(900);
    }
    /* the same, with the card's Move up or Move down button */
    async function nudge(c, id, dir) {
      const list = c.q('[data-d="list"]'), el = c.q('[data-id="' + id + '"]'), i = Array.prototype.indexOf.call(list.children, el);
      if (c.fast) { moveTo(list, el, i + dir); return; }
      await c.click(el.querySelector('[data-d="' + (dir < 0 ? 'up' : 'down') + '"]'));
      slide(list, () => moveTo(list, el, i + dir), true);
      await c.wait(900);
    }
    /* the true order, with why: rank, points, where the player put it, the ingredients */
    const fill = (p) => {
      const r = result(p), ok = r.kind === 'exact';
      return html`<div class="demo-rk-mrow"><span class="demo-rk-mark is-${ok ? 'exact' : 'off'}">${ic(ok ? 'check' : 'x', 16)}You put this ${NTH[r.at]}</span><span class="demo-rk-tg" data-d="tg">${ic('chevdown', 18)}</span></div>
        <div class="demo-rk-panel" data-d="panel" hidden><p class="demo-rk-rank"><strong class="demo-rk-label">${LABEL[r.t]}</strong><span class="demo-rk-pts">+${r.pts} of ${RP[r.t]}</span></p>
        <p class="demo-rk-why">${p.why}</p>${strip(p.has)}</div>`;
    };
    const TITLE = TOTAL === MAX ? 'Perfect order!' : SOLVED ? 'Strongest first, well done!' : 'Not this time, here is the right order';
    const ladderRank = html`<ol class="demo-ladder">${[['In its place', RP[0]], ['One place away', half(RP[0])], ['Further away', 0]].map((x, i) => html`<li class="chip${i === 0 ? ' chip-solid c-green is-on' : ''}">${x[0]}<strong>${x[1]}</strong></li>`)}</ol>`;
    return {
      name: M.name || 'Prompt Pick', verb: M.verb || 'Prompt it', icon: M.icon || 'flask', color: M.color || 'blue-50',
      lede: `Prompt it: put four prompts in order, from the strongest to the weakest, then check your order. Every place is worth 20 points, up to ${MAX} a puzzle.`,
      poster: (c) => { c.show('[data-d="scn"]'); c.show('[data-d="rk"]'); },
      build: () => html`
        <div class="demo-head"><p class="eyebrow">${M.name || 'Prompt Pick'}</p><p class="demo-q">Put the prompts in order, strongest first</p></div>
        <section class="card pl-scenario" data-d="scn" hidden><div class="pl-scn-top"><p class="pl-scn-label">Scenario</p></div><p class="pl-sit"><span class="pl-using">You\u2019re using <strong class="pl-using-feat">${using.name}</strong>.</span> A customer has emailed to say their order arrived late and damaged. You want to send a helpful reply before lunch.</p></section>
        <div class="demo-rk" data-d="rk" hidden>
          <div class="demo-rk-head" data-d="head" hidden><span class="demo-rk-total"><strong>+${TOTAL}</strong> points</span><h2>${TITLE}</h2></div>
          <p class="demo-rk-end" data-d="top">${ic('up', 16)}<span>Strongest</span></p>
          <ol class="demo-rk-list" data-d="list">${START.map((id, i) => card(byId(id), i))}</ol>
          <p class="demo-rk-end" data-d="bottom">${ic('down', 16)}<span>Weakest</span></p>
          <p class="demo-rk-act" data-d="act"><span class="btn btn-primary btn-lg" data-d="check">${ic('check', 20)}<span>Check my order</span></span></p>
        </div>
        <section class="demo-rk-win" data-d="win" hidden>
          <div class="demo-rk-win-top"><span class="demo-rk-total"><strong>+${TOTAL}</strong> points</span><h2>${SOLVED ? 'Solved: strongest first' : 'Not solved'}, ${TOTAL} of ${MAX} points.</h2></div>
          <p class="demo-small">Every place in the order is worth ${RP[0]} points:</p>${ladderRank}
          <p class="demo-small">It is solved when the strongest prompt is first and no more than ${WRONG} prompts are out of place. Otherwise the puzzle goes to Brush Up.</p>
        </section>`,
      steps: [
        { title: 'Read the scenario', mood: 'think',
          say: 'You get a short work scenario and four prompts someone could type. Your job is to put the prompts in order, with the strongest on top and the weakest at the bottom.',
          run: async (c) => {
            if (c.q('[data-d="scn"]').hidden) { c.show('[data-d="scn"]'); c.pop('[data-d="scn"]'); }
            if (!c.fast) await c.wait(1800);
            c.show('[data-d="rk"]'); c.pop('[data-d="rk"]');
            c.follow('[data-d="scn"]', 0);
            await c.wait(3000);
          } },
        { title: 'Drag the strongest to the top', mood: 'hello',
          say: 'Press and hold a prompt, then drag it to a new place. The others slide out of the way. Our player spots the prompt with the most detail and drags it to the top.',
          run: async (c) => {
            c.view('[data-d="top"]', '[data-d="list"]');
            await c.wait(1200);
            await drag(c, 'a', 0);
            await c.wait(1200);
          } },
        { title: 'Put the rest in order', mood: 'hello',
          say: 'Keep going until all four are in order, strongest on top and weakest at the bottom.',
          run: async (c) => {
            c.view('[data-d="top"]', '[data-d="list"]');
            await c.wait(900);
            await drag(c, 'c', 1);
            await c.wait(700);
            await nudge(c, 'd', 1);
            await c.wait(1400);
          } },
        { title: 'Check my order', mood: 'think', hold: 2200,
          say: 'Press Check my order. Any prompt that is in the wrong place slides into the right one. Then you see your points at the top, and in each prompt where you put it.',
          run: async (c) => {
            const list = c.q('[data-d="list"]');
            c.follow('[data-d="list"]', 0.02);
            await c.wait(900);
            await c.click(c.q('[data-d="check"]'), { fx: 0.5 });
            c.hide('[data-d="act"]');
            await c.wait(900);
            c.qa('[data-d="card"]').forEach((k) => k.classList.add('is-checked'));
            slide(list, () => { P.forEach((p) => list.appendChild(c.q('[data-id="' + p.id + '"]'))); renumber(list); }, !c.fast);
            await c.wait(1400);
            c.hide('[data-d="top"]'); c.hide('[data-d="bottom"]');
            c.show('[data-d="head"]'); c.pop('[data-d="head"]'); c.follow('[data-d="head"]', 0.05);
            await c.wait(2200);
            const cards = c.qa('[data-d="card"]');
            for (let k = 0; k < cards.length; k++) {
              const res = cards[k].querySelector('[data-d="res"]');
              res.innerHTML = flat(fill(P[k])); res.hidden = false;
              c.pop(res); c.follow(cards[k], 0.08);
              await c.wait(1500);
            }
            if (c.fast) c.follow('[data-d="head"]', 0.02);
          } },
        { title: 'See why, and the points', mood: 'cheer', hold: 2600,
          say: `Tap the arrow under a prompt to see its ingredients and why it ranks there. Every place is worth ${RP[0]} points: the right place earns them all, and one place away earns half. Our player scored ${TOTAL} of ${MAX}, and with the strongest first and no more than ${WRONG} out of place, the puzzle is solved.`,
          run: async (c) => {
            const card = c.qa('[data-d="card"]')[1], tg = card && card.querySelector('[data-d="tg"]'), panel = card && card.querySelector('[data-d="panel"]');
            if (tg && panel) {
              c.follow(card, 0.08);
              await c.wait(700);
              await c.click(tg);
              panel.hidden = false; tg.classList.add('is-open'); c.pop(panel);
              await c.wait(2600);
            }
            c.show('[data-d="win"]'); c.pop('[data-d="win"]');
            await c.skim('[data-d="win"]', 2400, true);
            await c.wait(2200);
          } }
      ]
    };
  };
  /* ======================================================================== the stage */
  function mount(host, kindIn, opts) {
    const kind = kindOf(kindIn);
    if (!kind || !host) return null;
    opts = opts || {};
    const spec = SPEC[kind](), steps = spec.steps, n = steps.length;
    const still = !!(FD.u.reduceMotion() || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches));
    /* waiting: showing the puzzle with a big Start button; nothing has been acted out yet. With reduced motion there is nothing to start, so a still example never waits. */
    const poster = opts.autoplay === false && !still;
    const st = { step: 0, acted: false, playing: false, paused: false, done: false, dead: false, waiting: poster };
    const timers = new Set();
    let token = 0;

    const root = document.createElement('div');
    root.className = 'demo-stage c-' + spec.color + (still ? ' is-still' : '');
    root.dataset.kind = kind;
    root.style.setProperty('--demo-pace', String(PACE));
    root.setAttribute('role', 'group');
    root.setAttribute('aria-label', spec.name + ': a worked example');
    root.innerHTML = flat(html`
      <div class="demo-say">
        <div class="demo-say-pip" aria-hidden="true"></div>
        <div class="demo-say-body">
          <ol class="tour-dots demo-dots" aria-hidden="true">${steps.map(() => html`<li></li>`)}</ol>
          <div class="demo-caps">${steps.map((s, i) => html`<div class="demo-cap"><p class="demo-cap-h"><span class="demo-cap-n">${i + 1}.</span> ${s.title}</p><p class="demo-cap-t">${s.say}</p></div>`)}</div>
        </div>
      </div>
      <div class="demo-view" aria-hidden="true"><div class="demo-screen"></div></div>
      ${still ? '' : html`<div class="demo-cover" hidden>
        <button type="button" class="btn btn-primary btn-lg demo-big" data-demo="start" hidden>${ic('play', 24)}<span>Start the demo</span><span class="sr-only"> (${spec.name})</span></button>
        <button type="button" class="btn btn-primary btn-lg demo-big" data-demo="again" hidden>${ic('refresh', 24)}<span>Watch again</span><span class="sr-only"> (${spec.name})</span></button>
      </div>`}
      <p class="sr-only demo-live" role="status" aria-live="polite" aria-atomic="true"></p>
      <div class="demo-bar" role="group" aria-label="${spec.name} demo controls">
        ${still ? '' : html`<button type="button" class="btn btn-primary btn-sm" data-demo="play"></button>`}
        <button type="button" class="btn btn-ghost btn-sm" data-demo="replay">${ic('refresh', 16)}<span>${still ? 'Start again' : 'Replay'}</span></button>
        <span class="demo-sp"></span>
        <button type="button" class="btn btn-ghost btn-sm" data-demo="prev">${ic('left', 16)}<span>Previous step</span></button>
        <button type="button" class="btn ${still ? 'btn-primary' : 'btn-ghost'} btn-sm" data-demo="next"><span>Next step</span>${ic('right', 16)}</button>
      </div>`);
    host.appendChild(root);

    const view = root.querySelector('.demo-view'), screen = root.querySelector('.demo-screen'), pipEl = root.querySelector('.demo-say-pip'), live = root.querySelector('.demo-live');
    const caps = Array.prototype.slice.call(root.querySelectorAll('.demo-cap')), dots = Array.prototype.slice.call(root.querySelectorAll('.demo-dots li'));
    const cover = root.querySelector('.demo-cover');
    const btn = { start: root.querySelector('[data-demo="start"]'), again: root.querySelector('[data-demo="again"]'), play: root.querySelector('[data-demo="play"]'), replay: root.querySelector('[data-demo="replay"]'), prev: root.querySelector('[data-demo="prev"]'), next: root.querySelector('[data-demo="next"]') };
    const cursor = document.createElement('span');
    cursor.setAttribute('aria-hidden', 'true'); cursor.innerHTML = flat(ARROW_ICON);

    /* a wait that Pause can hold: it ticks, and only counts down while playing. A cancelled one is simply never resolved (its step is dropped). */
    const sleep = (ms, my) => new Promise((resolve) => {
      let left = ms * PACE, h = 0;
      const tick = () => {
        timers.delete(h);
        if (st.dead || my !== token) return;
        if (!st.paused) left -= TICK;
        if (left <= 0) { resolve(); return; }
        h = setTimeout(tick, TICK); timers.add(h);
      };
      h = setTimeout(tick, TICK); timers.add(h);
    });
    const stop = () => { token++; timers.forEach(clearTimeout); timers.clear(); };

    /* the mock screen scrolls inside its frame to keep up with the action: el's top goes frac of the way down the frame */
    const topOf = (el, also) => {
      let y = el.getBoundingClientRect().top;
      if (also) y = Math.min(y, also.getBoundingClientRect().top);
      return y - screen.getBoundingClientRect().top;
    };
    const scrollTo = (top, fast) => {
      top = Math.max(0, Math.min(Math.max(0, view.scrollHeight - view.clientHeight), Math.round(top)));
      if (typeof view.scrollTo === 'function') view.scrollTo({ top, behavior: fast ? 'auto' : 'smooth' }); else view.scrollTop = top;
    };
    const follow = (el, frac, fast, also) => { if (el) scrollTo(topOf(el, also) - view.clientHeight * (frac == null ? 0.2 : frac), fast); };
    /* keep everything from a to b in the frame; when it will not all fit, the bottom of b wins */
    const frame = (a, b, fast, also) => {
      if (!a || !b) return;
      const top = topOf(a, also), bottom = b.getBoundingClientRect().bottom - screen.getBoundingClientRect().top, h = view.clientHeight;
      scrollTo(bottom - top + 14 <= h ? top - 6 : bottom - h + 12, fast);
    };
    const moveCursor = (el, o) => {
      const s = screen.getBoundingClientRect(), r = el.getBoundingClientRect();
      const x = Math.round(r.left - s.left + r.width * (o && o.fx != null ? o.fx : 0.5)), y = Math.round(r.top - s.top + r.height * (o && o.fy != null ? o.fy : 0.55));
      if (cursor.hidden) {
        cursor.classList.add('is-jump'); cursor.style.transform = `translate(${x + 90}px, ${y + 60}px)`; cursor.hidden = false;
        void cursor.offsetWidth; cursor.classList.remove('is-jump');
      }
      cursor.style.transform = `translate(${x}px, ${y}px)`;
    };

    /* the helpers a step is written with (see SPEC) */
    function makeCtx(fast, my) {
      const el = (s) => (typeof s === 'string' ? screen.querySelector(s) : s);
      const c = { fast };
      c.q = (s) => screen.querySelector(s);
      c.qa = (s) => Array.prototype.slice.call(screen.querySelectorAll(s));
      c.set = (s, h) => { const e = el(s); if (e) e.innerHTML = flat(h); return e; };
      c.show = (s) => { const e = el(s); if (e) e.hidden = false; return e; };
      c.hide = (s) => { const e = el(s); if (e) e.hidden = true; return e; };
      c.pop = (s) => { const e = el(s); if (fast || !e) return; e.classList.remove('demo-pop'); void e.offsetWidth; e.classList.add('demo-pop'); };
      c.follow = (s, frac, also) => follow(el(s), frac, fast, el(also));
      c.view = (a, b, also) => frame(el(a), el(b), fast, el(also));
      c.skim = async (s, ms, top) => {
        const e = el(s); if (!e) return;
        if (fast) { if (top && e.getBoundingClientRect().height + 14 > view.clientHeight) follow(e, 0.03, true); else frame(e, e, true); return; }
        follow(e, 0.05, false);
        if (e.getBoundingClientRect().height + 14 > view.clientHeight) { await sleep(ms || 2200, my); frame(e, e, false); }
      };
      c.wait = (ms) => (fast ? (my === token ? Promise.resolve() : Promise.reject(CANCEL)) : sleep(ms, my));
      c.point = async (s, o) => { const e = el(s); if (fast || !e) return; moveCursor(e, o); await sleep((o && o.ms) || 850, my); };
      c.click = async (s, o) => {
        const e = el(s); if (fast || !e) return;
        await c.point(e, o);
        cursor.classList.add('is-click'); e.classList.add('demo-press');
        await sleep(240, my);
        e.classList.remove('demo-press'); cursor.classList.remove('is-click');
      };
      c.type = async (text) => {
        const input = c.q('[data-d="input"]'), val = c.q('[data-d="val"]');
        input.classList.add('is-focus', 'has-text');
        if (fast) { val.textContent = text; return; }
        for (let i = 1; i <= text.length; i++) { val.textContent = text.slice(0, i); await sleep(70 + ((i * 7) % 4) * 16, my); }
      };
      return c;
    }

    /* withPoster: the puzzle is there to read (the mode, the hint or the scenario) and everything else waits for the first step */
    function reset(withPoster) {
      screen.innerHTML = flat(spec.build());
      cursor.className = 'demo-cursor'; cursor.hidden = true; cursor.style.transform = '';
      screen.appendChild(cursor);
      view.scrollTop = 0;
      if (withPoster && spec.poster) spec.poster(makeCtx(true, token));
    }
    const setOff = (b, off) => { if (b) { b.setAttribute('aria-disabled', String(off)); b.classList.toggle('is-disabled', off); } };
    const visible = (b) => !!b && b.getClientRects().length > 0 && getComputedStyle(b).visibility !== 'hidden';
    /* where the keyboard focus belongs now: the big Start (or Watch again) button while there is one, else the bar's Play / Pause */
    function focusBest() {
      const b = st.waiting ? btn.start : st.done && btn.again ? btn.again : visible(btn.play) ? btn.play : btn.next;
      if (!b) return;
      b.focus({ preventScroll: true });
      if (b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    function sync() {
      const had = document.activeElement && root.contains(document.activeElement) ? document.activeElement : null;
      const running = st.playing && !st.paused, again = st.done && !st.waiting && !still;
      root.classList.toggle('is-waiting', st.waiting);
      root.classList.toggle('is-playing', running);
      root.classList.toggle('is-paused', st.playing && st.paused);
      root.classList.toggle('is-done', st.done);
      if (cover) { cover.hidden = !(st.waiting || again); if (!cover.hidden) layoutCover(); else cover.style.marginTop = ''; }
      if (!st.waiting) view.style.minHeight = '';
      if (btn.start) btn.start.hidden = !st.waiting;
      if (btn.again) btn.again.hidden = !again;
      if (btn.play) btn.play.innerHTML = flat(html`${running ? PAUSE_ICON : ic('play', 16)}<span>${running ? 'Pause' : 'Play'}</span>`);
      setOff(btn.prev, st.step <= 0);
      setOff(btn.next, st.step >= n - 1);
      /* the button that had the focus has gone (Start once it is pressed, Pause once it is over): the focus goes to the one that took its place */
      if (had && had !== document.body && !visible(had)) focusBest();
    }
    /* Start and Watch again sit in the middle of the free space under what is on the screen, so nothing is covered. While it waits, a puzzle that leaves no room makes the frame a little taller;
       when it is over and the result fills the frame, the button goes over a veil instead. */
    function layoutCover() {
      if (st.dead || !cover || !(st.waiting || st.done)) return;
      if (st.waiting) view.style.minHeight = '';
      const top = view.getBoundingClientRect().top;
      let bottom = 0;
      Array.prototype.forEach.call(screen.children, (e) => { if (e !== cursor && !e.hidden) bottom = Math.max(bottom, e.getBoundingClientRect().bottom - top); });
      let room = bottom + 84 <= view.clientHeight;
      if (!room && st.waiting) { view.style.minHeight = Math.ceil(bottom + 88) + 'px'; room = true; }
      cover.classList.toggle('is-over', !room);
      cover.style.marginTop = room ? Math.round(bottom + 8) + 'px' : '';
    }    /* the caption, Pip's face, the dots and the spoken line for step i */
    function show(i) {
      st.step = i; st.acted = false;
      caps.forEach((e, k) => e.classList.toggle('is-on', k === i));
      dots.forEach((e, k) => { e.className = k === i ? 'is-on' : k < i ? 'is-past' : ''; });
      pipEl.innerHTML = flat(FD.pip(steps[i].mood || 'hello', { size: 64, plain: true }));
      live.textContent = `Step ${i + 1} of ${n}. ${steps[i].title}. ${steps[i].say}`;
      sync();
    }

    /* acted out, from step `from` (the screen already shows everything before it) until the last step is done */
    async function run(from, lead) {
      const my = ++token;
      st.playing = true; st.paused = false; st.done = false; st.waiting = false; sync();
      try {
        if (lead) await sleep(lead, my);
        for (let i = from; i < n; i++) {
          show(i);
          await steps[i].run(makeCtx(false, my));
          st.acted = true;
          await sleep(steps[i].hold || 1500, my);
        }
        st.playing = false; st.done = true; sync();
      } catch (e) { st.playing = false; sync(); if (e !== CANCEL && window.console) console.error(e); }
    }
    /* step i as it looks when it is over (every step before it is done first): used by Back, Next and the static panels */
    async function goto(i) {
      i = Math.max(0, Math.min(n - 1, i));
      stop();
      const my = token;
      st.playing = false; st.paused = false; st.done = false; st.waiting = false;
      reset();
      try {
        const c = makeCtx(true, my);
        for (let k = 0; k <= i; k++) await steps[k].run(c);
      } catch (e) { if (e !== CANCEL && window.console) console.error(e); return; }
      if (st.dead || my !== token) return;
      st.done = i === n - 1;
      show(i); st.acted = true;
    }
    function replay() {
      if (st.dead) return;
      stop(); st.playing = false; st.paused = false; st.done = false; st.waiting = false;
      if (still) { goto(0); return; }
      reset(poster); show(0); run(0, 350);
    }
    /* the Start button: from the puzzle on the screen, act the first step out */
    function begin() { if (!st.dead && st.waiting) run(0, 350); }
    function toggle() {
      if (still || st.dead) return;
      if (st.waiting) { begin(); return; }
      if (st.done) { replay(); return; }
      if (st.playing) { st.paused = !st.paused; sync(); return; }
      /* idle: the step on screen is over, so carry on from there */
      const from = st.acted ? st.step + 1 : st.step;
      if (from >= n) replay(); else run(from);
    }
    const running = () => st.playing && !st.paused;
    const go = (i) => { if (!st.dead) goto(i); };

    let watch = null;
    const ctl = {
      kind, el: root,
      play() { if (!running()) toggle(); }, pause() { if (running()) toggle(); }, toggle, replay,
      next() { go(st.step + 1); }, prev() { go(st.step - 1); }, goto: go,
      state: () => ({ step: st.step, count: n, playing: running(), paused: st.playing && st.paused, done: st.done, still, waiting: st.waiting }),
      focus: focusBest,
      destroy() {
        if (st.dead) return;
        st.dead = true; stop();
        root.removeEventListener('click', onClick);
        if (watch) watch.disconnect();
        window.removeEventListener('resize', layoutCover);
        root.remove(); mounted.delete(ctl);
      }
    };
    function onClick(e) {
      const b = e.target.closest ? e.target.closest('[data-demo]') : null;
      if (!b || !root.contains(b) || b.getAttribute('aria-disabled') === 'true') return;
      const what = b.dataset.demo;
      if (what === 'start') begin(); else if (what === 'again' || what === 'replay') replay(); else if (what === 'play') toggle(); else if (what === 'prev') ctl.prev(); else if (what === 'next') ctl.next();
    }
    root.addEventListener('click', onClick);
    mounted.add(ctl);

    reset(poster); show(0);
    if (still) goto(0);
    else {
      window.addEventListener('resize', layoutCover);
      if (typeof ResizeObserver === 'function') { watch = new ResizeObserver(layoutCover); watch.observe(screen); }
      if (!poster) run(0, 600);
    }
    return ctl;
  }

  /* The demos in ONE popup (it is what the first Play visit shows, and what every How to play button opens): a tab for each game mode, and Back / Next to move through them in order.
     Switching mode ends the demo that was playing and starts the next, so only one is ever running. kindIn picks the tab it opens on; a name it does not know opens nothing. */
  function start(kindIn) {
    const kind = kindOf(kindIn);
    if (!kind) return null;
    if (solo) { if (solo.kind !== kind) solo.select(kind); return solo.dlg; }
    if (FD.tour && FD.tour.active && FD.tour.active()) return null;
    const specs = KINDS.map((k) => ({ kind: k, spec: SPEC[k]() }));
    const dlg = ui.dialog({
      title: 'How to play', cls: 'dlg-wide dlg-demo',
      body: html`<div class="demo-tabs" role="tablist" aria-label="Game modes">${specs.map(({ kind: k, spec }) => html`<button class="demo-tab c-${spec.color}" type="button" role="tab" id="demo-tab-${k}" aria-selected="false" aria-controls="demo-panel" tabindex="-1" data-demo-tab="${k}">${ic(spec.icon, 18)}<span>${spec.name}</span></button>`)}</div><div class="demo-host" id="demo-panel" role="tabpanel"></div>`,
      actions: [],
      onClose: () => { if (solo) { const s = solo; solo = null; if (s.ctl) s.ctl.destroy(); } }
    });
    dlg.querySelector('.dlg-card').insertAdjacentHTML('beforeend', flat(html`<footer class="dlg-foot demo-foot"><button class="btn btn-ghost" type="button" data-demo-nav="back">${ic('left', 18)}<span>Back</span></button><button class="btn btn-primary" type="button" data-demo-nav="next"></button></footer>`));
    const host = dlg.querySelector('.demo-host'), tabs = Array.prototype.slice.call(dlg.querySelectorAll('[data-demo-tab]'));
    const back = dlg.querySelector('[data-demo-nav="back"]'), next = dlg.querySelector('[data-demo-nav="next"]');
    const s = { dlg, ctl: null, kind: '', select };
    solo = s;
    function select(k, focusIt) {
      if (s.ctl) { s.ctl.destroy(); s.ctl = null; }
      s.kind = k;
      const i = KINDS.indexOf(k), last = i === KINDS.length - 1;
      tabs.forEach((t) => { const on = t.dataset.demoTab === k; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
      host.setAttribute('aria-labelledby', 'demo-tab-' + k);
      back.hidden = i === 0;
      next.dataset.demoNav = last ? 'done' : 'next';
      next.innerHTML = flat(last ? html`<span>Got it</span>${ic('check', 18)}` : html`<span>Next: ${specs[i + 1].spec.name}</span>${ic('right', 18)}`);
      s.ctl = mount(host, k);
      if (focusIt && s.ctl) s.ctl.focus();
    }
    dlg.addEventListener('click', (e) => {
      const t = e.target.closest && e.target.closest('[data-demo-tab]'), nav = e.target.closest && e.target.closest('[data-demo-nav]');
      if (t) { select(t.dataset.demoTab, true); return; }
      if (!nav) return;
      const i = KINDS.indexOf(s.kind), what = nav.dataset.demoNav;
      if (what === 'done') dlg.dismiss(); else select(KINDS[Math.max(0, Math.min(KINDS.length - 1, i + (what === 'back' ? -1 : 1)))], true);
    });
    /* the tabs move with the arrow keys, as any set of tabs does */
    dlg.addEventListener('keydown', (e) => {
      const t = e.target.closest && e.target.closest('[data-demo-tab]'); if (!t) return;
      const at = tabs.indexOf(t), to = e.key === 'ArrowRight' ? (at + 1) % tabs.length : e.key === 'ArrowLeft' ? (at + tabs.length - 1) % tabs.length : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1;
      if (to < 0) return;
      e.preventDefault(); select(tabs[to].dataset.demoTab); tabs[to].focus();
    });
    select(kind, false);
    const first = tabs.find((t) => t.dataset.demoTab === kind); if (first) first.focus();
    return dlg;
  }

  const info = (k) => {
    const kind = kindOf(k);
    if (!kind) return null;
    const s = SPEC[kind]();
    return { kind, name: s.name, verb: s.verb, icon: s.icon, color: s.color, lede: s.lede, steps: s.steps.map((x) => x.title) };
  };

  FD.demo = { kinds: KINDS.slice(), start, mount, info, active: () => mounted.size > 0, current: () => Array.from(mounted).pop() || null };
})();
