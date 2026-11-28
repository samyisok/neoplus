// NEO fork — folder mutations for the record store (adr-026)
//
// Pure: no DOM, no filesystem. One owner for the folder name rules and for
// what a deleted folder does to the records that lived in it.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoRecordsFolders = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  // The store hands in its identity, lookup, ordering, and stamp helpers, so
  // this module never needs a second copy of them.
  function create({ maxTitle, newFolder, findFolder, sortStore, touch }) {
    function duplicateName(store, name, exceptId) {
      const clean = String(name || '').trim().toLocaleLowerCase();
      if (!clean || clean === 'unsorted') return true;
      return (store.folders || []).some((f) => !f.deletedAt && f.id !== exceptId && f.name.toLocaleLowerCase() === clean);
    }

    function addFolder(store, name, now = Date.now()) {
      const clean = String(name || '').trim();
      if (!clean || clean.length > maxTitle || duplicateName(store, clean)) return { ok: false, reason: 'name' };
      const folder = newFolder(clean, now);
      store.folders.push(folder);
      sortStore(store);
      return { ok: true, folder };
    }

    function renameFolder(store, id, name, now = Date.now()) {
      const folder = findFolder(store, id);
      const clean = String(name || '').trim();
      if (!folder) return { ok: false, reason: 'missing' };
      if (!clean || clean.length > maxTitle || duplicateName(store, clean, id)) return { ok: false, reason: 'name' };
      folder.name = clean;
      folder.nameAt = now;
      sortStore(store);
      return { ok: true };
    }

    // The words are never lost: the records stay, in Unsorted.
    function deleteFolder(store, id, now = Date.now()) {
      const folder = findFolder(store, id);
      if (!folder) return { ok: false, reason: 'missing' };
      folder.deletedAt = now;
      for (const record of store.records) {
        if (record.folderId === id) {
          record.folderId = null;
          record.folderAt = now;
          touch(record, now);
        }
      }
      return { ok: true };
    }

    return { duplicateName, addFolder, renameFolder, deleteFolder };
  }

  return { create };
});
