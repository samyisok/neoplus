// NEO fork — profile mutations for the record store (adr-026)
//
// Pure: no DOM, no filesystem. Profile identity and merge stay in
// record-profiles.js; this module owns the store's create/rename/delete and
// membership commands.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoRecordsProfileMutations = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function create({ rules, newId, findRecord, findProfile, profilesOf, activeProfiles, sortStore, touch }) {
    function duplicateProfileName(store, name, exceptId) {
      const key = rules.profileKey(name);
      if (!key || rules.isReserved(name)) return true;
      return activeProfiles(store).some((p) => p.id !== exceptId && rules.profileKey(p.name) === key);
    }

    function addProfile(store, name, now = Date.now()) {
      const clean = rules.normalizeName(name);
      if (!clean || clean.length > rules.MAX_NAME || duplicateProfileName(store, clean)) {
        return { ok: false, reason: 'name' };
      }
      if (profilesOf(store).length >= rules.MAX_PROFILE_ROWS) return { ok: false, reason: 'rows' };
      if (!rules.canAddProfile(profilesOf(store))) return { ok: false, reason: 'many' };
      const profile = {
        id: newId(),
        name: clean,
        nameAt: now,
        createdAt: now,
        deletedAt: 0
      };
      if (!Array.isArray(store.profiles)) store.profiles = [];
      store.profiles.push(profile);
      sortStore(store);
      return { ok: true, profile };
    }

    function renameProfile(store, id, name, now = Date.now()) {
      const profile = findProfile(store, id);
      const clean = rules.normalizeName(name);
      if (!profile) return { ok: false, reason: 'missing' };
      if (!clean || clean.length > rules.MAX_NAME || duplicateProfileName(store, clean, id)) {
        return { ok: false, reason: 'name' };
      }
      profile.name = clean;
      profile.nameAt = now;
      sortStore(store);
      return { ok: true };
    }

    // A deleted profile leaves every membership in place: the records keep
    // their ids, and a profile that comes back with the same name is new.
    function deleteProfile(store, id, now = Date.now()) {
      const profile = findProfile(store, id);
      if (!profile) return { ok: false, reason: 'missing' };
      profile.deletedAt = now;
      return { ok: true };
    }

    function addProfileToRecord(store, recordId, profileId, now = Date.now()) {
      const record = findRecord(store, recordId);
      if (!record) return { ok: false, reason: 'missing' };
      if (!findProfile(store, profileId)) return { ok: false, reason: 'profile' };
      if (!Array.isArray(record.profiles)) record.profiles = [];
      const existing = record.profiles.find((m) => m.id === profileId);
      if (existing && !existing.removedAt) return { ok: true, existing: true };
      const live = rules.activeMemberships(record, rules.activeProfileIds(profilesOf(store)));
      if (live.length >= rules.MAX_PROFILES_PER_RECORD) return { ok: false, reason: 'many' };
      if (existing) {
        existing.at = now;
        existing.removedAt = 0;
      } else {
        record.profiles.push({ id: profileId, at: now, removedAt: 0 });
        record.profiles.sort((a, b) => a.id.localeCompare(b.id));
      }
      touch(record, now);
      return { ok: true };
    }

    function removeProfileFromRecord(store, recordId, profileId, now = Date.now()) {
      const record = findRecord(store, recordId);
      if (!record) return { ok: false, reason: 'missing' };
      const membership = (record.profiles || []).find((m) => m.id === profileId && !m.removedAt);
      if (!membership) return { ok: false, reason: 'missing' };
      membership.removedAt = now;
      touch(record, now);
      return { ok: true };
    }

    return { duplicateProfileName, addProfile, renameProfile, deleteProfile, addProfileToRecord, removeProfileFromRecord };
  }

  return { create };
});
