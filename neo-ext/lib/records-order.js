// NEO fork — the record store's ordering rules (adr-026)
//
// Pure: no DOM, no filesystem. One owner for the newest-modified order and
// the two tiebreaks, so the store, the pane, and the renderer cannot drift.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoRecordsOrder = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  // Edits that change a field stamp the record here; reads and merges
  // derive the newest stamp from the field stamps.
  function touch(record, now) {
    if (record) record.modifiedAt = Number(now) || 0;
    return record;
  }

  function byTitleThenId(a, b) {
    return String(a.title || '').localeCompare(String(b.title || ''))
      || String(a.id || '').localeCompare(String(b.id || ''));
  }

  function byNameThenId(a, b) {
    return String(a.name || '').localeCompare(String(b.name || ''))
      || String(a.id || '').localeCompare(String(b.id || ''));
  }

  // The visible list orders each group newest-first; stored order stays title
  // based for the other record scans.
  function sortByModified(records) {
    return [...(Array.isArray(records) ? records : [])].sort((a, b) =>
      (Number(b.modifiedAt) || 0) - (Number(a.modifiedAt) || 0)
      || byTitleThenId(a, b));
  }

  return { touch, byTitleThenId, byNameThenId, sortByModified };
});
