// NEO fork — the feature hooks a selection feeds (adr-026)
//
// The phrase side-channel for Records and Inventory, the per-feature captures,
// and the ghost/placeholder gate. word-context.js keeps the selection itself.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoWordContextHooks = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const TAG_MAX = 120;

  function create({ bridge, moreAllowed, maxPhrase }) {
    const MAX_PHRASE = Number(maxPhrase) || TAG_MAX;
    let phraseStored = false;
    let lastAnchor = null;
    let lastPhrase = '';

    function clearPhrase() {
      const api = bridge();
      if (!api || !phraseStored) return;
      phraseStored = false;
      if (typeof api.clearContextPhrase === 'function') api.clearContextPhrase();
    }

    function recordsReady() {
      return !!(window.NeoRecords && typeof window.NeoRecords.tagReady === 'function' && window.NeoRecords.tagReady());
    }

    function hasTag(text) {
      if (!recordsReady()) return false;
      try { return !!(window.NeoRecords && typeof window.NeoRecords.tagExists === 'function' && window.NeoRecords.tagExists(text)); } catch { return false; }
    }

    function inventoryReady() {
      try { return !!(window.NeoInventory && typeof window.NeoInventory.canRecord === 'function' && window.NeoInventory.canRecord()); } catch { return false; }
    }

    // What the selection was: the phrase, the paragraph it stays inside, and the
    // range. Each feature asks its own provider for what it needs; records needs
    // its tag index, Inventory its anchor, and neither disables the other.
    function selectionContext(event) {
      if (!moreAllowed()) return null;
      const body = event.target && event.target.closest && event.target.closest('.chapter-body');
      if (!body || !body.isContentEditable) return null;
      const selection = window.getSelection();
      if (!selection || !selection.rangeCount || selection.isCollapsed) return null;
      const text = selection.toString().replace(/\s+/g, ' ').trim();
      if (!text || text.length > MAX_PHRASE || /[\r\n]/.test(selection.toString())) return null;
      try {
        const range = selection.getRangeAt(0);
        const element = (node) => (node && node.nodeType === Node.TEXT_NODE ? node.parentElement : node);
        const start = element(range.startContainer)?.closest('p, li, h1, h2, h3, h4, h5, h6');
        const end = element(range.endContainer)?.closest('p, li, h1, h2, h3, h4, h5, h6');
        if (!start || start !== end) return null;
        return { phrase: text, body, paragraphEl: start, range };
      } catch { return null; }
    }

    function anchorFor(context) {
      try {
        if (!context || !window.NeoInventory || typeof window.NeoInventory.selectionAnchor !== 'function') return null;
        return window.NeoInventory.selectionAnchor(context);
      } catch { return null; }
    }

    function storePhrase(context, rephrase, grammar) {
      const api = bridge();
      if (!api || typeof api.setContextPhrase !== 'function') return;
      const anchor = anchorFor(context);
      lastAnchor = anchor;
      lastPhrase = context ? context.phrase : '';
      // A placeholder paragraph has no anchor, so Inventory has nothing to offer.
      api.setContextPhrase(
        context ? context.phrase : '',
        context ? hasTag(context.phrase) : false,
        anchor,
        !!anchor && inventoryReady(),
        !!context && recordsReady(),
        !!rephrase,
        !!grammar
      );
      phraseStored = true;
    }

    // The paragraph/neighbour capture each feature needs, made while the
    // selection still exists. A lexical feature must never break the menu.
    function captureFeatures(full) {
      let rephrase = false;
      try {
        rephrase = !!(window.NeoRephrase && window.NeoRephrase.capture
          ? window.NeoRephrase.capture(full) : false);
      } catch { rephrase = false; }
      let grammar = false;
      try {
        grammar = !!(window.NeoGrammar && window.NeoGrammar.capture
          ? window.NeoGrammar.capture(full) : false);
      } catch { grammar = false; }
      return { rephrase, grammar };
    }

    // AI Dictionary reads the paragraph and the neighbours; capture them now,
    // while the selection still exists, and never keep its range.
    function captureDictionary(found) {
      try {
        if (window.NeoAiDictionary && typeof window.NeoAiDictionary.capture === 'function') {
          window.NeoAiDictionary.capture(found.word, found.range);
        }
      } catch { /* a lexical feature must not break the menu */ }
    }

    // A ghost paragraph is a placeholder, not prose; lexical tools must not
    // offer to describe words the writer has not written yet.
    function isGhost(found) {
      try {
        const node = found.range && found.range.startContainer;
        const element = node && node.nodeType === 3 ? node.parentElement : node;
        const block = element && element.closest ? element.closest('p, li, h1, h2, h3, h4, h5, h6') : null;
        return !!(block && block.classList && block.classList.contains('ghost'));
      } catch { return false; }
    }

    function last() {
      return { phrase: lastPhrase, anchor: lastAnchor };
    }

    return { clearPhrase, selectionContext, anchorFor, storePhrase, captureFeatures, captureDictionary, isGhost, last, inventoryReady };
  }

  return { create };
});
