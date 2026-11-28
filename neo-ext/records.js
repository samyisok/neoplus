// NEO fork — Records in the right-hand slide-over pane (adr-005)
//
// Tabs under the pane's header: Notes keeps the pane's current content,
// Records shows the library's shared records. The Notes page, left nav, and
// bottom tabs are not touched.

'use strict';

(function () {
  const model = window.NeoRecordsStore;
  const search = window.NeoRecordsSearch;
  const tagRules = window.NeoRecordTags;
  const profileRules = window.NeoRecordProfiles;
  const profileChoice = window.NeoRecordProfileChoice;
  const detailsRules = window.NeoRecordDetails;
  const listFactory = window.NeoRecordsList;
  const profilesFactory = window.NeoProfileBar;
  const viewFactory = window.NeoRecordsView;
  const stateFactory = window.NeoRecordsState;
  const actionsFactory = window.NeoRecordsActions;
  const api = window.NeoExtApi;
  if (!model || !search || !listFactory || !profileRules || !profileChoice || !detailsRules || !profilesFactory || !viewFactory || !stateFactory || !actionsFactory || !api) return;

  const bridge = window.NeoForkNative || {};
  const pane = document.getElementById('side-pane');
  const head = document.getElementById('side-head');
  if (!pane || !head || document.getElementById('neo-records-view')) return;

  const x = (s, vars) => (window.NeoExt && typeof window.NeoExt.x === 'function' ? window.NeoExt.x(s, vars) : s);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  const tabs = el('div', 'neo-side-tabs');
  tabs.id = 'neo-side-tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.hidden = true;
  const tabNotes = el('div', 'neo-side-tab', x('Notes'));
  tabNotes.dataset.view = 'notes';
  tabNotes.setAttribute('role', 'tab');
  tabNotes.tabIndex = 0;
  const tabRecords = el('div', 'neo-side-tab', x('Records'));
  tabRecords.dataset.view = 'records';
  tabRecords.setAttribute('role', 'tab');
  tabRecords.tabIndex = -1;
  tabs.append(tabNotes, tabRecords);
  pane.insertBefore(tabs, head);

  // A fork view can join the strip (Inventory). Records keeps ownership of the
  // strip, the keyboard, Simple NEO gating, and the Esc rules; the view owns
  // its element and its own show/hide.
  const extraViews = new Map();

  function bindTab(tab) {
    tab.addEventListener('click', () => setView(tab.dataset.view));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); moveTab(tab, 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); moveTab(tab, -1); }
      else if (e.key === 'Home') { e.preventDefault(); tabNotes.focus(); setView('notes'); }
      else if (e.key === 'End') {
        e.preventDefault();
        const list = tabList();
        const last = list[list.length - 1];
        if (last) { last.focus(); setView(last.dataset.view); }
      }
    });
  }

  const viewEl = el('div', 'neo-records-view');
  viewEl.id = 'neo-records-view';
  viewEl.hidden = true;
  const toolbar = el('div', 'neo-records-toolbar');
  const profileBar = el('div', 'neo-records-profile-bar');
  profileBar.id = 'neo-records-profiles';
  profileBar.setAttribute('role', 'group');
  profileBar.setAttribute('aria-label', x('Profiles'));
  const searchInput = el('input', 'neo-records-search');
  searchInput.id = 'neo-records-search';
  searchInput.type = 'search';
  searchInput.placeholder = x('Search records');
  searchInput.setAttribute('aria-label', x('Search records'));
  searchInput.spellcheck = false;
  const addButton = el('button', 'neo-records-add', '+ ' + x('Record'));
  addButton.id = 'neo-records-add';
  addButton.type = 'button';
  const folderButton = el('button', 'neo-records-add', '+ ' + x('Folder'));
  folderButton.id = 'neo-records-add-folder';
  folderButton.type = 'button';
  toolbar.append(profileBar, searchInput, addButton, folderButton);
  const statusEl = el('div', 'neo-records-status');
  statusEl.id = 'neo-records-status';
  statusEl.hidden = true;
  const statusSpan = el('span', 'neo-records-status-text');
  const retry = el('button', 'neo-records-retry', x('Try again'));
  retry.type = 'button';
  retry.hidden = true;
  statusEl.append(statusSpan, retry);
  const listEl = el('div', 'neo-records-list');
  listEl.id = 'neo-records-list';
  viewEl.append(toolbar, statusEl, listEl);
  pane.appendChild(viewEl);

  const list = listFactory.create(x);
  const profilesBar = profilesFactory.create(x);
  const viewApi = viewFactory.create({ listEl, profileBar });

  const highlight = window.NeoRecordTagHighlight
    ? window.NeoRecordTagHighlight.create({
      x,
      api,
      model,
      tagRules,
      store: () => state.store,
      host: document.getElementById('counters')
    })
    : null;
  const hl = highlight || {
    update() {}, schedule() {}, scheduleChapter() {}, scanChapter() {}, clear() {}, isOn: () => false, eye: null
  };

  const stateApi = stateFactory.create({
    model, bridge, api, x, profileChoice, detailsRules,
    ui: { viewEl, statusEl, statusSpan, retry },
    render: () => render(),
    highlight: hl
  });
  const {
    state, flags, tagReady,
    rememberProfile, shownProfile, resetSearchDetails, resolveProfile,
    setStatus, markChanged, hasFocusedField, flush, loadStore
  } = stateApi;
  function moreOn() {
    try { return !!api.moreFeatures(); } catch { return false; }
  }

  function allowedTab() {
    const tab = api.currentTabName();
    return tab === 'manuscript' || tab === 'notes';
  }

  function revealCreatedRecord(record, focus) {
    state.openRows.add(record.id);
    if (focus) state.collapsed.delete(record.folderId || 'unsorted');
    markChanged();
    render();
    hl.schedule(50);
    if (focus) viewApi.focusDescription(record.id);
  }

  function render() {
    resolveProfile();
    applyTabs();
    hl.update();
    addButton.disabled = !flags.loaded;
    folderButton.disabled = !flags.loaded;
    viewEl.hidden = state.view !== 'records';
    for (const view of extraViews.values()) view.element.hidden = state.view !== view.id;
    if (state.view !== 'records') return;
    profilesBar.render(profileBar, state, actions);
    list.render(listEl, state, actions);
    if (!flags.statusText) statusEl.hidden = true;
  }

  function applyTabs() {
    const visible = moreOn() && allowedTab();
    tabs.hidden = !visible;
    tabRecords.hidden = !moreOn();
    tabNotes.setAttribute('aria-selected', state.view === 'notes' ? 'true' : 'false');
    tabRecords.setAttribute('aria-selected', state.view === 'records' ? 'true' : 'false');
    tabNotes.tabIndex = state.view === 'notes' ? 0 : -1;
    tabRecords.tabIndex = state.view === 'records' ? 0 : -1;
    for (const view of extraViews.values()) {
      view.tab.hidden = !moreOn();
      view.tab.setAttribute('aria-selected', state.view === view.id ? 'true' : 'false');
      view.tab.tabIndex = state.view === view.id ? 0 : -1;
      if (!moreOn()) view.element.hidden = true;
    }
    if (!visible) {
      state.tagDraft = null;
      state.tagConfirm = null;
    }
    if (!visible && state.view !== 'notes') setView('notes');
  }

  function setView(next) {
    if (next === 'records' && (!moreOn() || !allowedTab())) next = 'notes';
    if (next !== 'notes' && next !== 'records' && !extraViews.has(next)) next = 'notes';
    if (next !== 'notes' && (!moreOn() || !allowedTab())) next = 'notes';
    if (next === state.view) return;
    if (state.view === 'records') {
      flush();
      if (window.CSS && CSS.highlights) CSS.highlights.delete('neo-record-search');
    } else if (extraViews.has(state.view)) {
      const leaving = extraViews.get(state.view);
      try { if (typeof leaving.hide === 'function') leaving.hide(); } catch { /* the view decides */ }
    }
    state.view = next;
    pane.classList.toggle('neo-records-open', next !== 'notes');
    viewEl.hidden = next !== 'records';
    for (const view of extraViews.values()) view.element.hidden = next !== view.id;
    searchInput.value = next === 'records' ? searchInput.value : '';
    if (next !== 'notes' && next !== 'records') {
      const view = extraViews.get(next);
      try { if (typeof view.show === 'function') view.show(); } catch { /* the view decides */ }
    }
    if (next === 'records') {
      setStatus('');
      loadStore();
      setTimeout(() => searchInput.focus({ preventScroll: true }), 0);
    } else {
      state.query = '';
      state.draft = null;
      state.confirming = null;
      state.folderConfirm = null;
      state.pendingFolder = null;
      state.renaming = null;
      state.tagConfirm = null;
      state.tagDraft = null;
      state.pendingProfile = null;
      state.profileConfirm = null;
      detailsRules.clear(state.details);
    }
    applyTabs();
    render();
  }

  const actions = actionsFactory.create({
    state, model, api, x, tagRules, profileRules, detailsRules,
    render, setStatus, markChanged, shownProfile,
    rememberProfile, resetSearchDetails, revealCreatedRecord,
    viewApi, hl, searchInput, listEl
  });

  function tabList() {
    return [tabNotes, tabRecords, ...[...extraViews.values()].map((view) => view.tab)].filter((t) => !t.hidden);
  }

  function moveTab(current, delta) {
    const list = tabList();
    if (!list.length) return;
    let index = list.indexOf(current);
    index = (index + delta + list.length) % list.length;
    const next = list[index];
    next.focus();
    setView(next.dataset.view);
  }

  bindTab(tabNotes);
  bindTab(tabRecords);

  searchInput.addEventListener('input', () => {
    clearTimeout(flags.searchTimer);
    flags.searchTimer = setTimeout(() => actions.setQuery(searchInput.value), 120);
  });
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      searchInput.value = '';
      actions.setQuery('');
    }
  });
  addButton.addEventListener('click', () => actions.addRecord(null));
  folderButton.addEventListener('click', () => { state.pendingFolder = { kind: 'new' }; render(); });
  retry.addEventListener('click', () => { flags.readOnly = false; if (!flags.loaded) loadStore(); else if (flags.changes !== flags.sentChanges) flush(); else loadStore(); });

  // window capture runs before NEO's document capture listeners, which can
  // otherwise turn a bare Esc into "back to the shelf"
  window.addEventListener('keydown', (e) => {
    if (state.view !== 'records') return;
    if (e.key === 'F6' || (e.key === 'Tab' && e.ctrlKey && !e.metaKey && !e.altKey)) {
      e.preventDefault();
      e.stopPropagation();
      searchInput.focus({ preventScroll: true });
      return;
    }
    if (e.key !== 'Escape') return;
    if (document.querySelector('.modal-backdrop:not([hidden])')) return;
    const active = document.activeElement;
    if (!pane.contains(e.target) && !(active && pane.contains(active))) return;
    e.preventDefault();
    e.stopPropagation();
    if (state.draft) { actions.cancelDraft(); return; }
    if (state.confirming) { actions.cancelConfirm(); return; }
    if (state.folderConfirm) { actions.cancelFolderConfirm(); return; }
    if (state.pendingFolder) { actions.cancelFolderEdit(); return; }
    if (state.renaming) { actions.cancelRecordRename(); return; }
    if (state.pendingProfile) { actions.cancelProfileEdit(); return; }
    if (state.profileConfirm) { actions.cancelProfileDelete(); return; }
    if (state.tagConfirm) { actions.cancelTag(); return; }
    if (state.tagDraft) { actions.cancelTagEdit(); return; }
    if (state.query) { searchInput.value = ''; actions.setQuery(''); }
  }, true);

  new MutationObserver(() => {
    if (!allowedTab() && state.view !== 'notes') setView('notes');
    if (moreOn() && !flags.loaded) loadStore(false);
    applyTabs();
    hl.update();
    hl.schedule(100);
  }).observe(document.getElementById('editor-view'), { attributes: true, attributeFilter: ['class', 'hidden'] });

  new MutationObserver(() => {
    if (!moreOn() && state.view !== 'notes') setView('notes');
    applyTabs();
  }).observe(document.getElementById('tabs'), { subtree: true, attributes: true, attributeFilter: ['class'] });

  if (window.neo && typeof window.neo.onMenu === 'function') {
    window.neo.onMenu((msg) => {
      if (!msg) return;
      if (msg.type === 'moreFeatures') {
        if (!moreOn() && state.view !== 'notes') setView('notes');
        if (moreOn() && !flags.loaded) loadStore(false);
        applyTabs();
        hl.update();
        if (!moreOn()) hl.clear();
        else hl.schedule(50);
      }
    });
  }

  window.addEventListener('neo-ext:book-opened', () => {
    flags.profileAdopted = false;
    state.pendingProfile = null;
    state.profileConfirm = null;
    detailsRules.clear(state.details);
    if (flags.loaded) render();
  });

  window.addEventListener('focus', () => {
    if (state.view === 'records' && !flags.readOnly && !hasFocusedField() && flags.changes === flags.sentChanges) loadStore(false);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush();
    else if (state.view === 'records' && !hasFocusedField() && flags.changes === flags.sentChanges) loadStore(false);
  });
  viewEl.addEventListener('focusout', () => {
    setTimeout(() => {
      if (state.view === 'records' && flags.pendingAdopt && !hasFocusedField()) {
        state.store = flags.pendingAdopt;
        flags.pendingAdopt = null;
        render();
      }
    }, 0);
  });
  window.addEventListener('blur', () => {
    if (state.view === 'records' && flags.pendingAdopt && !hasFocusedField()) {
      state.store = flags.pendingAdopt;
      flags.pendingAdopt = null;
      render();
    }
  });

  applyTabs();
  if (moreOn()) loadStore(false);

  window.NeoRecords = {
    tagReady,
    registerView(spec) {
      try {
        if (!spec || !spec.id || spec.id === 'notes' || spec.id === 'records' || extraViews.has(spec.id)) return false;
        if (!spec.element) return false;
        const tab = el('div', 'neo-side-tab', spec.label || spec.id);
        tab.dataset.view = spec.id;
        tab.setAttribute('role', 'tab');
        tab.tabIndex = -1;
        tabs.appendChild(tab);
        spec.element.hidden = true;
        pane.appendChild(spec.element);
        const view = { id: spec.id, tab, element: spec.element, show: spec.show, hide: spec.hide };
        extraViews.set(spec.id, view);
        bindTab(tab);
        applyTabs();
        return true;
      } catch { return false; }
    },
    tagScans: () => hl.stats(),
    tagExists: (text) => tagReady() && model.tagExists(state.store, text),
    lookUpItem(word) {
      try {
        if (!moreOn() || !tagReady() || !api.onManuscriptTab() || !word || word.length > tagRules.MAX_TAG) return null;
        const find = model.tagExists(state.store, word);
        return {
          label: x(find ? 'Find Record…' : 'Create Record…'),
          value: tagRules.tagAction(find)
        };
      } catch { return null; }
    },
    async openFromSelection(phrase, mode) {
      if (!moreOn() || !phrase) return false;
      api.pinSidePane();
      setView('records');
      if (!flags.loaded) await loadStore(false);
      if (!flags.loaded) return false;
      let next = tagRules.tagMode(mode === 'find' ? 'record-find' : 'record-create') || 'create';
      if (next === 'create') {
        // Re-read before deciding: another device may have added the tag while
        // the menu was open. A stale index would create a duplicate record.
        if (!flags.saving && flags.changes === flags.sentChanges) await loadStore(false);
        if (!tagReady()) return false;
        if (model.tagExists(state.store, phrase)) {
          next = 'find';
          setStatus(x('That tag already has a record. Showing it.'), '');
        }
      }
      if (next === 'find') {
        actions.selectProfile(null);
        if (state.query !== phrase) resetSearchDetails();
        state.query = phrase;
        searchInput.value = phrase;
        render();
        setTimeout(() => searchInput.focus({ preventScroll: true }), 0);
        return true;
      }
      if (state.query) resetSearchDetails();
      state.query = '';
      searchInput.value = '';
      const profileId = shownProfile();
      const res = model.addRecord(state.store, phrase, null, Date.now(), [phrase], profileId ? [profileId] : []);
      if (!res.ok) {
        setStatus(res.reason === 'tag' ? x('That tag was not accepted.') : x('A record needs a title.'), 'error');
        render();
        return false;
      }
      revealCreatedRecord(res.record, true);
      return true;
    }
  };
})();
