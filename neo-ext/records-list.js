// NEO fork — the Records list inside the right-hand pane (adr-005)
//
// Rendering only. Every change goes back through records.js, which owns the
// store and its invariants.

'use strict';

(function (root) {
  const model = root.NeoRecordsStore;
  const search = root.NeoRecordsSearch;
  const tagRules = root.NeoRecordTags;
  const detailsRules = root.NeoRecordDetails;
  const rowFactory = root.NeoRecordsRow;
  const draftFactory = root.NeoRecordsDraft;
  if (!model || !search || !tagRules || !detailsRules || !rowFactory || !draftFactory) return;

  function create(x) {
    const tx = (s, vars) => (typeof x === 'function' ? x(s, vars) : s);
    const row = rowFactory.create({ x, el, binIcon, model, tagRules, detailsRules, search });
    const draft = draftFactory.create({ el, tx });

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
    function el(tag, cls, text) {
      const node = document.createElement(tag);
      if (cls) node.className = cls;
      if (text !== undefined) node.textContent = text;
      return node;
    }

    function paint(listEl, query) {
      if (root.CSS && CSS.highlights) CSS.highlights.delete('neo-record-search');
      if (!query || !root.Highlight || !root.CSS || !CSS.highlights) return;
      const ranges = [];
      const add = (node) => {
        if (!node) return;
        const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        let text;
        while ((text = walker.nextNode())) {
          for (const r of search.ranges(text.data, query)) {
            const range = document.createRange();
            range.setStart(text, r.start);
            range.setEnd(text, r.end);
            ranges.push(range);
          }
        }
      };
      for (const row of listEl.querySelectorAll('.neo-record')) {
        add(row.querySelector('.neo-record-title'));
        add(row.querySelector('.neo-record-text'));
      }
      if (ranges.length) CSS.highlights.set('neo-record-search', new Highlight(...ranges));
    }

    function render(listEl, state, actions) {
      listEl.innerHTML = '';
      const q = search.normalizeQuery(state.query);
      const active = model.recordsInProfile(state.store, state.profile);
      const folders = model.activeFolders(state.store);
      const groups = [{ id: null, name: tx('Unsorted'), records: [] }];
      for (const folder of folders) groups.push({ id: folder.id, name: folder.name, records: [] });
      const byId = new Map(groups.map((g) => [g.id, g]));
      for (const rec of active) byId.get(model.folderOf(state.store, rec))?.records.push(rec);
      for (const group of groups) group.records = model.sortByModified(group.records);

      if (state.pendingFolder && state.pendingFolder.kind === 'new') listEl.appendChild(folderNameInput('', actions, true));
      if (state.pendingFolder && state.pendingFolder.kind === 'rename') {
        // the input is rendered in its folder header below
      }

      let shown = 0;
      for (const group of groups) {
        const matches = group.records.filter((rec) => search.testRecord(rec, q));
        const draftHere = !!(state.draft && state.draft.folderId === group.id);
        if (q && !matches.length && !draftHere) continue;
        if (!q && !group.records.length && !group.id && !draftHere) {
          // Unsorted stays visible only when it has a row or is the only group
          if (groups.some((g) => g.id && g.records.length)) continue;
        }
        shown += matches.length;
        const wrap = groupHeader(group, state, actions, q, matches.length);
        listEl.appendChild(wrap);
        if (!q && !draftHere && state.collapsed.has(group.id || 'unsorted')) continue;
        if (state.pendingFolder && state.pendingFolder.kind === 'rename' && state.pendingFolder.id === group.id) continue;
        if (draftHere) wrap.appendChild(draft.draftRow(state.draft, group.id, actions));
        for (const rec of matches) wrap.appendChild(row.recordRow(rec, state, actions, q));
      }

      if (!shown && !state.draft && !(state.pendingFolder && state.pendingFolder.kind === 'new')) {
        const profile = state.profile ? model.findProfile(state.store, state.profile) : null;
        listEl.appendChild(el('div', 'neo-records-empty', q
          ? tx('No record matches “{query}”', { query: state.query.trim() })
          : profile
            ? tx('No records in “{name}”. Choose + Record to add one.', { name: profile.name })
            : tx('No records yet.')));
      }
      paint(listEl, q);
    }

    function groupHeader(group, state, actions, q, count) {
      const wrap = el('div', 'neo-record-group');
      const head = el('div', 'neo-record-folder-head');
      const label = group.id ? group.name : tx('Unsorted');
      if (state.pendingFolder && state.pendingFolder.kind === 'rename' && state.pendingFolder.id === group.id) {
        const input = folderNameInput(state.pendingFolder.value, actions, false, group.id);
        head.appendChild(input);
        wrap.appendChild(head);
        return wrap;
      }
      if (group.id && state.folderConfirm === group.id) {
        const ask = el('div', 'neo-folder-confirm');
        ask.append(el('span', '', tx('Delete “{name}”?', { name: label })));
        const yes = el('button', 'neo-folder-confirm-delete', tx('Delete'));
        yes.type = 'button';
        yes.addEventListener('click', () => actions.deleteFolder(group.id));
        const no = el('button', 'neo-folder-confirm-cancel', tx('Cancel'));
        no.type = 'button';
        no.addEventListener('click', () => actions.cancelFolderConfirm());
        ask.append(yes, no);
        head.appendChild(ask);
        wrap.appendChild(head);
        return wrap;
      }
      const toggle = el('button', 'neo-record-folder-name', label);
      toggle.type = 'button';
      toggle.setAttribute('aria-expanded', String(q ? true : !state.collapsed.has(group.id || 'unsorted')));
      toggle.addEventListener('click', () => actions.toggleFolder(group.id));
      if (group.id) {
        toggle.addEventListener('dblclick', (e) => {
          e.preventDefault();
          actions.startFolderRename(group.id);
        });
      }
      const n = el('span', 'neo-record-folder-count', String(count));
      head.append(toggle);
      if (group.id) {
        const add = el('button', 'neo-record-folder-add', '+');
        add.type = 'button';
        add.title = tx('Add a record to this folder');
        add.setAttribute('aria-label', tx('Add a record to {name}', { name: label }));
        add.addEventListener('click', () => actions.addRecord(group.id));
        const minus = el('button', 'neo-folder-minus');
        minus.type = 'button';
        minus.setAttribute('aria-label', tx('Delete folder “{name}”', { name: label }));
        minus.appendChild(binIcon());
        minus.addEventListener('click', () => actions.confirmFolder(group.id));
        head.append(add, minus);
      }
      // The count stays the last, right-hand item even while the folder's
      // add/delete controls are hidden and waiting for hover.
      head.append(n);
      wrap.appendChild(head);
      return wrap;
    }

    function folderNameInput(value, actions, isNew, id) {
      const wrap = el('div', 'neo-folder-edit');
      const input = el('input', 'neo-folder-input');
      input.type = 'text';
      input.value = value || '';
      input.placeholder = isNew ? tx('New folder') : '';
      input.setAttribute('aria-label', tx('Folder name'));
      let finished = false;
      const done = (save) => {
        if (finished) return;
        finished = true;
        if (save && input.value.trim()) {
          if (isNew) actions.addFolder(input.value);
          else actions.commitFolderRename(id, input.value);
        } else {
          actions.cancelFolderEdit();
        }
      };
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); done(true); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); }
      });
      input.addEventListener('blur', () => { if (!finished) done(true); });
      wrap.appendChild(input);
      queueMicrotask(() => { input.focus(); input.select(); });
      return wrap;
    }

    return { render, paint, el, renameInput: row.renameInput };
  }

  root.NeoRecordsList = { create };
})(typeof globalThis !== 'undefined' ? globalThis : this);
