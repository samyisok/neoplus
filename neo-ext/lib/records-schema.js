// NEO fork — the record file's shape, validation, and merge (adr-026)
//
// Pure: no DOM, no filesystem. The store keeps the aggregate's commands; this
// module owns what a valid file is and how two copies become one.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoRecordsSchema = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const tagRules = (() => {
    let rules = null;
    try { if (typeof require === 'function') rules = require('./record-tags.js'); } catch { /* browser */ }
    if (!rules && typeof globalThis !== 'undefined') rules = globalThis.NeoRecordTags;
    if (!rules || typeof rules.tagKey !== 'function') throw new Error('records-schema needs record-tags.js');
    return rules;
  })();
  const profileRules = (() => {
    let rules = null;
    try { if (typeof require === 'function') rules = require('./record-profiles.js'); } catch { /* browser */ }
    if (!rules && typeof globalThis !== 'undefined') rules = globalThis.NeoRecordProfiles;
    if (!rules || typeof rules.cleanProfile !== 'function') throw new Error('records-schema needs record-profiles.js');
    return rules;
  })();
  const FORMAT = 1;
  const MAX_TITLE = 200;
  const MAX_BODY = 100000;
  const MAX_FUTURE = 60000;
  const MAX_ITEMS = 20000;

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

  function normalize(value, now = Date.now(), sort = (store) => store) {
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
    return { ok: true, store: sort({ format: FORMAT, folders, records, profiles: profileList.profiles }) };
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

  function merge(left, right, now = Date.now(), sort = (store) => store) {
    const a = normalize(left, now, sort);
    const b = normalize(right, now, sort);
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
      store: sort({
        format: FORMAT,
        folders: [...folders.values()],
        records: [...records.values()],
        profiles: mergedProfiles.profiles
      })
    };
  }

  return {
    FORMAT, MAX_TITLE, MAX_BODY, MAX_FUTURE, MAX_ITEMS,
    isObject, stamp, cleanId, cleanFolder, tagEvent, betterTag, tagList, cleanTags, cleanRecord,
    normalize, newer, mergeFolder, mergeTags, mergeRecord, merge
  };
});
