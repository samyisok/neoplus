// NEO fork — one record row inside the Records list (adr-026)
//
// The row, its description, the Details disclosure, and the profile/tag strips.
// Rendering only: every change goes back through records.js.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoRecordsRow = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function create({ x, el, binIcon, model, tagRules, detailsRules, search }) {
    const tx = (s, vars) => (typeof x === 'function' ? x(s, vars) : s);

    function recordRow(rec, state, actions, q) {
      const matches = search.matches(rec, q);
      const tagMatched = !!q && matches.tags;
      const detailsOpen = detailsRules.isOpen(state.details, rec.id, tagMatched);
      const open = state.openRows.has(rec.id) || (!!q && (matches.body || matches.tags));
      const row = el('div', 'neo-record' + (open ? ' open' : ''));
      row.dataset.id = rec.id;
      if (state.confirming === rec.id) {
        const ask = el('div', 'neo-record-confirm');
        ask.append(el('span', '', tx('Delete “{title}”?', { title: rec.title })));
        const yes = el('button', 'neo-record-confirm-delete', tx('Delete'));
        yes.type = 'button';
        yes.addEventListener('click', () => actions.deleteRecord(rec.id));
        const no = el('button', 'neo-record-confirm-cancel', tx('Cancel'));
        no.type = 'button';
        no.addEventListener('click', () => actions.cancelConfirm());
        ask.append(yes, no);
        row.appendChild(ask);
        queueMicrotask(() => yes.focus());
        return row;
      }
      const head = el('div', 'neo-record-head');
      if (state.renaming === rec.id) {
        const input = renameInput(rec.title);
        let finished = false;
        const done = (save) => {
          if (finished) return;
          finished = true;
          if (save && input.value.trim()) actions.commitRecordRename(rec.id, input.value);
          else actions.cancelRecordRename();
        };
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); done(true); }
          else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); }
        });
        input.addEventListener('blur', () => { if (!finished) done(true); });
        head.appendChild(input);
        row.appendChild(head);
        queueMicrotask(() => { input.focus(); input.select(); });
        return row;
      }
      const title = el('button', 'neo-record-title', rec.title);
      title.type = 'button';
      title.setAttribute('aria-expanded', String(open));
      title.addEventListener('click', () => actions.toggleRecord(rec.id));
      title.addEventListener('dblclick', (e) => { e.preventDefault(); actions.startRecordRename(rec.id); });
      const minus = el('button', 'neo-record-minus');
      minus.type = 'button';
      minus.setAttribute('aria-label', tx('Delete “{title}”', { title: rec.title }));
      minus.appendChild(binIcon());
      minus.addEventListener('click', (e) => { e.stopPropagation(); actions.confirmRecord(rec.id); });
      head.append(title, minus);
      row.appendChild(head);
      if (!open) return row;

      const body = el('div', 'neo-record-body');
      const text = el('div', 'neo-record-text');
      text.contentEditable = 'plaintext-only';
      text.spellcheck = false;
      text.setAttribute('role', 'textbox');
      text.setAttribute('aria-multiline', 'true');
      text.setAttribute('aria-label', tx('Description of {title}', { title: rec.title }));
      text.textContent = rec.body;
      text.addEventListener('input', () => actions.setBody(rec.id, text.innerText));
      body.appendChild(text);
      const metaId = 'neo-record-meta-' + String(rec.id).replace(/\s+/g, '-');
      const toggle = el('button', 'neo-record-details');
      toggle.type = 'button';
      toggle.setAttribute('aria-expanded', String(detailsOpen));
      toggle.setAttribute('aria-controls', metaId);
      toggle.setAttribute('aria-label', detailsOpen
        ? tx('Hide details for {title}', { title: rec.title })
        : tx('Show details for {title}', { title: rec.title }));
      const chevron = el('span', 'neo-record-details-chevron', detailsOpen ? '▾' : '▸');
      chevron.setAttribute('aria-hidden', 'true');
      toggle.append(chevron, el('span', 'neo-record-details-label', tx('Details')));
      toggle.addEventListener('click', () => actions.toggleDetails(rec.id, tagMatched));
      body.appendChild(toggle);

      const meta = el('div', 'neo-record-meta');
      meta.id = metaId;
      meta.hidden = !detailsOpen;
      const select = el('select', 'neo-record-folder-select');
      select.setAttribute('aria-label', tx('Folder for {title}', { title: rec.title }));
      const none = el('option', '', tx('Unsorted'));
      none.value = '';
      select.appendChild(none);
      for (const folder of model.activeFolders(state.store)) {
        const opt = el('option', '', folder.name);
        opt.value = folder.id;
        select.appendChild(opt);
      }
      select.value = model.folderOf(state.store, rec) || '';
      select.addEventListener('change', () => actions.moveRecord(rec.id, select.value || null));
      meta.appendChild(select);
      meta.appendChild(profileStrip(rec, state, actions));
      meta.appendChild(tagStrip(rec, state, actions));
      body.appendChild(meta);
      row.appendChild(body);
      return row;
    }

    // Profiles a record belongs to, apart from its manuscript tags. The cross
    // removes only this membership; the name chooses that profile.
    function profileStrip(rec, state, actions) {
      const strip = el('div', 'neo-record-profiles');
      const mine = model.recordProfiles(state.store, rec);
      const mineIds = new Set(mine.map((profile) => profile.id));
      for (const profile of mine) {
        const chip = el('span', 'neo-record-profile');
        const name = el('button', 'neo-record-profile-name', profile.name);
        name.type = 'button';
        name.dataset.profile = profile.id;
        name.title = tx('Show “{name}”', { name: profile.name });
        name.addEventListener('click', () => actions.selectProfile(profile.id));
        const cross = el('button', 'neo-record-profile-remove', '×');
        cross.type = 'button';
        cross.dataset.profile = profile.id;
        cross.setAttribute('aria-label', tx('Remove “{name}” from this record', { name: profile.name }));
        cross.addEventListener('click', (e) => { e.stopPropagation(); actions.removeProfileFromRecord(rec.id, profile.id); });
        chip.append(name, cross);
        strip.appendChild(chip);
      }
      const select = el('select', 'neo-record-profile-select');
      select.setAttribute('aria-label', tx('Add a profile to {title}', { title: rec.title }));
      const none = el('option', '', tx('Add profile…'));
      none.value = '';
      select.appendChild(none);
      for (const profile of model.activeProfiles(state.store)) {
        if (mineIds.has(profile.id)) continue;
        const opt = el('option', '', profile.name);
        opt.value = profile.id;
        select.appendChild(opt);
      }
      select.addEventListener('change', () => {
        if (select.value) actions.addProfileToRecord(rec.id, select.value);
      });
      strip.appendChild(select);
      return strip;
    }

    function tagStrip(rec, state, actions) {
      const strip = el('div', 'neo-record-tags');
      const list = tagRules ? tagRules.activeTags(rec) : [];
      for (const text of list) {
        const chip = el('span', 'neo-tag');
        const go = el('button', 'neo-tag-name', text);
        go.type = 'button';
        go.title = tx('Find “{tag}” in the manuscript', { tag: text });
        go.addEventListener('click', () => actions.findTag(text));
        const cross = el('button', 'neo-tag-remove', '×');
        cross.type = 'button';
        cross.setAttribute('aria-label', tx('Remove tag “{tag}”', { tag: text }));
        cross.addEventListener('click', (e) => { e.stopPropagation(); actions.confirmTag(rec.id, text); });
        chip.append(go, cross);
        strip.appendChild(chip);
      }
      if (state.tagConfirm && state.tagConfirm.id === rec.id) {
        const ask = el('div', 'neo-tag-confirm');
        ask.append(el('span', '', tx('Remove tag “{tag}”?', { tag: state.tagConfirm.text })));
        const yes = el('button', 'neo-tag-confirm-remove', tx('Remove'));
        yes.type = 'button';
        yes.addEventListener('click', () => actions.removeTag(rec.id, state.tagConfirm.text));
        const no = el('button', 'neo-tag-confirm-cancel', tx('Cancel'));
        no.type = 'button';
        no.addEventListener('click', () => actions.cancelTag());
        ask.append(yes, no);
        strip.appendChild(ask);
        queueMicrotask(() => yes.focus());
      }
      if (state.tagDraft && state.tagDraft.id === rec.id) {
        const input = el('input', 'neo-tag-input');
        input.type = 'text';
        input.value = state.tagDraft.text || '';
        input.placeholder = tx('Tag');
        input.setAttribute('aria-label', tx('New tag for {title}', { title: rec.title }));
        let finished = false;
        const done = (save) => {
          if (finished) return;
          finished = true;
          if (save) actions.commitTag(rec.id, input.value);
          else actions.cancelTagEdit();
        };
        input.addEventListener('input', () => actions.tagTyped(input.value));
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); done(true); }
          else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); }
        });
        input.addEventListener('blur', () => { if (!finished) done(true); });
        strip.appendChild(input);
        queueMicrotask(() => input.focus());
      } else {
        const add = el('button', 'neo-tag-add', '+ ' + tx('Tag'));
        add.type = 'button';
        add.addEventListener('click', () => actions.startTagAdd(rec.id));
        strip.appendChild(add);
      }
      return strip;
    }

    function renameInput(value) {
      const input = el('input', 'neo-record-title-input');
      input.type = 'text';
      input.value = value;
      input.setAttribute('aria-label', tx('Record title'));
      return input;
    }


    return { recordRow, renameInput };
  }

  return { create };
});
