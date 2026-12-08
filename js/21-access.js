/* PLAIGROUND - what the player can use at work: FD.access.
   A short list of capabilities (OPTIONS) the player ticks once (in the first Knowledge Check-in) and can change any time (the "What I can use" button on the Feature Library).
   A feature in data/features.json can carry `needs`: the id of ONE option it depends on (no `needs` = always available). Unticking an option hides every feature that needs it from
   everything the learning game offers: FD.access.apply() derives the working lists from the full ones, centrally, so the screens do not each have to know:
     FD.lib.allFeatures / allPathways / allStages   the full lists (FD.lib.byId and FD.lib.pathById always hold everything, for old saves, Brush Up and history)
     FD.lib.features / pathways / stages            only what the player can use
     FD.scenarios.allScenarios / FD.prompts.allScenarios and .scenarios   the same, for the Scenario Match and Prompt Pick questions (their .byId holds everything)
   The Daily Challenge is not affected (everyone gets the same puzzle): js/60-daily.js reads the full lists.
   Saved on the profile as access: { ids: [ticked option ids], at: when, by: where it was set } (null until the player has chosen: until then everything is available).
   tools/build.ps1 reads the ids between the ACCESS markers below to check every `needs`, so keep them on lines that start with { id: '...'. */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, attrs } = FD.u;

  /* ACCESS:START */
  const OPTIONS = [
    { id: 'm365', label: 'Copilot in Microsoft 365 apps', desc: 'Copilot inside Word, Excel, PowerPoint, Outlook and Teams. It needs a Microsoft 365 Copilot licence.' },
    { id: 'agents', label: 'Ready-made agents', desc: 'Agents from Microsoft that you can use or add, such as Researcher, Analyst, Facilitator and the Agent Store.' },
    { id: 'builder', label: 'Agent Builder', desc: 'Build a simple agent of your own by describing it in chat.' },
    { id: 'cowork', label: 'Copilot Cowork', desc: 'Hand a multi-step piece of work to Copilot and let it plan and carry it out across your apps.' },
    { id: 'autopilot', label: 'Autopilot', desc: 'A named digital teammate that keeps working on tasks for you in the background.' },
    { id: 'studio', label: 'Copilot Studio and extensibility', desc: 'Copilot Studio, plus connectors, MCP, agent flows, the developer tools and everything else for building and connecting agents.' }
  ];
  /* ACCESS:END */
  const IDS = OPTIONS.map((o) => o.id);
  const ALL = new Set(IDS);

  /* Which Knowledge Check-in experience groups (see `assessment.exp` in js/05-config.js) imply which options. Ticking a group only suggests: the player still sees and can change the list. */
  const SUGGEST = {
    chat: [], none: [],
    comms: ['m365'], docs: ['m365'],
    researcher: ['m365', 'agents'],
    cowork: ['cowork', 'agents'],
    'agent-builder': ['builder', 'studio'],
    extend: ['studio'],
    word: ['m365'], excel: ['m365'], powerpoint: ['m365'], 'teams-meet': ['m365']
  };

  const A = (FD.access = { OPTIONS, IDS });

  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const lib = () => FD.lib || {};
  const everyFeature = () => lib().allFeatures || lib().features || [];
  const okFor = (f, set) => !f.needs || !ALL.has(f.needs) || set.has(f.needs);

  /* what the player saved (a clean { ids, at, by }) or null when they have never chosen */
  function raw() {
    try {
      const p = FD.store && FD.store.state ? FD.store.profile() : null;
      return p && p.access && Array.isArray(p.access.ids) ? p.access : null;
    } catch (e) { return null; }
  }
  let memoObj = null, memoSet = null;
  function ticked() {
    const a = raw();
    if (!a) return ALL;
    if (a !== memoObj) { memoObj = a; memoSet = new Set(a.ids.filter((id) => ALL.has(id))); }
    return memoSet;
  }

  A.isSet = () => !!raw();
  A.get = () => { const s = ticked(); return IDS.filter((id) => s.has(id)); };
  A.label = (id) => { const o = OPTIONS.find((x) => x.id === id); return o ? o.label : ''; };
  A.needsOf = (featureId) => { const f = own(lib().byId || {}, featureId) ? lib().byId[featureId] : null; return f && f.needs && ALL.has(f.needs) ? f.needs : ''; };
  /* a feature (its id, or the feature itself) is available when it needs nothing or the player ticked what it needs. A feature that is not in the library is not. */
  A.featureOk = (x) => {
    const f = x && typeof x === 'object' ? x : (own(lib().byId || {}, x) ? lib().byId[x] : null);
    return !!f && okFor(f, ticked());
  };
  /* a pathway is available while it has at least one feature the player can use (a pathway with no features at all is never switched off) */
  A.pathwayOk = (pathwayId) => {
    const mine = everyFeature().filter((f) => f.pathway === pathwayId), set = ticked();
    return !mine.length || mine.some((f) => okFor(f, set));
  };
  A.hiddenFeatures = () => { const set = ticked(); return everyFeature().filter((f) => !okFor(f, set)); };
  A.hiddenCount = () => A.hiddenFeatures().length;
  A.hiddenPathways = () => (lib().allPathways || lib().pathways || []).filter((p) => !A.pathwayOk(p.id));
  /* how many features would be hidden if only these options were ticked (for the dialog's live count) */
  A.countHidden = (ids) => { const set = new Set((Array.isArray(ids) ? ids : []).filter((id) => ALL.has(id))); return everyFeature().filter((f) => !okFor(f, set)).length; };
  /* the options that ticking these Knowledge Check-in experience groups implies (in the order of OPTIONS), for pre-ticking the question */
  A.suggest = (groupIds) => {
    const out = new Set();
    (Array.isArray(groupIds) ? groupIds : []).forEach((g) => { if (typeof g === 'string' && own(SUGGEST, g)) SUGGEST[g].forEach((id) => out.add(id)); });
    return IDS.filter((id) => out.has(id));
  };
  /* a saved record read back from storage or a backup: only real option ids survive, and nothing it does not understand can throw */
  A.clean = (v) => {
    if (!v || typeof v !== 'object' || Array.isArray(v) || !Array.isArray(v.ids)) return null;
    const have = new Set(v.ids.filter((x) => typeof x === 'string'));
    return { ids: IDS.filter((id) => have.has(id)), at: Math.max(0, Math.round(Number(v.at) || 0)), by: typeof v.by === 'string' && /^[a-z0-9-]{1,24}$/.test(v.by) ? v.by : '' };
  };
  /* the features a Feature Hunt guess can name: what the player can use, plus the answer itself (a saved game's, or the Daily Challenge, which ignores access and so lets any feature be guessed) */
  A.guessPool = (game) => {
    const L = lib(), all = L.allFeatures || L.features || [];
    if (game && game.mode === 'daily') return all;
    const a = game && game.f;
    return a && !(L.features || []).includes(a) ? (L.features || []).concat([a]) : (L.features || []);
  };

  /* ---------- applying it: derive the working lists from the full ones ---------- */
  let sig = '', hooked = false;
  function engines() { return [FD.scenarios, FD.prompts].filter((e) => e && Array.isArray(e.scenarios)); }
  function apply() {
    const L = lib();
    if (!L.byId || !Array.isArray(L.features)) return;
    if (!L.allFeatures) L.allFeatures = L.features;
    if (!L.allPathways) L.allPathways = L.pathways || [];
    if (!L.allStages) L.allStages = L.stages || [];
    const set = ticked(), all = L.allFeatures, ok = all.filter((f) => okFor(f, set));
    L.features = ok.length === all.length ? all : ok;
    L.hidden = all.length - ok.length;
    const pwOk = (p) => { const mine = all.filter((f) => f.pathway === p.id); return !mine.length || mine.some((f) => okFor(f, set)); };
    L.pathways = L.allPathways.filter(pwOk);
    L.stages = L.allStages.filter(pwOk);
    /* the questions: a list of mine is marked, so a list the scenario file has just loaded (a full one) is told apart from it */
    const shown = new Set(ok.map((f) => f.id));
    engines().forEach((e) => {
      const full = e.scenarios.__access ? e.allScenarios : e.scenarios;
      e.allScenarios = full;
      const sub = full.filter((s) => !s.feature || !own(L.byId, s.feature) || shown.has(s.feature));
      if (sub.length === full.length) e.scenarios = full;
      else { Object.defineProperty(sub, '__access', { value: true }); e.scenarios = sub; }
      if (e.fit) e.fit(); /* the wrong options of a Scenario Match question follow what the player can use */
    });
    /* a feature the player cannot use may have been passed over when the Scenario Match file loaded and filled in the example scenarios: it gets them now, for when it comes back */
    if (FD.scenarios && FD.scenarios.allScenarios && L.hidden) {
      all.forEach((f) => {
        if (shown.has(f.id)) return;
        const mine = FD.scenarios.allScenarios.filter((s) => s.feature === f.id);
        if (mine.length) f.useCases = mine.map((s) => ({ id: s.id, title: s.title, text: s.text, need: s.need }));
      });
    }
    sig = A.get().join(',');
    if (!hooked && FD.store && FD.store.on) {
      hooked = true;
      /* the profile can change under us (a backup restored, the data deleted, another player): the lists follow it */
      FD.store.on(() => { if (A.get().join(',') !== sig) { apply(); fire('profile'); } });
    }
    return { hidden: L.hidden, features: L.features.length, pathways: L.pathways.length };
  }
  A.apply = apply;

  function fire(source) {
    try { document.dispatchEvent(new CustomEvent('fd:access', { detail: { ids: A.get(), hidden: A.hiddenCount(), source } })); } catch (e) { /* no document */ }
  }

  /* save the player's choice, apply it everywhere, and tell the open screens (the `fd:access` event on document) */
  A.set = (ids, source) => {
    const list = IDS.filter((id) => (Array.isArray(ids) ? ids : []).includes(id));
    const by = typeof source === 'string' && /^[a-z0-9-]{1,24}$/.test(source) ? source : '';
    try {
      const p = FD.store.profile();
      p.access = { ids: list, at: Date.now(), by };
      if (FD.store.saveNow) FD.store.saveNow();
      if (FD.store.emit) FD.store.emit();
    } catch (e) { /* nothing to save to yet */ }
    apply();
    fire(by || 'set');
    return A.get();
  };

  /* ---------- the "What can you use at work?" dialog ---------- */
  const hiddenWords = (n) => (n ? `${n} ${n === 1 ? 'feature is' : 'features are'} hidden with these choices.` : 'Nothing is hidden. You can use every feature.');
  A.openDialog = (opts = {}) => {
    const ui = FD.ui;
    if (!ui || !ui.dialog) return null;
    const start = Array.isArray(opts.ids) ? opts.ids : A.get(), draft = new Set(IDS.filter((id) => start.includes(id)));
    const row = (o) => html`<li><label class="acc-opt"><input type="checkbox" name="acc" value="${o.id}"${attrs({ checked: draft.has(o.id) })}><span class="acc-txt"><strong>${o.label}</strong><small>${o.desc}</small></span></label></li>`;
    let saved = false;
    const d = ui.dialog({
      title: 'What can you use at work?', cls: 'dlg-access',
      body: html`<p class="muted">Anything you can\u2019t use is hidden from your games and your progress. You can change this whenever your access changes.</p>
        <button class="btn btn-ghost btn-sm acc-all" type="button" id="acc-all">${FD.icon('check', { size: 16 })}Not sure? Show me everything</button>
        <fieldset class="acc-set"><legend class="sr-only">What you can use at work. Tick everything you can use.</legend>
          <ul class="acc-list">${OPTIONS.map(row)}</ul></fieldset>
        <p class="acc-note" id="acc-note" role="status" aria-live="polite">${        hiddenWords(A.countHidden([...draft]))}</p>`,
      actions: [{ id: 'cancel', label: 'Cancel' }, { id: 'save', label: 'Save', cls: 'btn-primary' }],
      onClose: (v) => {
        if (v === 'save') {
          saved = true;
          const ids = A.set([...draft], opts.source || 'library'), n = A.hiddenCount();
          const msg = n ? `Saved. ${n} ${n === 1 ? 'feature is' : 'features are'} hidden.` : 'Saved. Every feature is available.';
          if (ui.toast) ui.toast(msg, { icon: 'check' });
          FD.u.announce(msg);
          if (typeof opts.onSave === 'function') opts.onSave(ids);
        }
        if (typeof opts.onClose === 'function') opts.onClose(saved);
      }
    });
    const note = d.querySelector('#acc-note');
    const say = () => { note.textContent = hiddenWords(A.countHidden([...draft])); };
    d.querySelector('.acc-list').addEventListener('change', (e) => {
      const el = e.target;
      if (!el || el.name !== 'acc') return;
      if (el.checked) draft.add(el.value); else draft.delete(el.value);
      say();
    });
    d.querySelector('#acc-all').addEventListener('click', () => {
      IDS.forEach((id) => draft.add(id));
      d.querySelectorAll('input[name="acc"]').forEach((el) => { el.checked = true; });
      note.textContent = 'Everything is ticked. ' + hiddenWords(0);
      const first = d.querySelector('input[name="acc"]'); if (first) first.focus();
    });
    const first = d.querySelector('input[name="acc"]');
    if (first) first.focus();
    return d;
  };
})();
