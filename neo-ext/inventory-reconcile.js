// NEO fork — Inventory's anchor reconciliation (adr-026)
//
// Owns when a pass runs, what it reads, the wait while a chapter is in iCloud,
// and the write gate. The ledger rules stay in inventory-ledger.js.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoInventoryReconcile = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const RECONCILE_MS = 1200;

  function create({ state, enabled, setStatus, markChanged, render, load, openBookId, anchorRules, bookTexts, x }) {
    let reconcileTimer = 0;

    async function reconcile(scope = '') {
    if (!state.loaded || !enabled() || !state.store.transactions.length) return;
    const book = state.book;
    const texts = await bookTexts(scope);
    if (state.book !== book || !state.loaded) return;
    if (texts.unknown.length) {
      state.waiting = true;
      setStatus(x('Waiting for a chapter to arrive.'));
      return;
    }
    state.waiting = false;
    if (scope) texts.scope = scope;
    if (state.statusKind !== 'error') setStatus('');
    const out = anchorRules.reconcile(state.store, texts, Date.now());
    if (state.book !== book) return;
    state.store = out.store;
    if (out.changed) markChanged();
  }

  function scheduleReconcile(ms = RECONCILE_MS, scope = '') {
    if (!state.loaded || !enabled()) return;
    clearTimeout(reconcileTimer);
    reconcileTimer = setTimeout(async () => {
      if (state.book !== openBookId()) { await load(); return; }
      await reconcile(scope);
      render();
    }, ms);
  }

  function bookChanged() {
    if (!state.loaded && !state.book) return false;
    if (state.book === openBookId()) return false;
    load();
    return true;
  }

    function cancel() {
      clearTimeout(reconcileTimer);
      reconcileTimer = 0;
    }

    return { reconcile, scheduleReconcile, bookChanged, cancel, RECONCILE_MS };
  }

  return { create };
});
