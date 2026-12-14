/* PLAIGROUND · your own profile, a page (#/profile) that opens from the profile menu in the top bar. It is the stats page and the profile in one: a blue bar with your icon (click it to
   change your picture: your initials, a ready-made avatar you have won, or a photo of your own), your name (click the pen to change it), your rank and XP, and a See public profile button;
   then your key numbers, the Daily Challenge calendar and the road to Copilot Champion (js/96-view-stats.js) and
   your achievement badges. A photo is cropped to a small square and kept on this device only (it is never sent to a shared leaderboard). */(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});
  const { html, flat, attrs, announce } = FD.u;
  const ui = FD.ui;

  const PHOTO_SIDE = 160, PHOTO_FILE_MAX = 8 * 1024 * 1024, PHOTO_CHARS = 60000;
  /* a chosen file becomes a small square JPEG (a data address under 60,000 characters). The promise gives that, or fails with a word: 'type', 'big' or 'read'. */
  function readPhoto(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\/(?:png|jpe?g|webp|gif|bmp)$/i.test(file.type)) { reject(new Error('type')); return; }
      if (file.size > PHOTO_FILE_MAX) { reject(new Error('big')); return; }
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        try {
          const w = img.naturalWidth, h = img.naturalHeight, side = Math.min(w, h);
          if (!side) throw new Error('read');
          const c = document.createElement('canvas'); c.width = c.height = PHOTO_SIDE;
          const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, PHOTO_SIDE, PHOTO_SIDE);
          g.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, PHOTO_SIDE, PHOTO_SIDE);
          let data = c.toDataURL('image/jpeg', 0.82);
          if (data.length > PHOTO_CHARS) data = c.toDataURL('image/jpeg', 0.6);
          URL.revokeObjectURL(url);
          if (data.length > PHOTO_CHARS || !FD.cleanPic({ kind: 'photo', data })) reject(new Error('big')); else resolve(data);
        } catch (e) { URL.revokeObjectURL(url); reject(new Error('read')); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('read')); };
      img.src = url;
    });
  }
  ui.readPhoto = readPhoto;
  const PHOTO_WORDS = { type: 'That file isn\u2019t a picture I can use. Try a PNG, JPEG or WebP.', big: 'That picture is too big. Try a smaller one.', read: 'I couldn\u2019t read that picture. Try another one.' };

  const badgeName = (id) => { const b = FD.badges.all(FD.lib).find((x) => x.id === id); return b ? b.name : ''; };

  /* ---------- pausing the Daily streak (a holiday, leave): a slim card on the profile ----------
     One short line and one button (the explaining is in the dialog Pause my streak opens). Choose the dates, and those weekdays neither break the streak nor add to it. A week of cooling off follows a pause, and
     while it lasts the button is greyed out and says when a pause can start again. See FD.store.pauseState for the rules. */
  const dayText = (k) => FD.u.fmtDateLong(k);
  function pauseCard() {
    const S = FD.store, st = S.pauseState();
    const text = {
      none: 'Keep your streak safe while you\u2019re away.',
      scheduled: html`From <strong>${dayText(st.start)}</strong> to <strong>${dayText(st.end)}</strong>.`,
      active: html`Until <strong>${dayText(st.end)}</strong>.`,
      cooling: html`You\u2019re in the cooling off period. Pause again from <strong>${dayText(st.canStart)}</strong>.`
    }[st.kind];
    const buttons = st.kind === 'scheduled' ? html`<button class="btn btn-ghost btn-sm" type="button" data-action="pause-cancel" id="pause-cancel">${FD.icon('x', { size: 16 })}Cancel the pause</button>`
      : st.kind === 'active' ? html`<button class="btn btn-ghost btn-sm" type="button" data-action="pause-extend" id="pause-extend">${FD.icon('calendar', { size: 16 })}Make it longer</button><button class="btn btn-ghost btn-sm" type="button" data-action="pause-stop" id="pause-stop">${FD.icon('play', { size: 16 })}Stop the pause</button>`
        : st.kind === 'cooling' ? html`<button class="btn btn-primary btn-sm" type="button" id="pause-open" aria-disabled="true" aria-describedby="pause-text">${FD.icon('snow', { size: 16 })}Pause my streak</button>`
          : html`<button class="btn btn-primary btn-sm" type="button" data-action="pause-open" id="pause-open">${FD.icon('snow', { size: 16 })}Pause my streak</button>`;
    return html`<section class="card pause-card c-blue is-${st.kind}" id="pause-card" aria-labelledby="pause-h">
      <span class="pause-ic" aria-hidden="true">${FD.icon('snow', { size: 22 })}</span>
      <div class="pause-body"><h2 id="pause-h">${st.kind === 'active' ? 'Your streak is paused' : st.kind === 'scheduled' ? 'A pause is set' : 'Pause your streak'}</h2><p id="pause-text">${text}</p></div>
      <div class="pause-actions">${buttons}</div>
    </section>`;
  }  const PAUSE_WORDS = {
    dates: 'Choose a first day and a last day, with the last day on or after the first.',
    past: 'The first day can\u2019t be before today.',
    long: 'A pause can last up to a year.',
    busy: 'You already have a pause set.'
  };
  /* the pause dialogs: a form inside, so a mistake is said in the dialog and nothing is lost (the buttons along the bottom only close it) */
  function pauseDialog(kind) {
    const S = FD.store, st = S.pauseState(), today = FD.u.dateKey(), { addDays } = FD.u;
    const extend = kind === 'extend', min = extend ? addDays(st.end, 1) : st.canStart;
    const d = ui.dialog({
      title: extend ? 'Make your pause longer' : 'Pause your streak', cls: 'dlg-pause',
      body: html`<form id="pause-form" novalidate>
        ${extend ? html`<p>Your pause runs until <strong>${dayText(st.end)}</strong>. Choose a later last day, and the week of cooling off moves back with it.</p>`
          : html`<p>Choose the first and last day you\u2019ll be away. Those weekdays won\u2019t break your streak or add to it, and weekends never do.</p>
        <ul class="pause-notes">
          <li>You can cancel before it starts, with no cooling off.</li>
          <li>A week of cooling off follows every pause, so you can\u2019t pause again straight away.</li>
          <li>You can make a pause longer, or stop it early (the cooling off then starts from that day).</li>
        </ul>`}
        ${extend ? '' : html`<div class="field"><label for="pause-start">First day away</label><input class="input" id="pause-start" type="date" min="${min}" value="${min}" required></div>`}
        <div class="field"><label for="pause-end">${extend ? 'New last day' : 'Last day away'}</label><input class="input" id="pause-end" type="date" min="${min}" value="${extend ? min : ''}" required></div>
        <p class="kt-msg" id="pause-msg" role="alert"></p>
        <div class="btn-row"><button class="btn btn-primary" type="submit" id="pause-go">${FD.icon(extend ? 'calendar' : 'snow', { size: 18 })}${extend ? 'Make it longer' : 'Pause my streak'}</button></div>
      </form>`,
      actions: [{ id: 'cancel', label: 'Cancel' }]
    });
    const f = d.querySelector('#pause-form'), msg = d.querySelector('#pause-msg');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const end = f.querySelector('#pause-end').value, start = extend ? '' : f.querySelector('#pause-start').value;
      const r = extend ? S.extendPause(end, today) : S.pauseStreak(start, end, today);
      if (r.error) { msg.textContent = r.error === 'cool' ? `You can start a new pause from ${dayText(r.canStart)}: a week of cooling off follows every pause.` : PAUSE_WORDS[r.error] || PAUSE_WORDS.dates; return; }
      S.saveNow(); d.dismiss();
      ui.toast(extend ? 'Your pause is longer' : 'Your streak is paused', { icon: 'check' }); announce(extend ? 'Pause made longer' : 'Streak paused');
      await ui.render(); const b = document.getElementById(extend ? 'pause-extend' : 'pause-cancel'); if (b) b.focus({ preventScroll: true });
    });
    const first = f.querySelector('input'); if (first) first.focus();
    return d;
  }
  ui.actions['pause-open'] = () => pauseDialog('new');
  ui.actions['pause-extend'] = () => pauseDialog('extend');
  ui.actions['pause-cancel'] = async () => {
    if (FD.store.cancelPause().error) return;
    FD.store.saveNow(); ui.toast('Pause cancelled', { icon: 'check' }); announce('Pause cancelled');
    await ui.render(); const b = document.getElementById('pause-open'); if (b) b.focus({ preventScroll: true });
  };
  ui.actions['pause-stop'] = async () => {
    const again = FD.u.addDays(FD.u.dateKey(), 7);
    if (!(await ui.confirm('Stop your pause?', `Your streak is live again from today, so take on today\u2019s Daily Challenge to keep it going. A week of cooling off starts today, so you can pause again from ${dayText(again)}.`, 'Stop the pause'))) return;
    if (FD.store.stopPause().error) return;
    FD.store.saveNow(); ui.toast('Pause stopped', { icon: 'check' }); announce('Pause stopped');
    await ui.render(); const b = document.getElementById('pause-open'); if (b) b.focus({ preventScroll: true });
  };

  FD.views.profile = {
    title: 'Your profile',
    render(main) {
      const me = FD.board.me(); if (!me) { ui.go('/'); return; }
      const S = FD.store, signedIn = !!S.profile().account, p = S.profile();
      FD.statsUI.reset();

      /* the blue bar: your icon (a button that opens the picture chooser), your name (with a pen to change it), your rank, and a way to see how others see you */
      const bar = (editing) => {
        const pr = S.profile(), rk = FD.scoring.rank(pr.xp);
        const nameRow = editing
          ? html`<form class="pf-name-form" id="pf-name-form" novalidate><label class="sr-only" for="pf-name-in">Your name</label><input class="input" id="pf-name-in" type="text" maxlength="24" autocomplete="nickname" value="${pr.name}" aria-describedby="pf-name-msg"><button class="btn btn-accent btn-sm" type="submit">Save</button><button class="btn btn-outline-light btn-sm" type="button" id="pf-name-cancel">Cancel</button></form><p class="pf-name-msg" id="pf-name-msg" role="status" aria-live="polite">Up to 24 characters.</p>`
          : html`<div class="pf-name-row"><h2 class="pf-name" id="pf-name">${pr.name}</h2>${signedIn ? '' : html`<button class="pf-pen" type="button" id="pf-pen" aria-label="Edit your name" title="Edit your name">${FD.icon('pencil', { size: 18 })}</button>`}</div>`;
        return html`<button class="pf-avatar-btn" type="button" id="pf-avatar-btn" aria-label="Change your picture" title="Change your picture"><span class="pf-icon" id="pf-icon">${FD.avatar(pr.name, pr.color, 104, rk.rank.id, pr.avatar)}</span><span class="pf-avatar-edit" aria-hidden="true">${FD.icon('pencil', { size: 16 })}</span></button>
          <div class="sh-main">${FD.account.tag() ? html`<p class="eyebrow">${FD.account.tag()}</p>` : ''}${nameRow}
            <p class="sh-rank"><strong id="pf-rank">${rk.rank.name}</strong><span>${pr.xp} XP${rk.next ? ` \u00B7 ${rk.toNext} XP to ${rk.next.name}` : ' \u00B7 top rank!'}</span></p>
            ${ui.bar(rk.pct, 'yellow', 'Progress to next rank')}</div>
          <button class="btn btn-outline-light btn-sm pf-public" type="button" id="pf-public">${FD.icon('eye', { size: 16 })}See public profile</button>`;
      };

      main.innerHTML = flat(html`<div class="container hub pf-page">
        <h1 class="sr-only" id="pf-h">Your profile</h1>
        <header class="stats-head card c-blue pf-banner" id="pf-banner" aria-label="You">${bar(false)}</header>
        ${FD.account.note('You\u2019re playing as a guest. Sign in to put your name on the leaderboard.')}
        ${FD.statsUI.numbers(p)}
        ${pauseCard()}
        ${FD.statsUI.columns(p)}
        ${FD.statsUI.badges(p)}
      </div>`);
      FD.statsUI.wire(main);

      const q = (s) => main.querySelector(s), banner = q('#pf-banner');
      /* a saved name or picture shows everywhere at once: the top bar redraws itself, and this page is drawn again (the calendar and the road carry your icon too) */
      const redraw = async (focusId) => { await ui.render(); const el = document.getElementById(focusId); if (el) el.focus({ preventScroll: true }); };

      /* the name: the pen turns it into a box with Save and Cancel (Enter saves, Esc cancels) */
      const editName = () => {
        banner.innerHTML = flat(bar(true));
        const input = q('#pf-name-in'), msg = q('#pf-name-msg');
        input.focus(); input.select();
        const cancel = () => { banner.innerHTML = flat(bar(false)); const pen = q('#pf-pen'); if (pen) pen.focus(); };
        q('#pf-name-cancel').addEventListener('click', cancel);
        input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancel(); } });
        q('#pf-name-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const name = String(input.value || '').replace(/[\u0000-\u001F\u007F<>]/g, '').trim();
          if (!name) { msg.textContent = 'Add a name first, so other players know who you are.'; input.focus(); return; }
          S.updateProfile({ name }); S.saveNow();
          ui.toast('Name saved', { icon: 'check' }); announce('Name saved');
          redraw('pf-pen');
        });
      };

      /* the picture: a popup with your initials, your photo (once you have added one) and the ready-made avatars you have won (the Pip of every rank you have reached, and the icon for a
         badge that carries one). The ones you have not won yet (and could win) are all shown too, greyed out with a lock: hovering over one (or selecting it) says how to unlock it. Nothing is saved until Save picture. */
      const pickPicture = () => {
        const start = FD.cleanPic(S.profile().avatar), draft = { pic: start };
        let photo = start && start.kind === 'photo' ? start.data : null;
        const same = (a, b) => (!a && !b) || (a && b && a.kind === b.kind && (a.kind === 'preset' ? a.id === b.id : a.data === b.data));
        const options = () => {
          const won = FD.avatarUnlocked(S.profile()), cur = FD.cleanPic(S.profile().avatar), pr = S.profile();
          const list = [{ value: 'initial', pic: null, label: 'Your initials' }];
          if (photo) list.push({ value: 'photo', pic: { kind: 'photo', data: photo }, label: 'Your photo' });
          FD.avatarPresets.filter((a) => won.includes(a.id) || (cur && cur.kind === 'preset' && cur.id === a.id)).forEach((a) => list.push({ value: a.id, pic: { kind: 'preset', id: a.id }, label: a.badge ? `${a.label}, from the ${badgeName(a.badge)} badge` : a.label }));
          return html`${list.map((o) => { const on = same(o.pic, draft.pic); return html`<label class="pf-pic${on ? ' is-on' : ''}"><input type="radio" name="pf-pic" value="${o.value}"${attrs({ checked: on })}><span class="pf-pic-face">${FD.avatar(pr.name, pr.color, 64, '', o.pic)}</span><span class="sr-only">${o.label}</span></label>`; })}`;
        };
        /* how a locked picture is won: the rank to reach, or the badge to earn */
        const lockText = (a) => {
          if (a.rank != null) { const r = FD.config.ranks[a.rank]; return `Reach the ${r.name} rank (${r.xp} XP).`; }
          const b = FD.badges.all(FD.lib).find((x) => x.id === a.badge);
          return b ? `Earn the ${b.name} badge: ${b.desc}` : 'Keep playing to unlock this one.';
        };
        const lockedPart = () => {
          const pr = S.profile(), won = FD.avatarUnlocked(pr), cur = FD.cleanPic(pr.avatar);
          /* only pictures this player could win are shown: one whose badge is not in their game (the Spanner, from Maker Mode, for a player who cannot use Copilot Studio) is left out */
          const avail = new Set(FD.badges.all(FD.lib).map((b) => b.id));
          const list = FD.avatarPresets.filter((a) => !won.includes(a.id) && !(cur && cur.kind === 'preset' && cur.id === a.id) && (a.rank != null || avail.has(a.badge)));
          if (!list.length) return '';
          return html`<h3 class="pf-pics-sub" id="pf-locked-h">Still to unlock</h3>
            <div class="pf-pics pf-pics-locked" id="pf-locked" role="group" aria-labelledby="pf-locked-h">${list.map((a, i) => { const tip = lockText(a), said = `${a.label} is locked. ${tip}`; return html`<button class="pf-pic is-locked" type="button" aria-disabled="true" tabindex="${i ? -1 : 0}" title="${said}" aria-label="${said}"><span class="pf-pic-face">${FD.avatar(pr.name, pr.color, 64, '', { kind: 'preset', id: a.id })}</span><span class="pf-lock" aria-hidden="true">${FD.icon('lock', { size: 14 })}</span></button>`; })}</div>
            <p class="field-hint pf-lock-info" id="pf-lock-info" aria-live="polite">Hover over a locked picture, or select it, to see how to unlock it.</p>`;
        };
        const d = ui.dialog({
          title: 'Choose your picture', cls: 'dlg-pics',
          body: html`<p class="muted">More pictures unlock as you rank up and earn badges.</p>
            <fieldset class="pf-pic-set"><legend class="sr-only">Profile picture</legend><div class="pf-pics" id="pf-pics">${options()}</div></fieldset>
            ${lockedPart()}
            <div class="btn-row pf-pic-actions">
              <label class="btn btn-ghost btn-sm pf-upload">${FD.icon('upload', { size: 16 })}<span>Upload a photo</span><input class="sr-only" id="pf-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label>
              <button class="btn btn-ghost btn-sm" type="button" id="pf-remove"${attrs({ hidden: !photo })}>${FD.icon('trash', { size: 16 })}Remove my photo</button>
            </div>
            <p class="field-hint" id="pf-pic-msg" role="status" aria-live="polite"></p>`,
          actions: [{ id: 'cancel', label: 'Cancel' }, { id: 'save', label: 'Save picture', cls: 'btn-primary' }],
          onClose: (v) => {
            if (v !== 'save') { const b = document.getElementById('pf-avatar-btn'); if (b) b.focus({ preventScroll: true }); return; }
            const changed = !same(draft.pic, start);
            S.updateProfile({ avatar: draft.pic }); S.saveNow();
            ui.toast('Picture saved', { icon: 'check' }); announce('Picture saved');
            redraw('pf-avatar-btn');
            if (changed) ui.celebrate({ newBadges: S.bump('pictureChanges') });
          }
        });
        const dq = (s) => d.querySelector(s), say = (text) => { dq('#pf-pic-msg').textContent = text; };
        const drawOptions = () => { dq('#pf-pics').innerHTML = flat(options()); dq('#pf-remove').hidden = !photo; };
        /* the locked pictures: pointing at one, selecting it or moving onto it says how to unlock it (the arrow keys move between them, so they are one stop for the Tab key) */
        const lk = dq('#pf-locked'), lkInfo = dq('#pf-lock-info');
        if (lk) {
          const items = () => Array.from(lk.querySelectorAll('.pf-pic'));
          const tell = (e) => { const b = e.target.closest && e.target.closest('.pf-pic'); if (b) lkInfo.textContent = b.getAttribute('title'); };
          lk.addEventListener('mouseover', tell); lk.addEventListener('focusin', tell); lk.addEventListener('click', tell);
          lk.addEventListener('keydown', (e) => {
            const all = items(), at = all.indexOf(document.activeElement);
            const to = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? Math.min(all.length - 1, at + 1) : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? Math.max(0, at - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : -1;
            if (at < 0 || to < 0) return;
            e.preventDefault(); all.forEach((b, i) => { b.tabIndex = i === to ? 0 : -1; }); all[to].focus();
          });
        }
        dq('#pf-pics').addEventListener('change', (e) => {
          if (!e.target || e.target.name !== 'pf-pic') return;
          const v = e.target.value;
          draft.pic = v === 'initial' ? null : v === 'photo' ? { kind: 'photo', data: photo } : { kind: 'preset', id: v };
          say(''); drawOptions();
          const again = dq('#pf-pics input[value="' + v + '"]'); if (again) again.focus({ preventScroll: true });
        });
        dq('#pf-file').addEventListener('change', async (e) => {
          const file = e.target.files && e.target.files[0]; e.target.value = '';
          if (!file) return;
          say('Reading your picture\u2026');
          try { photo = await readPhoto(file); draft.pic = { kind: 'photo', data: photo }; say('Photo added. Save picture to keep it.'); drawOptions(); }
          catch (err) { say(PHOTO_WORDS[err.message] || PHOTO_WORDS.read); }
        });
        dq('#pf-remove').addEventListener('click', () => {
          photo = null; if (draft.pic && draft.pic.kind === 'photo') draft.pic = null;
          say('Photo removed. Save picture to keep that.'); drawOptions(); dq('#pf-file').focus();
        });
      };

      /* the bar's controls (it is drawn again while the name is edited, so they are found by their place on the page) */
      banner.addEventListener('click', (e) => {
        const t = e.target.closest ? e.target.closest('button') : null; if (!t) return;
        if (t.id === 'pf-pen') editName();
        else if (t.id === 'pf-avatar-btn') pickPicture();
        else if (t.id === 'pf-public') ui.profileDialog(FD.board.me());
      });
    }
  };
})();