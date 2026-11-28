// NEO fork — the library-wide record store (adr-005)
//
// Pure: no DOM, no filesystem. Validation and merge are shared by the
// renderer and the main process, so two devices agree on what a record is.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoRecordsStore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  // The tag module is the one owner of tag identity. Without it the store has
  // no honest answer, so it refuses to load instead of guessing with a copy.
  const tagRules = (() => {
    let rules = null;
    try { if (typeof require === 'function') rules = require('./record-tags.js'); } catch { /* browser */ }
    if (!rules && typeof globalThis !== 'undefined') rules = globalThis.NeoRecordTags;
    if (!rules || typeof rules.tagKey !== 'function') throw new Error('records-store needs record-tags.js');
    return rules;
  })();
  // Profiles have one owner too: identity, caps, and membership merge. Without
  // it the store refuses to load rather than guess with a second copy.
  const profileRules = (() => {
    let rules = null;
    try { if (typeof require === 'function') rules = require('./record-profiles.js'); } catch { /* browser */ }
    if (!rules && typeof globalThis !== 'undefined') rules = globalThis.NeoRecordProfiles;
    if (!rules || typeof rules.cleanProfile !== 'function') throw new Error('records-store needs record-profiles.js');
    return rules;
  })();
  // Ordering is one owner too: touch and the two tiebreaks.
  const orderRules = (() => {
    let rules = null;
    try { if (typeof require === 'function') rules = require('./records-order.js'); } catch { /* browser */ }
    if (!rules && typeof globalThis !== 'undefined') rules = globalThis.NeoRecordsOrder;
    if (!rules || typeof rules.touch !== 'function') throw new Error('records-store needs records-order.js');
    return rules;
  })();
  const schema = (() => {
    let rules = null;
    try { if (typeof require === 'function') rules = require('./records-schema.js'); } catch { /* browser */ }
    if (!rules && typeof globalThis !== 'undefined') rules = globalThis.NeoRecordsSchema;
    if (!rules || typeof rules.normalize !== 'function') throw new Error('records-store needs records-schema.js');
    return rules;
  })();
  const { FORMAT, MAX_TITLE, MAX_BODY, MAX_FUTURE, MAX_ITEMS } = schema;

  // Folder name rules and the delete-and-re-home step have their own owner.
  const folderRules = (() => {
    let rules = null;
    try { if (typeof require === 'function') rules = require('./records-folders.js'); } catch { /* browser */ }
    if (!rules && typeof globalThis !== 'undefined') rules = globalThis.NeoRecordsFolders;
    if (!rules || typeof rules.create !== 'function') throw new Error('records-store needs records-folders.js');
    return rules;
  })();
  const tagMutationRules = (() => {
    let rules = null;
    try { if (typeof require === 'function') rules = require('./records-tag-mutations.js'); } catch { /* browser */ }
    if (!rules && typeof globalThis !== 'undefined') rules = globalThis.NeoRecordsTagMutations;
    if (!rules || typeof rules.create !== 'function') throw new Error('records-store needs records-tag-mutations.js');
    return rules;
  })();
  const profileMutationRules = (() => {
    let rules = null;
    try { if (typeof require === 'function') rules = require('./records-profile-mutations.js'); } catch { /* browser */ }
    if (!rules && typeof globalThis !== 'undefined') rules = globalThis.NeoRecordsProfileMutations;
    if (!rules || typeof rules.create !== 'function') throw new Error('records-store needs records-profile-mutations.js');
    return rules;
  })();
  const folderOps = folderRules.create({
    maxTitle: MAX_TITLE,
    newFolder,
    findFolder,
    sortStore,
    touch: orderRules.touch
  });
  const tagOps = tagMutationRules.create({
    findRecord,
    touch: orderRules.touch,
    rules: tagRules
  });
  const profileOps = profileMutationRules.create({
    rules: profileRules,
    newId: cryptoId,
    findRecord,
    findProfile,
    profilesOf,
    activeProfiles,
    sortStore,
    touch: orderRules.touch
  });

  function empty() {
    return { format: FORMAT, folders: [], records: [], profiles: [] };
  }

  // The visible list orders each group newest-first; stored order stays title
  // based for the other record scans.
  function sortByModified(records) {
    return orderRules.sortByModified(records);
  }

  function sortStore(store) {
    store.folders.sort(orderRules.byNameThenId);
    store.records.sort(orderRules.byTitleThenId);
    if (Array.isArray(store.profiles)) profileRules.sortProfiles(store.profiles);
    return store;
  }

  function profilesOf(store) {
    return store && Array.isArray(store.profiles) ? store.profiles : [];
  }

  function normalize(value, now = Date.now()) {
    return schema.normalize(value, now, sortStore);
  }

  function newFolder(name, now = Date.now()) {
    return { id: cryptoId(), name: String(name || '').trim(), nameAt: now, createdAt: now, deletedAt: 0 };
  }

  function newRecord(title, folderId = null, now = Date.now(), tags = [], profileIds = []) {
    const memberships = (Array.isArray(profileIds) ? profileIds : [])
      .map((id) => (typeof id === 'string' ? { id, at: now, removedAt: 0 } : null))
      .filter(Boolean);
    return {
      id: cryptoId(),
      folderId: folderId || null,
      title: String(title || '').trim(),
      titleAt: now,
      body: '',
      bodyAt: now,
      folderAt: now,
      createdAt: now,
      modifiedAt: now,
      tags: Array.isArray(tags) ? tags : [],
      profiles: profileRules.cleanMemberships(memberships, now),
      deletedAt: 0
    };
  }

  function cryptoId() {
    try {
      if (typeof crypto !== 'undefined' && crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    } catch { /* fall through */ }
    return 'r-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function merge(left, right, now = Date.now()) {
    return schema.merge(left, right, now, sortStore);
  }

  function activeFolders(store) {
    return (store.folders || []).filter((f) => !f.deletedAt).sort(orderRules.byNameThenId);
  }

  function activeRecords(store) {
    return (store.records || []).filter((r) => !r.deletedAt).sort(orderRules.byTitleThenId);
  }

  function activeProfiles(store) {
    return profileRules.activeProfiles(profilesOf(store));
  }

  function findProfile(store, id) {
    return profileRules.findProfile(profilesOf(store), id);
  }

  // The live profiles a record belongs to, in the profiles' own name order.
  function recordProfiles(store, record) {
    const live = profileRules.activeProfileIds(profilesOf(store));
    const ids = new Set(profileRules.activeMemberships(record, live));
    return activeProfiles(store).filter((profile) => ids.has(profile.id));
  }

  function recordsInProfile(store, profileId) {
    return profileRules.recordsInProfile(store.records, profilesOf(store), profileId);
  }


  function activeTags(record) {
    return tagRules.activeTags(record);
  }

  function tagExists(store, text) {
    const key = tagRules.tagKey(text);
    if (!key) return false;
    return activeRecords(store).some((rec) => activeTags(rec).some((tag) => tagRules.tagKey(tag) === key));
  }

  function recordsWithTag(store, text) {
    const key = tagRules.tagKey(text);
    if (!key) return [];
    return activeRecords(store).filter((rec) => activeTags(rec).some((tag) => tagRules.tagKey(tag) === key));
  }

  // Every distinct active tag in the library, in the order the store lists its
  // records. Bounded by the paint bound so the eye and the matcher agree.
  function storeTags(store) {
    const seen = new Set();
    const out = [];
    for (const rec of activeRecords(store)) {
      for (const tag of activeTags(rec)) {
        const key = tagRules.tagKey(tag);
        if (!key || seen.has(key)) continue;
        if (out.length >= tagRules.MAX_MATCH_TAGS) return out;
        seen.add(key);
        out.push(tag);
      }
    }
    return out;
  }

  function addTag(store, id, text, now) {
    return tagOps.addTag(store, id, text, now);
  }

  function removeTag(store, id, text, now) {
    return tagOps.removeTag(store, id, text, now);
  }

  function findRecord(store, id) {
    return (store.records || []).find((r) => r.id === id && !r.deletedAt) || null;
  }

  function findFolder(store, id) {
    return (store.folders || []).find((f) => f.id === id && !f.deletedAt) || null;
  }

  function folderOf(store, record) {
    return record && record.folderId && findFolder(store, record.folderId) ? record.folderId : null;
  }

  function addRecord(store, title, folderId = null, now = Date.now(), tags = [], profileIds = []) {
    const clean = String(title || '').trim();
    if (!clean) return { ok: false, reason: 'title' };
    if (clean.length > MAX_TITLE) return { ok: false, reason: 'title' };
    if (folderId && !findFolder(store, folderId)) folderId = null;
    const list = Array.isArray(tags) ? tags.map((tag) => (typeof tag === 'string' ? { text: tag, at: now, removedAt: 0 } : tag)) : [];
    const cleaned = schema.cleanTags(list, now);
    if (list.length && !cleaned.length) return { ok: false, reason: 'tag' };
    if (cleaned.filter((tag) => !tag.removedAt).length > tagRules.MAX_TAGS) return { ok: false, reason: 'many' };
    const wanted = [...new Set((Array.isArray(profileIds) ? profileIds : [])
      .map((id) => profileRules.cleanId(id))
      .filter((id) => id && findProfile(store, id)))];
    if (wanted.length > profileRules.MAX_PROFILES_PER_RECORD) return { ok: false, reason: 'many' };
    const record = newRecord(clean, folderId, now, cleaned, wanted);
    store.records.push(record);
    sortStore(store);
    return { ok: true, record };
  }

  function deleteRecord(store, id, now = Date.now()) {
    const record = findRecord(store, id);
    if (!record) return { ok: false, reason: 'missing' };
    record.deletedAt = now;
    return { ok: true };
  }

  function renameRecord(store, id, title, now = Date.now()) {
    const record = findRecord(store, id);
    const clean = String(title || '').trim();
    if (!record) return { ok: false, reason: 'missing' };
    if (!clean || clean.length > MAX_TITLE) return { ok: false, reason: 'title' };
    if (clean === record.title) return { ok: true };
    record.title = clean;
    record.titleAt = now;
    orderRules.touch(record, now);
    sortStore(store);
    return { ok: true };
  }

  function setBody(store, id, body, now = Date.now()) {
    const record = findRecord(store, id);
    const text = String(body === undefined || body === null ? '' : body);
    if (!record) return { ok: false, reason: 'missing' };
    if (text.length > MAX_BODY) return { ok: false, reason: 'body' };
    if (text === record.body) return { ok: true };
    record.body = text;
    record.bodyAt = now;
    orderRules.touch(record, now);
    return { ok: true };
  }

  function moveRecord(store, id, folderId, now = Date.now()) {
    const record = findRecord(store, id);
    if (!record) return { ok: false, reason: 'missing' };
    const target = folderId && findFolder(store, folderId) ? folderId : null;
    if ((record.folderId || null) === target) return { ok: true };
    record.folderId = target;
    record.folderAt = now;
    orderRules.touch(record, now);
    return { ok: true };
  }

  function addProfile(store, name, now) {
    return profileOps.addProfile(store, name, now);
  }

  function renameProfile(store, id, name, now) {
    return profileOps.renameProfile(store, id, name, now);
  }

  function deleteProfile(store, id, now) {
    return profileOps.deleteProfile(store, id, now);
  }

  function addProfileToRecord(store, recordId, profileId, now) {
    return profileOps.addProfileToRecord(store, recordId, profileId, now);
  }

  function removeProfileFromRecord(store, recordId, profileId, now) {
    return profileOps.removeProfileFromRecord(store, recordId, profileId, now);
  }

  function addFolder(store, name, now) {
    return folderOps.addFolder(store, name, now);
  }

  function renameFolder(store, id, name, now) {
    return folderOps.renameFolder(store, id, name, now);
  }

  function deleteFolder(store, id, now) {
    return folderOps.deleteFolder(store, id, now);
  }

  return {
    FORMAT, MAX_TITLE, MAX_BODY, MAX_FUTURE, MAX_ITEMS,
    empty, normalize, merge, newFolder, newRecord,
    activeFolders, activeRecords, activeTags, tagExists, recordsWithTag, storeTags, addTag, removeTag, findRecord, findFolder, folderOf,
    activeProfiles, findProfile, recordProfiles, recordsInProfile, sortByModified,
    addProfile, renameProfile, deleteProfile, addProfileToRecord, removeProfileFromRecord,
    addRecord, deleteRecord, renameRecord, setBody, moveRecord,
    addFolder, renameFolder, deleteFolder,
    sortStore
  };
});
