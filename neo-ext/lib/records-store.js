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
  const FORMAT = 1;
  const MAX_TITLE = 200;
  const MAX_BODY = 100000;
  const MAX_FUTURE = 60000;
  const MAX_ITEMS = 20000;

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

  function isObject(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  function stamp(value, now) {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.min(Math.floor(n), now + MAX_FUTURE);
  }

  function cleanId(value) {
    return typeof value === 'string' && value.length > 0 && value.length <= 80 && !/\s/.test(value) ? value : '';
  }

  function cleanFolder(value, now) {
    if (!isObject(value)) return null;
    const id = cleanId(value.id);
    if (!id) return null;
    const deletedAt = stamp(value.deletedAt, now);
    const name = typeof value.name === 'string' ? value.name.trim() : '';
    if (!name && !deletedAt) return null;
    if (name.length > MAX_TITLE) return null;
    return {
      id,
      name,
      nameAt: stamp(value.nameAt, now),
      createdAt: stamp(value.createdAt, now),
      deletedAt
    };
  }

  function tagEvent(tag) {
    return Math.max(Number(tag.at) || 0, Number(tag.removedAt) || 0);
  }

  // The newer event wins for one tag. Equal stamps resolve toward the removal,
  // so an equally old copy cannot revive a tag the writer took away.
  function betterTag(prior, next) {
    if (!prior) return next;
    const a = tagEvent(prior);
    const b = tagEvent(next);
    if (a !== b) return b > a ? next : prior;
    if (next.removedAt && !prior.removedAt) return next;
    return prior;
  }

  function tagList(value, now) {
    const byKey = new Map();
    for (const raw of value) {
      if (!isObject(raw)) continue;
      const text = tagRules.normalizeTag(raw.text);
      if (!text || text.length > tagRules.MAX_TAG) continue;
      const key = tagRules.tagKey(text);
      const next = { text, at: stamp(raw.at, now), removedAt: stamp(raw.removedAt, now) };
      byKey.set(key, betterTag(byKey.get(key), next));
    }
    return [...byKey.values()].sort((a, b) => a.text.localeCompare(b.text));
  }

  // Reading never drops a live tag or a removal mark to fit the limit; the
  // limit is a rule for adding (see addTag).
  function cleanTags(value, now) {
    return Array.isArray(value) ? tagList(value, now) : [];
  }

  function cleanRecord(value, now) {
    if (!isObject(value)) return null;
    const id = cleanId(value.id);
    if (!id) return null;
    const deletedAt = stamp(value.deletedAt, now);
    const title = typeof value.title === 'string' ? value.title.trim() : '';
    const body = typeof value.body === 'string' ? value.body : '';
    if (!title && !deletedAt) return null;
    if (title.length > MAX_TITLE || body.length > MAX_BODY) return null;
    const folderId = value.folderId === null || value.folderId === undefined ? null : cleanId(value.folderId);
    const tags = cleanTags(value.tags, now);
    const profileLinks = profileRules.cleanMemberships(value.profiles, now);
    const titleAt = stamp(value.titleAt, now);
    const bodyAt = stamp(value.bodyAt, now);
    const folderAt = stamp(value.folderAt, now);
    const createdAt = stamp(value.createdAt, now);
    let modifiedAt = Math.max(
      stamp(value.modifiedAt, now),
      titleAt,
      bodyAt,
      folderAt,
      createdAt
    );
    for (const tag of tags) modifiedAt = Math.max(modifiedAt, Number(tag.at) || 0, Number(tag.removedAt) || 0);
    for (const link of profileLinks) modifiedAt = Math.max(modifiedAt, Number(link.at) || 0, Number(link.removedAt) || 0);
    return {
      id,
      folderId: folderId || null,
      title,
      titleAt,
      body,
      bodyAt,
      folderAt,
      createdAt,
      modifiedAt,
      tags,
      profiles: profileLinks,
      deletedAt
    };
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
    if (!isObject(value) || value.format !== FORMAT) return { ok: false, reason: 'format' };
    const foldersIn = value.folders === undefined ? [] : value.folders;
    const recordsIn = value.records === undefined ? [] : value.records;
    const profilesIn = value.profiles === undefined ? [] : value.profiles;
    if (!Array.isArray(foldersIn) || !Array.isArray(recordsIn)) return { ok: false, reason: 'shape' };
    if (foldersIn.length + recordsIn.length > MAX_ITEMS) return { ok: false, reason: 'count' };
    const profileList = profileRules.normalizeProfiles(profilesIn, now);
    if (!profileList.ok) return { ok: false, reason: profileList.reason || 'profiles' };
    const folders = [];
    const records = [];
    for (const raw of foldersIn) {
      const folder = cleanFolder(raw, now);
      if (!folder) return { ok: false, reason: 'folder' };
      folders.push(folder);
    }
    for (const raw of recordsIn) {
      const record = cleanRecord(raw, now);
      if (!record) return { ok: false, reason: 'record' };
      records.push(record);
    }
    const active = new Set(folders.filter((f) => !f.deletedAt).map((f) => f.id));
    for (const record of records) if (record.folderId && !active.has(record.folderId)) record.folderId = null;
    return { ok: true, store: sortStore({ format: FORMAT, folders, records, profiles: profileList.profiles }) };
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

  function newer(a, b, contentKey, stampKey) {
    return (Number(b[stampKey]) || 0) > (Number(a[stampKey]) || 0) ? b[contentKey] : a[contentKey];
  }

  function mergeFolder(a, b) {
    const deadA = Number(a.deletedAt) || 0;
    const deadB = Number(b.deletedAt) || 0;
    const deletedAt = Math.max(deadA, deadB);
    return {
      id: a.id,
      name: newer(a, b, 'name', 'nameAt'),
      nameAt: Math.max(Number(a.nameAt) || 0, Number(b.nameAt) || 0),
      createdAt: Math.min(Number(a.createdAt) || 0, Number(b.createdAt) || 0),
      deletedAt
    };
  }

  function mergeTags(a, b, now) {
    const kept = [...(a || []), ...(b || [])]
      .filter((raw) => raw && tagRules.normalizeTag(raw.text))
      .map((raw) => ({
        text: tagRules.normalizeTag(raw.text),
        at: Number(raw.at) || 0,
        removedAt: Number(raw.removedAt) || 0
      }));
    return tagList(kept, now);
  }

  function mergeRecord(a, b, now) {
    const deadA = Number(a.deletedAt) || 0;
    const deadB = Number(b.deletedAt) || 0;
    if (deadA || deadB) {
      return {
        id: a.id,
        folderId: newer(a, b, 'folderId', 'folderAt'),
        title: newer(a, b, 'title', 'titleAt'),
        titleAt: Math.max(Number(a.titleAt) || 0, Number(b.titleAt) || 0),
        body: newer(a, b, 'body', 'bodyAt'),
        bodyAt: Math.max(Number(a.bodyAt) || 0, Number(b.bodyAt) || 0),
        folderAt: Math.max(Number(a.folderAt) || 0, Number(b.folderAt) || 0),
        createdAt: Math.min(Number(a.createdAt) || 0, Number(b.createdAt) || 0),
        modifiedAt: Math.max(Number(a.modifiedAt) || 0, Number(b.modifiedAt) || 0),
        tags: mergeTags(a.tags, b.tags, now),
        profiles: profileRules.mergeMemberships(a.profiles, b.profiles, now),
        deletedAt: Math.max(deadA, deadB)
      };
    }
    return {
      id: a.id,
      folderId: newer(a, b, 'folderId', 'folderAt'),
      title: newer(a, b, 'title', 'titleAt'),
      titleAt: Math.max(Number(a.titleAt) || 0, Number(b.titleAt) || 0),
      body: newer(a, b, 'body', 'bodyAt'),
      bodyAt: Math.max(Number(a.bodyAt) || 0, Number(b.bodyAt) || 0),
      folderAt: Math.max(Number(a.folderAt) || 0, Number(b.folderAt) || 0),
      createdAt: Math.min(Number(a.createdAt) || 0, Number(b.createdAt) || 0),
      modifiedAt: Math.max(Number(a.modifiedAt) || 0, Number(b.modifiedAt) || 0),
      tags: mergeTags(a.tags, b.tags, now),
      profiles: profileRules.mergeMemberships(a.profiles, b.profiles, now),
      deletedAt: 0
    };
  }

  function merge(left, right, now = Date.now()) {
    const a = normalize(left, now);
    const b = normalize(right, now);
    if (!a.ok || !b.ok) return { ok: false, reason: !a.ok ? a.reason : b.reason };

    const folders = new Map();
    for (const folder of a.store.folders) folders.set(folder.id, folder);
    for (const folder of b.store.folders) {
      const prior = folders.get(folder.id);
      folders.set(folder.id, prior ? mergeFolder(prior, folder) : folder);
    }

    const records = new Map();
    for (const record of a.store.records) records.set(record.id, record);
    for (const record of b.store.records) {
      const prior = records.get(record.id);
      records.set(record.id, prior ? mergeRecord(prior, record, now) : record);
    }

    const profiles = new Map();
    for (const item of a.store.profiles) profiles.set(item.id, item);
    for (const item of b.store.profiles) {
      const prior = profiles.get(item.id);
      profiles.set(item.id, prior ? profileRules.mergeProfile(prior, item) : item);
    }
    // The merged file must satisfy the reader's own cap; otherwise the next
    // read would reject the whole store. Never drop a profile to fit.
    const mergedProfiles = profileRules.normalizeProfiles([...profiles.values()], now);
    if (!mergedProfiles.ok) return { ok: false, reason: mergedProfiles.reason || 'profiles' };

    const active = new Set([...folders.values()].filter((f) => !f.deletedAt).map((f) => f.id));
    for (const record of records.values()) {
      if (record.folderId && !active.has(record.folderId)) record.folderId = null;
    }
    return {
      ok: true,
      store: sortStore({
        format: FORMAT,
        folders: [...folders.values()],
        records: [...records.values()],
        profiles: mergedProfiles.profiles
      })
    };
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
    const cleaned = cleanTags(list, now);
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
