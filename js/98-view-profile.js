/* PLAIGROUND · your own profile, a page (#/profile) that opens from the profile menu in the top bar. It is the stats page and the profile in one: a blue bar with your icon (click it to
   change your picture: your initials, a ready-made avatar you have won, or a photo of your own), your name (click the pen to change it), your rank and XP, and a See public profile button;
   then your key numbers, the Daily Challenge calendar and the road to Copilot Champion (js/96-view-stats.js), which best describes your work (it picks the examples and can switch on the IT pathway) and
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

  /* "Your work": the kinds of work the player does (any number of them, never the industry). The card is one short row: it shows only the kinds they chose, as small chips, with a pencil to change them
     (the pencil opens every kind as a tick box with Save and Cancel, like the name). */
  const workView = (p) => {
    const mine = (FD.config.work || []).filter((w) => (p.work || []).includes(w.id));
    return html`<div class="pf-work-row"><h2 id="pf-work-h">Your work</h2><button class="pf-work-edit" type="button" id="pf-work-edit" aria-label="Edit your work" title="Edit your work">${FD.icon('pencil', { size: 16 })}</button>
      ${mine.length ? html`<ul class="pf-work-chips" aria-labelledby="pf-work-h">${mine.map((w) => html`<li class="chip">${w.name}</li>`)}</ul>` : html`<p class="pf-work-none">Not chosen yet</p>`}</div>`;
  };
  const workEdit = (p) => html`<div class="pf-work-row is-editing"><h2 id="pf-work-h">Your work</h2>
      <form class="pf-work-form" id="pf-work-form" novalidate><fieldset class="pf-work-set"><legend class="sr-only">Your work: tick every kind of work that fits</legend>
        <div class="pill-radios">${(FD.config.work || []).map((w) => html`<label class="pill-radio"><input type="checkbox" name="pf-work" value="${w.id}"${attrs({ checked: (p.work || []).includes(w.id) })}><span>${w.name}</span></label>`)}</div></fieldset>
        <div class="btn-row pf-work-actions"><button class="btn btn-primary btn-sm" type="submit">Save</button><button class="btn btn-ghost btn-sm" type="button" id="pf-work-cancel">Cancel</button></div></form></div>`;
  const workCard = (p) => html`<section class="card pf-work" id="pf-work" aria-labelledby="pf-work-h">${workView(p)}<p class="sr-only" id="pf-work-msg" role="status" aria-live="polite"></p></section>`;
  const badgeName = (id) => { const b = FD.badges.all(FD.lib).find((x) => x.id === id); return b ? b.name : ''; };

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
        ${workCard(p)}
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
         badge that carries one). Nothing is saved until Save picture. */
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
        const d = ui.dialog({
          title: 'Choose your picture', cls: 'dlg-pics',
          body: html`<p class="muted">More pictures unlock as you rank up and earn badges.</p>
            <fieldset class="pf-pic-set"><legend class="sr-only">Profile picture</legend><div class="pf-pics" id="pf-pics">${options()}</div></fieldset>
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
      /* the work you do: the pencil opens the choices, Save keeps them. Work in IT, security or admin switches on its own learning pathway. */
      const workBox = q('#pf-work'), workMsg = q('#pf-work-msg');
      const drawWork = (editing, focusSel) => {
        workBox.querySelector('.pf-work-row').outerHTML = flat(editing ? workEdit(S.profile()) : workView(S.profile()));
        const el = focusSel && workBox.querySelector(focusSel); if (el) el.focus({ preventScroll: true });
      };
      if (workBox) {
        workBox.addEventListener('click', (e) => {
          const b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
          if (b.id === 'pf-work-edit') drawWork(true, 'input[name="pf-work"]');
          else if (b.id === 'pf-work-cancel') drawWork(false, '#pf-work-edit');
        });
        workBox.addEventListener('keydown', (e) => { if (e.key === 'Escape' && workBox.querySelector('#pf-work-form')) { e.preventDefault(); e.stopPropagation(); drawWork(false, '#pf-work-edit'); } });
        workBox.addEventListener('submit', (e) => {
          e.preventDefault();
          S.updateProfile({ work: Array.from(workBox.querySelectorAll('input[name="pf-work"]:checked')).map((x) => x.value) }); S.saveNow();
          const it = FD.pathway.itOn() ? FD.lib.pathById.it : null, say = it ? `Work saved. The ${it.name} learning pathway is switched on.` : 'Work saved.';
          drawWork(false, '#pf-work-edit'); workMsg.textContent = say; ui.toast(say, { icon: 'check' }); announce(say);
        });
      }
    }
  };
})();