// NEO fork — the profile bar above the records search (adr-022)
//
// Rendering only. records.js owns the state, the store, and the writes.

'use strict';

(function (root) {
  const model = root.NeoRecordsStore;

  function create(x) {
    const tx = (s, vars) => (typeof x === 'function' ? x(s, vars) : s);
    if (!model) return { render() {} };

    function el(tag, cls, text) {
      const node = document.createElement(tag);
      if (cls) node.className = cls;
      if (text !== undefined) node.textContent = text;
      return node;
    }

    function binIcon() {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 16 16');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('fill', 'currentColor');
      path.setAttribute('d', 'M6.5 1.5h3L10 3h3v1.5H3V3h3l.5-1.5ZM4 5h8l-.6 9.5H4.6L4 5Zm2 1.5v6.5h1V6.5H6Zm3 0v6.5h1V6.5H9Z');
      svg.appendChild(path);
      return svg;
    }

    function focusChip(bar, profileId) {
      const chip = bar.querySelector(`.neo-profile-select[data-profile="${CSS.escape(String(profileId))}"]`);
      if (chip) chip.focus();
    }

    function moveFocus(bar, from, delta) {
      const list = [...bar.querySelectorAll('.neo-profile-select')];
      if (!list.length) return;
      let index = list.indexOf(from);
      if (index < 0) index = 0;
      index = (index + delta + list.length) % list.length;
      const profileId = list[index].dataset.profile || '';
      list[index].click();
      focusChip(bar, profileId);
    }

    function bindKeys(button, bar, actions) {
      button.addEventListener('click', () => actions.selectProfile(button.dataset.profile || null));
      button.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); moveFocus(bar, button, 1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); moveFocus(bar, button, -1); }
        else if (e.key === 'Home') {
          e.preventDefault();
          const list = bar.querySelectorAll('.neo-profile-select');
          if (list[0]) { const id = list[0].dataset.profile || ''; list[0].click(); focusChip(bar, id); }
        } else if (e.key === 'End') {
          e.preventDefault();
          const list = bar.querySelectorAll('.neo-profile-select');
          const last = list[list.length - 1];
          if (last) { const id = last.dataset.profile || ''; last.click(); focusChip(bar, id); }
        }
      });
    }

    function nameInput(value, placeholder, actions, save, cancel) {
      const input = el('input', 'neo-profile-input');
      input.type = 'text';
      input.value = value || '';
      input.placeholder = placeholder;
      input.setAttribute('aria-label', tx('Profile name'));
      let finished = false;
      const done = (commit) => {
        if (finished) return;
        finished = true;
        if (commit && input.value.trim()) save(input.value);
        else cancel();
      };
      input.addEventListener('input', () => { if (typeof actions.profileTyped === 'function') actions.profileTyped(input.value); });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); done(true); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); }
      });
      input.addEventListener('blur', () => { if (!finished) done(true); });
      queueMicrotask(() => { input.focus(); input.select(); });
      return input;
    }

    function item(profile, state, actions, bar) {
      const wrap = el('div', 'neo-profile-item');
      wrap.dataset.profile = profile.id;

      if (state.profileConfirm === profile.id) {
        const ask = el('div', 'neo-profile-confirm');
        ask.append(el('span', '', tx('Delete “{name}”?', { name: profile.name })));
        const yes = el('button', 'neo-profile-confirm-delete', tx('Delete'));
        yes.type = 'button';
        yes.addEventListener('click', () => actions.deleteProfile(profile.id));
        const no = el('button', 'neo-profile-confirm-cancel', tx('Cancel'));
        no.type = 'button';
        no.addEventListener('click', () => actions.cancelProfileDelete());
        ask.append(yes, no);
        wrap.appendChild(ask);
        queueMicrotask(() => yes.focus());
        return wrap;
      }

      if (state.pendingProfile && state.pendingProfile.kind === 'rename' && state.pendingProfile.id === profile.id) {
        wrap.appendChild(nameInput(
          profile.name,
          '',
          actions,
          (name) => actions.commitProfileRename(profile.id, name),
          () => actions.cancelProfileEdit()
        ));
        return wrap;
      }

      const select = el('button', 'neo-profile-select', profile.name);
      select.type = 'button';
      select.dataset.profile = profile.id;
      select.title = profile.name;
      select.setAttribute('aria-pressed', state.profile === profile.id ? 'true' : 'false');
      select.addEventListener('dblclick', (e) => { e.preventDefault(); actions.startProfileRename(profile.id); });
      bindKeys(select, bar, actions);
      wrap.appendChild(select);

      const edit = el('button', 'neo-profile-edit', '\u270E');
      edit.type = 'button';
      edit.title = tx('Rename “{name}”', { name: profile.name });
      edit.setAttribute('aria-label', tx('Rename “{name}”', { name: profile.name }));
      edit.addEventListener('click', (e) => { e.stopPropagation(); actions.startProfileRename(profile.id); });
      wrap.appendChild(edit);

      const minus = el('button', 'neo-profile-minus');
      minus.type = 'button';
      minus.setAttribute('aria-label', tx('Delete profile “{name}”', { name: profile.name }));
      minus.appendChild(binIcon());
      minus.addEventListener('click', (e) => { e.stopPropagation(); actions.confirmProfileDelete(profile.id); });
      wrap.appendChild(minus);
      return wrap;
    }

    function render(bar, state, actions) {
      if (!bar) return;
      bar.innerHTML = '';
      const all = el('div', 'neo-profile-item');
      const allButton = el('button', 'neo-profile-select', tx('All Records'));
      allButton.type = 'button';
      allButton.dataset.profile = '';
      allButton.setAttribute('aria-pressed', state.profile ? 'false' : 'true');
      bindKeys(allButton, bar, actions);
      all.appendChild(allButton);
      bar.appendChild(all);

      for (const profile of model.activeProfiles(state.store)) {
        bar.appendChild(item(profile, state, actions, bar));
      }

      if (state.pendingProfile && state.pendingProfile.kind === 'new') {
        bar.appendChild(nameInput(
          state.pendingProfile.value || '',
          tx('New profile'),
          actions,
          (name) => actions.commitProfileName(name),
          () => actions.cancelProfileEdit()
        ));
      } else {
        const add = el('button', 'neo-profile-add', '+ ' + tx('Profile'));
        add.id = 'neo-records-add-profile';
        add.type = 'button';
        add.addEventListener('click', () => actions.startProfileAdd());
        bar.appendChild(add);
      }

      const selected = bar.querySelector('.neo-profile-select[aria-pressed="true"]');
      if (selected) queueMicrotask(() => { try { selected.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch { /* no layout yet */ } });
    }

    return { render };
  }

  root.NeoProfileBar = { create };
})(typeof globalThis !== 'undefined' ? globalThis : this);
