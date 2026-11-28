// NEO fork — the records pane's commands (adr-026)
//
// Record, folder, tag, and profile commands live here. State and persistence
// belong to records-state.js; row markup belongs to records-list.js.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoRecordsActions = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function create(ctx) {
    const {
      state, model, api, x, tagRules, profileRules, detailsRules,
      render, setStatus, markChanged, shownProfile,
      rememberProfile, resetSearchDetails, revealCreatedRecord,
      viewApi, hl, searchInput, listEl
    } = ctx;

    const actions = {
    setQuery(value) {
      if (value !== state.query) resetSearchDetails();
      state.query = value;
      render();
    },
    toggleDetails(id, tagMatched) {
      const currentlyOpen = detailsRules.isOpen(state.details, id, tagMatched);
      detailsRules.toggle(state.details, id, currentlyOpen);
      const next = !currentlyOpen;
      if (!next && ((state.tagConfirm && state.tagConfirm.id === id) || (state.tagDraft && state.tagDraft.id === id))) {
        state.tagConfirm = null;
        state.tagDraft = null;
        render();
        viewApi.focusDetails(id);
        return;
      }
      const row = listEl.querySelector(`.neo-record[data-id="${CSS.escape(String(id))}"]`);
      const meta = row && row.querySelector('.neo-record-meta');
      const button = row && row.querySelector('.neo-record-details');
      if (!row || !meta || !button) {
        render();
        viewApi.focusDetails(id);
        return;
      }
      const title = row.querySelector('.neo-record-title')?.textContent || '';
      meta.hidden = !next;
      button.setAttribute('aria-expanded', String(next));
      button.setAttribute('aria-label', next
        ? x('Hide details for {title}', { title })
        : x('Show details for {title}', { title }));
      const chevron = button.querySelector('.neo-record-details-chevron');
      if (chevron) chevron.textContent = next ? '▾' : '▸';
      viewApi.focusDetails(id);
    },
    addRecord(folderId) {
      if (state.query) resetSearchDetails();
      state.query = '';
      searchInput.value = '';
      state.draft = { folderId: folderId || null, title: '' };
      state.confirming = null;
      render();
    },
    commitDraft(title, folderId, focusIt = false) {
      const profileId = shownProfile();
      const res = model.addRecord(state.store, title, folderId, Date.now(), [], profileId ? [profileId] : []);
      state.draft = null;
      if (!res.ok) { setStatus(x('A record needs a title.'), 'error'); render(); return; }
      revealCreatedRecord(res.record, focusIt);
    },
    cancelDraft() { state.draft = null; render(); },
    toggleRecord(id) {
      if (state.openRows.has(id)) {
        state.openRows.delete(id);
        detailsRules.forget(state.details, id);
        if (state.tagConfirm && state.tagConfirm.id === id) state.tagConfirm = null;
        if (state.tagDraft && state.tagDraft.id === id) state.tagDraft = null;
      } else state.openRows.add(id);
      render();
    },
    confirmRecord(id) { state.confirming = id; render(); },
    cancelConfirm() { state.confirming = null; render(); },
    deleteRecord(id) {
      model.deleteRecord(state.store, id, Date.now());
      state.confirming = null;
      state.openRows.delete(id);
      detailsRules.forget(state.details, id);
      if (state.tagConfirm && state.tagConfirm.id === id) state.tagConfirm = null;
      if (state.tagDraft && state.tagDraft.id === id) state.tagDraft = null;
      markChanged();
      render();
    },
    setBody(id, body) {
      if (model.setBody(state.store, id, body, Date.now()).ok) markChanged();
    },
    startRecordRename(id) { state.renaming = id; render(); },
    commitRecordRename(id, title) {
      const res = model.renameRecord(state.store, id, title, Date.now());
      state.renaming = null;
      if (!res.ok) setStatus(x('A record needs a title.'), 'error');
      else markChanged();
      render();
    },
    cancelRecordRename() { state.renaming = null; render(); },
    toggleFolder(id) {
      const key = id || 'unsorted';
      if (state.collapsed.has(key)) state.collapsed.delete(key); else state.collapsed.add(key);
      render();
    },
    addFolder(name) {
      const res = model.addFolder(state.store, name, Date.now());
      state.pendingFolder = null;
      if (!res.ok) setStatus(x('A folder with that name already exists.'), 'error');
      else markChanged();
      render();
    },
    startFolderRename(id) { state.pendingFolder = { kind: 'rename', id }; render(); },
    commitFolderRename(id, name) {
      const res = model.renameFolder(state.store, id, name, Date.now());
      state.pendingFolder = null;
      if (!res.ok) setStatus(x('A folder with that name already exists.'), 'error');
      else markChanged();
      render();
    },
    cancelFolderEdit() { state.pendingFolder = null; render(); },
    confirmFolder(id) { state.folderConfirm = id; render(); },
    cancelFolderConfirm() { state.folderConfirm = null; render(); },
    deleteFolder(id) {
      model.deleteFolder(state.store, id, Date.now());
      state.folderConfirm = null;
      state.collapsed.delete(id);
      markChanged();
      render();
    },
    moveRecord(id, folderId) {
      model.moveRecord(state.store, id, folderId, Date.now());
      markChanged();
      render();
    },
    selectProfile(profileId) {
      const next = profileId && model.findProfile(state.store, profileId) ? profileId : null;
      state.profile = next;
      state.pendingProfile = null;
      state.profileConfirm = null;
      rememberProfile(next);
      setStatus('');
      render();
    },
    startProfileAdd() {
      state.pendingProfile = { kind: 'new', value: '' };
      state.profileConfirm = null;
      render();
    },
    profileTyped(text) {
      if (state.pendingProfile) state.pendingProfile.value = text;
    },
    startProfileRename(id) {
      if (!model.findProfile(state.store, id)) return;
      state.pendingProfile = { kind: 'rename', id };
      state.profileConfirm = null;
      render();
    },
    profileNameProblem(name) {
      const clean = profileRules.normalizeName(name);
      if (!clean) return x('A profile needs a name.');
      if (clean.length > profileRules.MAX_NAME) return x('A profile name can be at most 200 characters.');
      if (profileRules.isReserved(name)) return x('“All Records” is reserved for the view that shows every record.');
      if (model.activeProfiles(state.store).some((p) => profileRules.profileKey(p.name) === profileRules.profileKey(name)
        && !(state.pendingProfile && state.pendingProfile.id === p.id))) {
        return x('A profile with that name already exists.');
      }
      return '';
    },
    commitProfileName(name) {
      const problem = actions.profileNameProblem(name);
      if (problem) { setStatus(problem, 'error'); render(); viewApi.focusProfileInput(); return; }
      const res = model.addProfile(state.store, name, Date.now());
      state.pendingProfile = null;
      if (!res.ok) {
        setStatus(res.reason === 'rows' ? x('This library has too many profile records to add another.')
          : res.reason === 'many' ? x('Profiles are full. Delete one you no longer use.')
            : x('That profile was not created.'), 'error');
      }
      else { setStatus(''); markChanged(); }
      render();
      viewApi.focusProfile(res.ok ? res.profile.id : null);
    },
    commitProfileRename(id, name) {
      const problem = actions.profileNameProblem(name);
      if (problem) { setStatus(problem, 'error'); render(); viewApi.focusProfileInput(); return; }
      const current = model.findProfile(state.store, id);
      if (current && profileRules.normalizeName(name) === current.name) {
        state.pendingProfile = null;
        render();
        viewApi.focusProfile(id);
        return;
      }
      const res = model.renameProfile(state.store, id, name, Date.now());
      state.pendingProfile = null;
      if (!res.ok) setStatus(x('That profile was not renamed.'), 'error');
      else { setStatus(''); markChanged(); }
      render();
      viewApi.focusProfile(id);
    },
    cancelProfileEdit() {
      const id = state.pendingProfile && state.pendingProfile.kind === 'rename' ? state.pendingProfile.id : null;
      state.pendingProfile = null;
      render();
      viewApi.focusProfile(id);
    },
    confirmProfileDelete(id) { state.profileConfirm = id; state.pendingProfile = null; render(); },
    cancelProfileDelete() {
      const id = state.profileConfirm;
      state.profileConfirm = null;
      render();
      viewApi.focusProfile(id);
    },
    deleteProfile(id) {
      model.deleteProfile(state.store, id, Date.now());
      state.profileConfirm = null;
      if (state.profile === id) {
        state.profile = null;
        rememberProfile(null);
      }
      setStatus('');
      markChanged();
      render();
      viewApi.focusProfile(state.profile);
    },
    addProfileToRecord(recordId, profileId) {
      const res = model.addProfileToRecord(state.store, recordId, profileId, Date.now());
      if (!res.ok) {
        setStatus(res.reason === 'many'
          ? x('A record can belong to {n} profiles.', { n: profileRules.MAX_PROFILES_PER_RECORD })
          : x('That profile was not added.'), 'error');
      } else { setStatus(''); markChanged(); }
      render();
    },
    removeProfileFromRecord(recordId, profileId) {
      const res = model.removeProfileFromRecord(state.store, recordId, profileId, Date.now());
      if (!res.ok) setStatus(x('That profile was not removed.'), 'error');
      else { setStatus(''); markChanged(); }
      render();
    },
    findTag(text) {
      if (!api.openFind || !api.openFind(text)) setStatus(x('Find is not available'), 'error');
    },
    confirmTag(id, text) { state.tagConfirm = { id, text }; state.tagDraft = null; render(); },
    cancelTag() { state.tagConfirm = null; render(); },
    removeTag(id, text) {
      const res = model.removeTag(state.store, id, text, Date.now());
      state.tagConfirm = null;
      if (res.ok) { markChanged(); hl.schedule(50); }
      render();
    },
    startTagAdd(id) { state.tagDraft = { id, text: '' }; state.tagConfirm = null; render(); },
    tagTyped(text) { if (state.tagDraft) state.tagDraft.text = text; },
    commitTag(id, text) {
      const clean = String(text || '').trim();
      if (!clean) { state.tagDraft = null; render(); return; }
      const res = model.addTag(state.store, id, clean, Date.now());
      state.tagDraft = null;
      if (!res.ok) {
        const why = res.reason === 'many' ? x('A record can have {n} tags.', { n: tagRules.MAX_TAGS })
          : res.reason === 'long' ? x('That tag is too long.')
            : res.reason === 'missing' ? x('That record is gone.')
              : x('That tag was not accepted.');
        setStatus(why, 'error');
      } else { markChanged(); hl.schedule(50); }
      render();
    },
    cancelTagEdit() { state.tagDraft = null; render(); }
    };
    return actions;
  }

  return { create };
});
