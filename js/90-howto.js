/* PLAIGROUND · how to play. The rules of each game mode in a few short steps: shown in a Pip popup the first time a player opens a mode, again from the "How to play" button
   on each mode's setup screen, and on the Daily Challenge's ready screen (FD.howto.card). The numbers come from the game's own settings, so they are never out of date. */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html } = FD.u;
  const ui = FD.ui;

  const pts = (a) => a.join(', ').replace(/, (\d+)$/, ' or $1');
  /* each mode: its name, its colour, and the steps. A step is [title, text]. */
  const MODES = {
    hunt: () => {
      const c = FD.config;
      return { name: 'Feature Hunt', icon: 'search', color: 'blue', lede: 'Guess the Copilot feature from a few sneaky hints.', steps: [
        ['Read the hint', 'The first hint is the sneakiest. It is always true, just a little mysterious.'],
        ['Guess the feature', `Start typing a feature name, pick it from the list, then press Enter. You have <strong>${c.maxAttempts} guesses</strong>.`],
        ['Learn from every miss', 'A wrong guess shows <strong>hot, warm or cold</strong> and unlocks the next hint. Pip\u2019s Hints help too.'],
        ['Fewer hints, more points', `Solve it on the first hint for <strong>${c.points[0]} points</strong>. Every extra hint costs a few points.`]
      ] };
    },
    match: () => {
      const c = FD.config.scenarioMatch;
      return { name: 'Scenario Match', icon: 'puzzle', color: 'purple', lede: 'Match a real work scenario to the Copilot feature that fits best.', steps: [
        ['Read the scenario', 'It is a realistic work situation. Think about what the person is trying to get done.'],
        ['Choose a feature', `Pick the Copilot feature you think fits best. You have <strong>${c.maxTries} picks</strong>, and a weaker pick just crosses itself out.`],
        ['See why', 'Once you find the best fit, you see why it works and how it helps in that situation.'],
        ['Fewer picks, more points', `You score <strong>${pts(c.points)} points</strong> on your first, second or third pick.`]
      ] };
    },
    prompts: () => {
      const c = FD.config.promptPick;
      return { recipe: 1, name: 'Prompt Pick', icon: 'flask', color: 'blue-50', lede: 'Pick the prompt that is most likely to get the best result.', steps: [
        ['Read the scenario', 'You get a work situation and four prompts that could be used for it.'],
        ['Choose a prompt', `Pick the one you think gets the best result. You have <strong>${c.maxTries} picks</strong>. A great prompt has a goal, context, source and expectations.`],
        ['See what makes it stronger', 'After you answer, you see how each prompt uses those four ingredients.'],
        ['Fewer picks, more points', `You score <strong>${pts(c.points)} points</strong> on your first, second or third pick.`]
      ] };
    },
    free: () => ({ name: 'Free Play', icon: 'shuffle', color: 'orange', lede: 'Play your way, in as many rounds as you like.', steps: [
      ['Choose what to play', 'Tick one, two or all three game modes, and pick the learning pathways you want. Games start on your own pathway.'],
      ['Pick your rounds', 'Each round is one puzzle. Choose how many rounds you want, then press the button to start.'],
      ['Play and learn', 'Every puzzle you answer earns points and XP straight away, and you see what you learned at the end.']
    ] }),
    packs: () => ({ name: 'Packs', icon: 'package', color: 'red', lede: 'Bundles of puzzles that mix all three game modes.', steps: [
      ['Pick a pack', 'Monthly spotlights cover new features. Packs made for you come from your Knowledge Check-in, and Brush Up collects puzzles you missed.'],
      ['Play at your own pace', 'Your progress is saved. A puzzle you have already done counts, so you never repeat one by accident.'],
      ['Finish the pack', 'Complete every puzzle in a pack to finish it and earn a badge along the way.']
    ] })
  };
  MODES.prompt = MODES.prompts;
  const KIND_ID = { hunt: 'hunt', match: 'match', prompt: 'prompts', prompts: 'prompts', free: 'free', packs: 'packs' };

  /* o.recipe puts a "What makes a good prompt?" link beside the step that mentions the four ingredients (Prompt Pick, on the Daily Challenge's ready screen); it opens the same guide as on the Prompt Pick screen */
  const steps = (kind, o = {}) => { const m = MODES[kind](); return html`<ol class="howto-steps">${m.steps.map(([t, x], i) => html`<li class="c-${m.color}"><span class="step-n" aria-hidden="true">${i + 1}</span><div><h3>${t}</h3><p>${html([x])}${o.recipe && m.recipe === i ? html` <button class="howto-link" type="button" data-action="pl-recipe">${FD.icon('bulb', { size: 16 })}What makes a good prompt?</button>` : ''}</p></div></li>`)}</ol>`; };

  FD.howto = {
    has: (kind) => !!MODES[kind],
    /* the steps on their own, to sit inside a page (the Daily Challenge's ready screen) */
    card(kind) { const m = MODES[kind](); return html`<div class="howto-card"><h2 class="howto-h">${FD.icon(m.icon, { size: 22 })}How ${m.name} works</h2>${steps(kind, { recipe: true })}</div>`; },
    button(kind) { return html`<button class="btn btn-ghost" type="button" data-action="howto" data-kind="${kind}">${FD.icon('info', { size: 20 })}How to play</button>`; },
    dialog(kind) {
      if (!MODES[kind]) return null;
      const m = MODES[kind](), id = KIND_ID[kind];
      FD.store.setHowtoSeen(id);
      const demoKind = { hunt: 'hunt', match: 'match', prompts: 'prompts' }[id]; /* the three game modes have a worked example (js/90-demo.js) */
      return ui.dialog({
        title: `How ${m.name} works`, cls: 'dlg-wide dlg-howto',
        body: html`<div class="howto"><div class="howto-pip" aria-hidden="true">${FD.pip('hello', { size: 96, plain: true })}</div><div class="howto-body"><p class="howto-lede">${m.lede}</p>${steps(kind)}</div></div>`,
        actions: (demoKind && FD.demo ? [{ id: 'demo', label: 'Watch a quick demo', cls: 'btn-ghost' }] : []).concat([{ id: 'ok', label: 'Got it', cls: 'btn-primary' }]),
        onClose: (v) => { if (v === 'demo' && FD.demo) FD.demo.start(demoKind); }
      });
    },
    /* the first time a player opens a mode: Pip explains it, once (tests and screenshots keep it away with ?nowelcome, as they do the welcome) */
    first(kind) {
      const id = KIND_ID[kind];
      if (!id || FD.store.howtoSeen(id) || /[?&]nowelcome\b/.test(location.search) || !FD.store.onboarded()) return;
      setTimeout(() => { if (!document.querySelector('dialog[open]') && !FD.store.howtoSeen(id)) FD.howto.dialog(kind); }, 350);
    }
  };
  ui.actions.howto = (el) => FD.howto.dialog(el.dataset.kind);
})();
