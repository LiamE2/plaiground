/* PLAIGROUND · feature library loader, schema normaliser (every feature sits in one learning pathway) and pack handling
   The library lives in data/features.json (see README for the schema). */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { slug, hash } = FD.u;

  const BRAND_KEYS = ['blue', 'red', 'purple', 'orange', 'green', 'yellow', 'pink', 'navy'];

  const lib = (FD.lib = {
    ready: false, features: [], byId: {}, pathways: [], pathById: {}, stages: [], themes: [],
    /* the full lists: features, pathways and stages hold only what the player can use (see js/21-access.js); byId and pathById always hold everything */
    allFeatures: [], allPathways: [], allStages: []
  });

  const str = (v) => (v == null ? '' : String(v).trim());
  const strList = (v) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
  /* only plain https links are ever rendered as hrefs (blocks javascript: and data: URLs from imported packs) */
  const safeLink = (v) => { const s = str(v); return /^https:\/\/[^\s"'<>\\]+$/i.test(s) ? s : ''; };

  /* ---------- hint helpers: authors give 3-5 hints, the game pads to a full ladder of 5 ---------- */
  function buildHints(f) {
    const max = FD.config.maxAttempts;
    const hints = f.hints.slice(0, max);
    const words = f.name.split(/\s+/).filter(Boolean);
    const fillers = [
      `It is part of the "${(lib.pathById[f.pathway] || {}).name || 'Copilot'}" learning pathway.`,
      `Its name is ${words.length} word${words.length === 1 ? '' : 's'} long.`,
      `It starts with "${f.name.charAt(0).toUpperCase()}".`,
      `The last word of its name starts with "${words[words.length - 1].charAt(0).toUpperCase()}".`
    ];
    let i = 0;
    while (hints.length < max && i < fillers.length) hints.push(fillers[i++]);
    return hints;
  }

  /* name "shape" for the progressive reveal: the blank tiles appear at hint 4, the first letters at hint 5 */
  function nameShape(name) {
    return name.split(/\s+/).filter(Boolean).map((w) => Array.from(w).map((c) => ({ c, alnum: /[\p{L}\p{N}]/u.test(c) })));
  }
  FD.hints = {
    build: buildHints,
    shape: nameShape,
    /* what the "extras" panel reveals at a given number of visible hints */
    level: (n) => ({ pathway: n >= 3, shape: n >= 4, first: n >= 5 })
  };

  /* ---------- normalise one feature ---------- */
  function normFeature(f) {
    const name = str(f.name);
    const base = slug(name) || 'feature';
    const id = str(f.id) || base;
    /* the main library's example scenarios live in data/scenarios.json (Scenario Match fills this in when it loads);
       a community pack may still bring a few of its own here */
    const useCases = (Array.isArray(f.useCases) ? f.useCases : [])
      .map((u) => (typeof u === 'string' ? { title: '', text: str(u) } : { title: str(u && u.title), text: str(u && u.text) }))
      .filter((u) => u.text);
    const out = {
      id, name,
      aliases: Array.from(new Set(strList(f.aliases))),
      pathway: str(f.pathway),
      tags: strList(f.tags).map((t) => t.toLowerCase()),
      hints: strList(f.hints),
      description: str(f.description),
      why: str(f.why),
      useCases,
      prompt: str(f.prompt),
      learnMore: safeLink(f.learnMore),
      learnLabel: str(f.learnLabel) || 'Read more on Microsoft Learn',
      needs: str(f.needs).toLowerCase(), /* the one thing the player must be able to use for this feature to be on offer (an id in FD.access.OPTIONS), or nothing */
      introduced: str(f.introduced),
      months: Array.from(new Set(strList(f.months).filter((m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m)))).sort(),
      related: strList(f.related),
      daily: f.daily !== false
    };
    return out;
  }

  /* ---------- build the live library from raw JSON ---------- */
  function build(raw) {
    /* a monthly spotlight with no "year" belongs to the year the library was last updated */
    const themeYear = Number((/^(\d{4})/.exec(raw.updated || '') || [])[1]) || new Date().getFullYear();
    const features = (raw.features || []).map((f) => normFeature(f));

    const seen = new Set();
    lib.features = features.filter((f) => { if (seen.has(f.id)) return false; seen.add(f.id); return true; });
    lib.allFeatures = lib.features;
    lib.byId = Object.fromEntries(lib.features.map((f) => [f.id, f]));
    lib.themes = (raw.themes || []).map((t) => ({ ...t, month: Math.min(12, Math.max(1, Math.round(Number(t.month)) || 1)), year: Math.round(Number(t.year)) || themeYear }));

    /* learning pathways: the stages of the progression (in order) and the optional ones that sit beside it (an IT and admin pathway, switched on by the player's role).
       A feature with no valid pathway goes in the first one, so nothing is ever lost. */
    const pws = (raw.pathways || []).map((p, i) => ({ blurb: '', icon: 'sparkle', color: 'blue', optional: false, ...p, stage: p.optional ? null : (Number.isInteger(p.stage) ? p.stage : i) }));
    if (!pws.length) pws.push({ id: 'foundations', name: 'Copilot', blurb: '', icon: 'sparkle', color: 'blue', optional: false, stage: 0 });
    pws.sort((a, b) => (a.optional ? 1 : 0) - (b.optional ? 1 : 0) || (a.stage || 0) - (b.stage || 0));
    lib.pathways = pws;
    lib.pathById = Object.fromEntries(pws.map((p) => [p.id, p]));
    lib.stages = pws.filter((p) => !p.optional);
    lib.allPathways = lib.pathways;
    lib.allStages = lib.stages;
    lib.features.forEach((f) => { if (!lib.pathById[f.pathway]) f.pathway = lib.stages[0].id; });
    lib.ready = true;
    if (FD.access && FD.access.apply) FD.access.apply(); /* what the player cannot use is taken out of features, pathways and stages */
  }

  /* ---------- loading: embedded data -> fetch JSON -> script mirror (file:// fallback) ---------- */
  function injectScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src));
      document.head.appendChild(s);
    });
  }
  /* The five data files are all asked for at the same moment (the page head preloads them too), as soon as this script runs, so the game never waits for one after another.
     take(name) hands over what was asked for (the parsed JSON, or null when it cannot be read: a folder opened straight from disk then falls back to the script mirror, data/<name>.js);
     it can be taken once, and asking again fetches the file anew. The browser's own cache rules decide what is sent, so the preload from the page head is used as it is. */
  const FILES = { features: 'FD_DATA', scenarios: 'FD_SCENARIOS', prompts: 'FD_PROMPTS', daily: 'FD_DAILY', changelog: 'FD_CHANGELOG' };
  const asked = {};
  const ask = (name) => (asked[name] = window[FILES[name]] ? Promise.resolve(window[FILES[name]]) : fetch('data/' + name + '.json').then((r) => (r.ok ? r.json() : null)).catch(() => null));
  const take = (name) => { const p = asked[name] || ask(name); delete asked[name]; return p; };
  Object.keys(FILES).forEach(ask);

  async function load() {
    if (window.FD_DATA) return window.FD_DATA;
    const raw = await take('features');
    if (raw) return raw;
    await injectScript('data/features.js');
    if (window.FD_DATA) return window.FD_DATA;
    throw new Error('Could not load data/features.json');
  }

  /* ---------- query helpers ---------- */
  const pathMeta = (id) => lib.pathById[id] || { id, name: 'Copilot', color: 'blue', icon: 'sparkle', blurb: '' };
  const pathColor = (id) => pathMeta(id).color;
  function pool(o = {}) {
    return lib.features.filter((f) => {
      if (!FD.u.selHas(o.pathway, f.pathway)) return false; /* a pathway id, or a list of them (none ticked means any) */
      if (o.tag && !f.tags.includes(o.tag)) return false;
      if (o.exclude && o.exclude.includes(f.id)) return false;
      return true;
    });
  }
  /* a choice of learning pathways that can be trusted: the ids ticked, in pathway order. A list that has every pathway, an older save's 'all' or nothing means any, which is an empty list */
  const cleanPathways = (v) => {
    const want = FD.u.selList(v), list = lib.pathways.map((p) => p.id).filter((id) => want.includes(id));
    return list.length >= lib.pathways.length ? [] : list;
  };
  /* the features of a monthly spotlight: the NEW features of its month. A theme with a `features` list of feature ids takes exactly those (an empty list is a month with no new feature); a theme with a tag (and a plain tag string, for older
     callers) takes the features that carry that tag; any other takes the features that launched in that theme's month (the "YYYY-MM" in a feature's `introduced`). The questions that come from an update are the theme's `scenarios`. */
  const themeFeatures = (theme) => {
    if (typeof theme === 'string') return lib.features.filter((f) => f.tags.includes(theme));
    if (!theme) return [];
    if (Array.isArray(theme.features)) return lib.features.filter((f) => theme.features.includes(f.id)); /* a theme can name its features itself */
    if (theme.tag) return lib.features.filter((f) => f.tags.includes(theme.tag));
    const key = theme.year + '-' + String(theme.month).padStart(2, '0');
    return lib.features.filter((f) => f.introduced === key);
  };

  FD.data = { load, take, build, normFeature, pool, cleanPathways, themeFeatures, pathMeta, pathColor, BRAND_KEYS };
})();