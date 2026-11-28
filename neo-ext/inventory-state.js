// NEO fork — Inventory's load and save queue (adr-026)
//
// Owns the ledger read, the per-book pending saves, and the retry. The pane
// keeps the view; the reconciler owns anchors.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoInventoryState = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const SAVE_MS = 600;

  function create({ state, model, bridge, x, enabled, openBookId, setStatus, render, reconcile }) {
    let saveTimer = 0;
  let loadToken = 0;

  async function load() {
    if (!enabled()) { state.loaded = false; render(); return false; }
    const id = openBookId();
    if (pending.size) await flush();
    const token = ++loadToken;
    // Nothing may be written for the new book until its ledger is in hand.
    state.loaded = false;
    if (id !== state.book) {
      state.store = model.empty();
      state.item = null;
      state.confirming = null;
    }
    state.book = id;
    if (!id) { state.store = model.empty(); state.loaded = false; render(); return false; }
    if (!bridge.inventoryRead) { state.readOnly = true; setStatus(x('Inventory is not available in this build'), 'error'); render(); return false; }
    let res;
    try { res = await bridge.inventoryRead(id); } catch (err) { res = { ok: false, reason: String(err && err.message || err) }; }
    if (token !== loadToken || id !== openBookId()) return false;
    if (!res || !res.ok) {
      state.loaded = false;
      state.readOnly = true;
      const why = res && res.reason === 'cloud' ? x('Inventory is in iCloud and not available yet.')
        : res && res.reason === 'large' ? x('Inventory could not be read: the ledger is too large.')
          : res && res.reason === 'unreadable' ? x('Inventory could not be read. The ledger has been left untouched.')
            : x('Inventory could not be read.');
      setStatus(why, 'error');
      render();
      return false;
    }
    state.store = res.store;
    state.loaded = true;
    state.readOnly = false;
    setStatus('');
    await reconcile();
    render();
    return true;
  }

  // A pending save belongs to the book it was recorded in. The stores are held
  // by reference: loading another book replaces state.store, never this one.
  const pending = new Map();

  function markChanged() {
    pending.set(state.book, state.store);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, SAVE_MS);
  }

  let flushChain = Promise.resolve();

  function flush() {
    flushChain = flushChain.then(doFlush, doFlush);
    return flushChain;
  }

  async function doFlush() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    if (!pending.size) return;
    if (!bridge.inventoryWrite) { setStatus(x('Inventory is not available in this build'), 'error'); return; }
    while (pending.size) {
      const [book, store] = pending.entries().next().value;
      pending.delete(book);
      let res;
      try { res = await bridge.inventoryWrite(book, store); } catch (err) { res = { ok: false, reason: String(err && err.message || err) }; }
      if (!res || !res.ok) {
        // Keep the words for a retry; never trade them for a quiet failure. A
        // newer recording for the same book must not be replaced by this one.
        if (!pending.has(book)) pending.set(book, store);
        const why = res && res.reason === 'large' ? x('Inventory could not be saved: the ledger is too large.')
          : res && res.reason === 'unreadable' ? x('Inventory could not be saved. The ledger has been left untouched.')
            : res && res.reason === 'cloud' ? x('Inventory is in iCloud and cannot be saved yet.')
              : x('Inventory could not be saved.');
        setStatus(why, 'error');
        setTimeout(flush, 3000);
        return;
      }
      const merged = model.merge(res.store, store, Date.now());
      if (state.book === book && state.store === store && merged.ok) state.store = merged.store;
    }
    if (!state.waiting) state.statusKind = '';
    if (!state.waiting) setStatus('');
    render();
  }

    function cancel() {
      clearTimeout(saveTimer);
      saveTimer = 0;
    }

    return { load, markChanged, flush, cancel };
  }

  return { create };
});
