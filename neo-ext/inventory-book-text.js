// NEO fork — the book's text as Inventory reads it (adr-026)
//
// Paragraphs, the section each belongs to, and one pass over the chapters a
// reconciliation may need. Read-only: nothing here writes the book.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoInventoryBookText = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function create({ api, order }) {
  // ── the book's text, as the reconciler needs it ──────────────────────────

  function paragraphNodes(bodyEl) {
    return api.paragraphNodes(bodyEl);
  }

  // Core's claiming rule decides a paragraph's section; a ghost has none, but
  // its text still counts when the reconciler looks for a quote.
  function sectionMap(bodyEl) {
    const nodes = paragraphNodes(bodyEl);
    const sections = [];
    let current = null;
    nodes.forEach((node, index) => {
      if (node.classList.contains('scene-break')) { current = null; return; }
      const id = api.sectionFor(bodyEl, node) || '';
      if (id && (!current || current.id !== id)) {
        current = { id, paragraphs: [] };
        sections.push(current);
      }
      if (current) current.paragraphs.push(index);
    });
    return {
      nodes,
      sections,
      forIndex(index) {
        return sections.find((section) => section.paragraphs.includes(index)) || null;
      },
      text(section) {
        if (!section) return '';
        return section.paragraphs.map((index) => nodes[index]?.textContent || '').join(' ');
      }
    };
  }

  function chapterIdOf(bodyEl) {
    return bodyEl.closest('.chapter')?.dataset.id || '';
  }

  function paragraphsFor(bodyEl) {
    return paragraphNodes(bodyEl).map((node) => node.textContent || '');
  }

  function sectionsFor(bodyEl) {
    return sectionMap(bodyEl).sections;
  }

  async function bookTexts(scope = '') {
    const ids = scope ? [scope] : order();
    const chapters = [];
    const unknown = [];
    for (const id of ids) {
      const bodyEl = api.chapterBody(id);
      if (!bodyEl) { unknown.push(id); continue; }
      chapters.push({ id, paragraphs: paragraphsFor(bodyEl), sections: sectionsFor(bodyEl) });
    }
    // A scoped pass is the typed chapter only; the iCloud probe is for whole-book
    // passes, which are the ones that can retire something.
    if (!scope) {
      const unread = await api.unreadChapters();
      const away = unread.ok ? unread.ids : order();
      for (const id of away) if (!unknown.includes(id)) unknown.push(id);
    }
    return { chapters, cards: scope ? [] : api.cardTexts(), unknown };
  }

    return { paragraphNodes, sectionMap, chapterIdOf, paragraphsFor, sectionsFor, bookTexts };
  }

  return { create };
});
