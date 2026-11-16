// NEO fork — what a record profile and a membership are (adr-022)
//
// Pure: no DOM, no filesystem. The records store delegates profile identity,
// validation, caps, and merge here; the store owns name uniqueness and the
// mutations, just as record-tags.js owns tag identity.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoRecordProfiles = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const MAX_PROFILES = 200;
  const MAX_PROFILE_ROWS = 2000;
  const MAX_PROFILES_PER_RECORD = 50;
  const MAX_NAME = 200;
  const MAX_FUTURE = 60000;
  const RESERVED = 'all records';

  function isObject(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  function stamp(value, now) {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.min(Math.floor(n), now + MAX_FUTURE);
  }

  function normalizeName(text) {
    return typeof text === 'string' ? text.trim() : '';
  }

  function profileKey(text) {
    return normalizeName(text).toLocaleLowerCase();
  }

  function isReserved(text) {
    return profileKey(text) === RESERVED;
  }

  function cleanId(value) {
    return typeof value === 'string' && value.length > 0 && value.length <= 80 && !/\s/.test(value) ? value : '';
  }

  function cleanProfile(value, now) {
    if (!isObject(value)) return null;
    const id = cleanId(value.id);
    if (!id) return null;
    const deletedAt = stamp(value.deletedAt, now);
    const name = normalizeName(value.name);
    if (!name && !deletedAt) return null;
    if (name.length > MAX_NAME) return null;
    return {
      id,
      name,
      nameAt: stamp(value.nameAt, now),
      createdAt: stamp(value.createdAt, now),
      deletedAt
    };
  }

  function sortProfiles(list) {
    return list.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  }

  // The newest event wins. Equal stamps resolve toward removal, so a copy
  // cannot revive a profile the writer took away.
  function mergeProfile(a, b) {
    const newest = (Number(b.nameAt) || 0) > (Number(a.nameAt) || 0) ? b : a;
    const other = newest === b ? a : b;
    return {
      id: a.id,
      name: newest.name || other.name,
      nameAt: Math.max(Number(a.nameAt) || 0, Number(b.nameAt) || 0),
      createdAt: Math.min(Number(a.createdAt) || 0, Number(b.createdAt) || 0),
      deletedAt: Math.max(Number(a.deletedAt) || 0, Number(b.deletedAt) || 0)
    };
  }

  function mergeProfiles(a, b) {
    const byId = new Map();
    for (const raw of [...a, ...b]) {
      const prior = byId.get(raw.id);
      byId.set(raw.id, prior ? mergeProfile(prior, raw) : raw);
    }
    return sortProfiles([...byId.values()]);
  }

  // Reading never drops a live profile to fit a limit; the caps are add rules.
  function normalizeProfiles(value, now = Date.now()) {
    if (value === undefined || value === null) return { ok: true, profiles: [] };
    if (!Array.isArray(value)) return { ok: false, reason: 'profiles' };
    if (value.length > MAX_PROFILE_ROWS) return { ok: false, reason: 'profiles' };
    const list = [];
    for (const raw of value) {
      const profile = cleanProfile(raw, now);
      if (profile) list.push(profile);
    }
    return { ok: true, profiles: mergeProfiles([], list) };
  }

  function activeProfiles(list) {
    return sortProfiles((Array.isArray(list) ? list : []).filter((p) => p && !p.deletedAt));
  }

  function findProfile(list, id) {
    if (!id) return null;
    return (Array.isArray(list) ? list : []).find((p) => p.id === id && !p.deletedAt) || null;
  }

  function canAddProfile(list) {
    const rows = Array.isArray(list) ? list : [];
    if (rows.length >= MAX_PROFILE_ROWS) return false;
    return activeProfiles(rows).length < MAX_PROFILES;
  }

  function membershipEvent(membership) {
    return Math.max(Number(membership.at) || 0, Number(membership.removedAt) || 0);
  }

  function betterMembership(prior, next) {
    if (!prior) return next;
    const a = membershipEvent(prior);
    const b = membershipEvent(next);
    if (a !== b) return b > a ? next : prior;
    if (next.removedAt && !prior.removedAt) return next;
    return prior;
  }

  function cleanMemberships(value, now = Date.now()) {
    if (!Array.isArray(value)) return [];
    const byId = new Map();
    for (const raw of value) {
      if (!isObject(raw)) continue;
      const id = cleanId(raw.id);
      if (!id) continue;
      const at = stamp(raw.at, now);
      const removedAt = stamp(raw.removedAt, now);
      if (!at && !removedAt) continue;
      const next = { id, at, removedAt };
      byId.set(id, betterMembership(byId.get(id), next));
    }
    return [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
  }

  function mergeMemberships(a, b, now = Date.now()) {
    return cleanMemberships([...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])], now);
  }

  function activeMemberships(record, activeIds) {
    const live = activeIds instanceof Set ? activeIds : new Set(activeIds || []);
    return (record && Array.isArray(record.profiles) ? record.profiles : [])
      .filter((m) => m && m.at && !m.removedAt && live.has(m.id))
      .map((m) => m.id);
  }

  function activeProfileIds(list) {
    return new Set(activeProfiles(list).map((p) => p.id));
  }

  // `profileId` null means All Records. Only active records with a live
  // membership on a live profile can appear under a profile.
  function recordsInProfile(records, list, profileId) {
    const activeRecords = (Array.isArray(records) ? records : []).filter((r) => r && !r.deletedAt);
    if (!profileId) return activeRecords;
    const live = activeProfileIds(list);
    if (!live.has(profileId)) return [];
    return activeRecords.filter((r) => activeMemberships(r, live).includes(profileId));
  }

  return {
    MAX_PROFILES, MAX_PROFILE_ROWS, MAX_PROFILES_PER_RECORD, MAX_NAME, MAX_FUTURE,
    cleanId, normalizeName, profileKey, isReserved,
    cleanProfile, sortProfiles, mergeProfile, mergeProfiles, normalizeProfiles,
    activeProfiles, findProfile, canAddProfile,
    cleanMemberships, mergeMemberships, activeMemberships, activeProfileIds,
    recordsInProfile
  };
});
