// NEO fork — records pane state and persistence (adr-026)
//
// Owns the store, the save queue, the read-only/recovered paths, the status
// line, and the per-book profile choice. The controller owns the DOM shell,
// tabs, and commands.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoRecordsState = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DEFAULT_SAVE_MS = 600;
  const CHOICE_KEY = 'neo-record-profiles';

  function create(ctx) {
    const { model, bridge, api, x, profileChoice, detailsRules, ui, render, highlight } = ctx;
    const SAVE_MS = Number(ctx.SAVE_MS) || DEFAULT_SAVE_MS;
    const { viewEl, statusEl, statusSpan, retry } = ui;

    const state = {
      store: model.empty(),
      view: 'notes',
      query: '',
      profile: null,
      details: detailsRules.empty(),
      openRows: new Set(),
      collapsed: new Set(),
      draft: null,
      confirming: null,
      folderConfirm: null,
      pendingFolder: null,
      renaming: null,
      tagConfirm: null,
      tagDraft: null,
      pendingProfile: null,
      profileConfirm: null
    };

    // Flags are one object because the controller and the commands both read
    // them; a primitive `let` per flag would need a second copy here.
    const flags = {
      loaded: false,
      profileAdopted: false,
      recoveredRead: false,
      readOnly: false,
      statusText: '',
      statusKind: '',
      saveTimer: 0,
      saving: false,
      changes: 0,
      sentChanges: 0,
      pendingAdopt: null,
      searchTimer: 0
    };

    const tagReady = () => flags.loaded && !flags.readOnly;

    // The choice belongs to this device and this book, never to the library.
    function readChoices() {
      try { return profileChoice.parse(localStorage.getItem(CHOICE_KEY)); } catch { return {}; }
    }

    function rememberProfile(profileId) {
      const map = profileChoice.remember(readChoices(), api.bookId(), profileId || null);
      try { localStorage.setItem(CHOICE_KEY, JSON.stringify(map)); } catch { /* storage can be off */ }
    }

    function activeProfileIdSet() {
      return new Set(model.activeProfiles(state.store).map((profile) => profile.id));
    }

    function shownProfile() {
      return state.profile && model.findProfile(state.store, state.profile) ? state.profile : null;
    }

    // A row opened only by the old search closes with it; its Details state
    // must not carry into the next opening.
    function resetSearchDetails() {
      detailsRules.resetSearch(state.details);
      for (const id of [...state.details.open]) {
        if (!state.openRows.has(id)) detailsRules.forget(state.details, id);
      }
    }

    // Adopt the book's remembered profile once its store is readable, and drop
    // one deleted here or on another device without leaving an empty list.
    function resolveProfile() {
      if (!flags.loaded) return;
      if (!flags.profileAdopted) {
        state.profile = profileChoice.choiceFor(readChoices(), api.bookId(), activeProfileIdSet());
        flags.profileAdopted = true;
      }
      if (state.profile && !model.findProfile(state.store, state.profile)) {
        state.profile = null;
        // A store recovered from .bak may be older than the choice, not evidence
        // that the writer deleted the profile. Keep the choice for the next good
        // read instead of erasing it.
        if (flags.recoveredRead) flags.profileAdopted = false;
        else rememberProfile(null);
      }
    }

    function setStatus(text, kind = '') {
      flags.statusText = text || '';
      flags.statusKind = kind;
      statusEl.hidden = !flags.statusText;
      statusEl.classList.toggle('is-error', kind === 'error');
      statusSpan.textContent = flags.statusText;
      retry.hidden = !(kind === 'cloud' || kind === 'unreadable');
    }

    function markChanged() {
      flags.changes += 1;
      flags.pendingAdopt = null;
      clearTimeout(flags.saveTimer);
      flags.saveTimer = setTimeout(flush, SAVE_MS);
      if (flags.statusKind === 'save') setStatus('');
    }

    function hasFocusedField() {
      const active = document.activeElement;
      return !!(active && viewEl.contains(active) && (
        active.isContentEditable || active.tagName === 'INPUT' || active.tagName === 'SELECT' || active.tagName === 'TEXTAREA'
      ));
    }

    async function flush() {
      clearTimeout(flags.saveTimer);
      flags.saveTimer = 0;
      if (flags.saving || !flags.loaded || flags.readOnly || flags.changes === flags.sentChanges) return;
      if (!bridge.recordsWrite) { setStatus(x('Records are not available in this build'), 'error'); return; }
      const gen = flags.changes;
      flags.saving = true;
      let res;
      try { res = await bridge.recordsWrite(state.store); } catch (err) { res = { ok: false, reason: String(err && err.message || err) }; }
      flags.saving = false;
      if (!res || !res.ok) {
        flags.pendingAdopt = null;
        if (res && res.reason === 'cloud') setStatus(x('Records are in iCloud and not available yet.'), 'cloud');
        else if (res && res.reason === 'unsupported') setStatus(x('Records are not available in this build'), 'error');
        else if (res && res.reason === 'unreadable') { flags.readOnly = true; setStatus(x('Records could not be read. Nothing is being saved.'), 'unreadable'); }
        else if (res && res.reason === 'large') setStatus(x('Records could not be saved: the store is too large.'), 'error');
        else setStatus(x('Records could not be saved.'), 'error');
        return;
      }
      flags.sentChanges = gen;
      // The response is the disk, never the page: always union it with what the
      // writer has now. Replacing the local store with a response that started
      // before a new record or folder would make that change vanish.
      const merged = model.merge(res.store, state.store, Date.now());
      if (!merged.ok) { setStatus(x('Records could not be saved.'), 'error'); return; }
      state.store = merged.store;
      flags.recoveredRead = false;
      highlight.schedule(50);
      if (flags.changes === gen) {
        if (hasFocusedField()) flags.pendingAdopt = state.store;
        else { flags.pendingAdopt = null; render(); }
      } else {
        setTimeout(flush, 20);
      }
    }

    async function loadStore(showStatus = true) {
      if (flags.saving || flags.changes !== flags.sentChanges) return false;
      if (!bridge.recordsRead) { flags.readOnly = true; if (showStatus) setStatus(x('Records are not available in this build'), 'error'); return false; }
      const gen = flags.changes;
      let res;
      try { res = await bridge.recordsRead(); } catch (err) { res = { ok: false, reason: String(err && err.message || err) }; }
      if (!res || !res.ok) {
        flags.readOnly = true;
        if (res && res.reason === 'cloud') setStatus(x('Records are in iCloud and not available yet.'), 'cloud');
        else if (res && res.reason === 'unsupported') setStatus(x('Records are not available in this build'), 'error');
        else if (res && res.reason === 'unreadable') setStatus(x('Records could not be read. The file has been left untouched.'), 'unreadable');
        else if (res && res.reason === 'large') { flags.readOnly = true; setStatus(x('Records could not be read: the file is too large.'), 'unreadable'); }
        else setStatus(x('Records could not be read.'), 'error');
        render();
        return false;
      }
      if (flags.saving || flags.changes !== gen) return false;
      flags.readOnly = false;
      flags.loaded = true;
      flags.recoveredRead = !!res.recovered;
      state.store = res.store;
      highlight.schedule(50);
      setStatus('');
      render();
      return true;
    }

    return {
      state, flags, tagReady,
      readChoices, rememberProfile, activeProfileIdSet, shownProfile, resetSearchDetails, resolveProfile,
      setStatus, markChanged, hasFocusedField, flush, loadStore
    };
  }

  return { create, DEFAULT_SAVE_MS, CHOICE_KEY };
});
