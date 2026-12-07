/* PLAIGROUND · Settings (comfort, accessibility, sound, leaderboard, data) */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, flat, $, $$, attrs } = FD.u;
  const ui = FD.ui;

  const sw = (key, label, desc, on) => html`<label class="switch"><input type="checkbox" role="switch" data-setting="${key}"${attrs({ checked: on })}><span class="track" aria-hidden="true"></span><span class="switch-text"><strong>${label}</strong><small>${desc}</small></span></label>`;
  const radio = (name, value, label, on, desc) => html`<label class="pill-radio"><input type="radio" name="${name}" value="${value}"${attrs({ checked: on })}><span>${label}${desc ? html`<small>${desc}</small>` : ''}</span></label>`;

  FD.views.settings = {
    title: 'Settings',
    render(main) {
      const draw = () => {
        const s = FD.store.settings();
        main.innerHTML = flat(html`<div class="container hub">
          <header class="hub-head"><p class="eyebrow">Make it yours</p><h1>Settings</h1><p class="lede">Comfort, accessibility and profile options</p></header>
          <div class="settings-grid">
            <div class="settings-col">
            ${FD.account.card()}
            <section class="card" aria-labelledby="s-comfort"><h2 id="s-comfort">Comfort &amp; accessibility</h2>
              <fieldset class="field"><legend>Appearance</legend><div class="pill-radios">
                ${radio('theme', 'system', 'Match my device', (s.theme || 'system') === 'system')}${radio('theme', 'light', 'Light', s.theme === 'light')}${radio('theme', 'dark', 'Dark', s.theme === 'dark')}</div></fieldset>
              <fieldset class="field"><legend>Motion &amp; animation</legend><div class="pill-radios">
                ${radio('motion', 'system', 'Match my device', s.motion === 'system')}${radio('motion', 'reduce', 'Reduce motion', s.motion === 'reduce')}${radio('motion', 'full', 'Full motion', s.motion === 'full')}</div></fieldset>
              <fieldset class="field"><legend>Text size</legend><div class="pill-radios">
                ${radio('textScale', '1', 'Standard', +s.textScale === 1)}${radio('textScale', '1.125', 'Large', +s.textScale === 1.125)}${radio('textScale', '1.25', 'Larger', +s.textScale === 1.25)}</div></fieldset>
              ${sw('contrast', 'High contrast', 'Stronger borders and plain navy-on-white colours.', s.contrast)}
              ${sw('colourShift', 'Moving colours', 'Some ranks cause shifting colours throughout the game. Turn off to keep them still.', s.colourShift !== false)}
            </section>
            </div>

            <div class="settings-col">
            <section class="card" aria-labelledby="s-feel"><h2 id="s-feel">Sound &amp; feedback</h2>
              ${sw('sound', 'Sound effects', 'Tiny blips for hints, wins and badges.', s.sound)}
              ${sw('haptics', 'Vibration (phones)', 'A gentle buzz on guesses and wins.', s.haptics)}
              ${sw('confetti', 'Confetti', 'Celebrate wins in Engage Squared colours.', s.confetti)}
            </section>

            <section class="card" aria-labelledby="s-fac"><h2 id="s-fac">Leaderboard</h2>
              ${sw('showOnBoard', 'Show my profile on the leaderboard', 'Turn this off and you won\u2019t appear on any leaderboard, and nobody can open your profile.', s.showOnBoard)}
            </section>

            <section class="card" aria-labelledby="s-data"><h2 id="s-data">Your data</h2>
              <p class="muted">Back up your progress to move it to another device, or erase it to start fresh.</p>
              <div class="btn-row">
                <button class="btn btn-ghost" type="button" data-action="data-export">${FD.icon('download', { size: 20 })}Export backup</button>
                <label class="btn btn-ghost" for="import-file">${FD.icon('upload', { size: 20 })}Import backup</label><input id="import-file" class="sr-only" type="file" accept="application/json,.json">
              </div>
              <div class="btn-row">
                <button class="btn btn-danger-ghost" type="button" data-action="data-erase">${FD.icon('trash', { size: 20 })}Erase my data</button>
              </div></section>
            </div>
          </div></div>`);
        bind();
      };
      function bind() {
        $$('[data-setting]', main).forEach((el) => el.addEventListener('change', () => { FD.store.setSetting(el.dataset.setting, el.checked); if (el.dataset.setting === 'sound' && el.checked) FD.fx.play('hint'); }));
        $$('input[name="theme"]', main).forEach((el) => el.addEventListener('change', () => { FD.store.setSetting('theme', el.value); if (el.value === 'dark') ui.celebrate({ newBadges: FD.store.bump('darkMode') }); }));
        $$('input[name="motion"]', main).forEach((el) => el.addEventListener('change', () => FD.store.setSetting('motion', el.value)));
        $$('input[name="textScale"]', main).forEach((el) => el.addEventListener('change', () => FD.store.setSetting('textScale', +el.value)));
        $('#import-file', main).addEventListener('change', (e) => {
          const file = e.target.files[0]; if (!file) return;
          const r = new FileReader();
          r.onload = () => { const res = FD.store.importJSON(String(r.result)); ui.toast(res.ok ? 'Backup imported' : res.error, { icon: res.ok ? 'check' : 'x' }); if (res.ok) draw(); };
          r.readAsText(file);
        });
      }
      ui.actions['data-export'] = () => { FD.u.download(FD.store.exportJSON(), 'plaiground-backup.json', 'application/json'); ui.toast('Backup downloaded', { icon: 'check' }); };
      ui.actions['data-erase'] = async () => { if (await ui.confirm('Erase your data?', 'This removes your progress, stats, badges and settings from this device. It can\u2019t be undone (unless you exported a backup).', 'Erase my data', true)) { FD.store.resetAll(); ui.toast('Your data has been erased', { icon: 'check' }); ui.render(); } };
      draw();
    }
  };
})();
