// NEO fork — record metadata disclosure state (adr-023)
//
// Pure: no DOM, no storage. One state object holds the records the writer
// opened and the records they closed while a tag search wanted to open them.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoRecordDetails = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function empty() {
    return { open: new Set(), closed: new Set() };
  }

  function isOpen(state, id, tagMatched) {
    if (!state || !state.open || !state.closed || !id) return false;
    return state.open.has(id) || (!!tagMatched && !state.closed.has(id));
  }

  // The row passes what the writer is looking at, so a tag match that is
  // already showing closes rather than being opened twice.
  function toggle(state, id, currentlyOpen) {
    if (!state || !state.open || !state.closed || !id) return;
    if (currentlyOpen) {
      state.open.delete(id);
      state.closed.add(id);
    } else {
      state.open.add(id);
      state.closed.delete(id);
    }
  }

  function forget(state, id) {
    if (!state || !state.open || !state.closed || !id) return;
    state.open.delete(id);
    state.closed.delete(id);
  }

  function resetSearch(state) {
    if (state && state.closed) state.closed.clear();
  }

  function clear(state) {
    if (!state) return;
    if (state.open) state.open.clear();
    if (state.closed) state.closed.clear();
  }

  return { empty, isOpen, toggle, forget, resetSearch, clear };
});
