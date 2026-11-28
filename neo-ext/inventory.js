// NEO fork — Inventory in the right-hand pane (adr-008)
//
// The pane's third view: balances as of the open chapter, one log per item, and
// the modal that records a transaction against a selected phrase. The ledger is
// the book's; the page is only read, never written.

'use strict';

(function () {
  const model = window.NeoInventoryLedger;
  const anchorRules = window.NeoInventoryAnchor;
  const api = window.NeoExtApi;
  const bookTextFactory = window.NeoInventoryBookText;
  const reconcileFactory = window.NeoInventoryReconcile;
  const logFactory = window.NeoInventoryLog;
  const modalFactory = window.NeoInventoryModal;
  const stateFactory = window.NeoInventoryState;
  if (!model || !anchorRules || !api || !bookTextFactory || !reconcileFactory || !logFactory || !modalFactory || !stateFactory) return;

  const bridge = window.NeoForkNative || {};
  const x = (s, vars) => (window.NeoExt && typeof window.NeoExt.x === 'function' ? window.NeoExt.x(s, vars) : s);
  const DEFAULT_CATEGORY = model.DEFAULT_CATEGORY;

  const state = {
    store: model.empty(),
    book: '',
    loaded: false,
    readOnly: false,
    status: '',
    statusKind: '',
    item: null,
    folded: new Set(),
    confirming: null,
    modal: null,
    waiting: false
  };


  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  const view = el('section', 'neo-inventory-view');
  view.id = 'neo-inventory-view';
  view.hidden = true;
  const head = el('div', 'neo-inv-head');
  const where = el('div', 'neo-inv-where');
  where.id = 'neo-inventory-where';
  const status = el('div', 'neo-inv-status');
  status.id = 'neo-inventory-status';
  status.hidden = true;
  head.append(where, status);
  const body = el('div', 'neo-inv-body');
  body.id = 'neo-inventory-body';
  view.append(head, body);

  const modalHost = el('div', 'neo-inv-backdrop');
  modalHost.id = 'neo-inventory-modal';
  modalHost.hidden = true;
  modalHost.className = 'modal-backdrop neo-inv-backdrop';
  modalHost.setAttribute('role', 'dialog');
  modalHost.setAttribute('aria-modal', 'true');
  modalHost.setAttribute('aria-labelledby', 'neo-inv-modal-title');

  const numberText = (value) => {
    const n = Math.round(Number(value) * 100) / 100;
    return n > 0 ? '+' + String(n) : String(n);
  };

  function setStatus(text, kind = '') {
    state.status = text || '';
    state.statusKind = kind;
    status.hidden = !state.status;
    status.textContent = state.status;
    status.classList.toggle('is-error', kind === 'error');
  }

  function openBookId() {
    return api.bookId();
  }

  function chapterId() {
    return api.currentChapter();
  }

  function order() {
    return api.chapterOrder();
  }

  function chapterName(id) {
    return api.chapterTitle(id) || api.chapterNameOf(id) || x('Chapter');
  }

  function active() {
    return !view.hidden;
  }

  function enabled() {
    try { return !!(api.moreFeatures() && api.bookId()); } catch { return false; }
  }

  // ── the book's text, as the reconciler needs it ──────────────────────────

  const bookText = bookTextFactory.create({ api, order });
  const { sectionMap, chapterIdOf, bookTexts } = bookText;
  let persist = null;
  const reconcileApi = reconcileFactory.create({
    state, enabled, setStatus,
    markChanged: (...args) => persist.markChanged(...args),
    render,
    load: (...args) => persist.load(...args),
    openBookId, anchorRules, bookTexts, x
  });
  const { reconcile, scheduleReconcile, bookChanged } = reconcileApi;
  persist = stateFactory.create({
    state, model, bridge, x, enabled, openBookId, setStatus, render, reconcile
  });
  const { load, markChanged, flush } = persist;

  // ── view ─────────────────────────────────────────────────────────────────

  let renderedChapter = null;

  function render() {
    if (!active()) return;
    const asOf = chapterId();
    renderedChapter = asOf;
    where.textContent = asOf ? x('As of {chapter}', { chapter: chapterName(asOf) }) : x('Whole book');
    body.innerHTML = '';
    if (!state.loaded && state.status) return;
    const sums = new Map(model.balances(state.store, order(), asOf || null).map((row) => [row.itemId, row.amount]));
    const items = model.activeItems(state.store);
    if (!items.length) {
      body.appendChild(el('p', 'neo-inv-empty', x('No inventory yet. Select a phrase in a chapter and choose Inventory…')));
      return;
    }
    const groups = new Map();
    for (const item of items) {
      const category = item.category || DEFAULT_CATEGORY;
      if (!groups.has(category)) groups.set(category, []);
      groups.get(category).push(item);
    }
    for (const [category, list] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      const folded = state.folded.has(category);
      const heading = el('button', 'neo-inv-category');
      heading.type = 'button';
      heading.setAttribute('aria-expanded', folded ? 'false' : 'true');
      heading.textContent = `${folded ? '▸' : '▾'} ${category}`;
      heading.addEventListener('click', () => {
        if (state.folded.has(category)) state.folded.delete(category); else state.folded.add(category);
        render();
      });
      body.appendChild(heading);
      if (folded) continue;
      for (const item of list) {
        const amount = sums.get(item.id) || 0;
        const row = el('div', 'neo-inv-item');
        row.dataset.id = item.id;
        const name = el('button', 'neo-inv-name', item.name);
        name.type = 'button';
        name.setAttribute('aria-expanded', state.item === item.id ? 'true' : 'false');
        name.addEventListener('click', () => { state.item = state.item === item.id ? null : item.id; render(); });
        const value = el('span', 'neo-inv-amount', numberText(amount));
        row.append(name, value);
        body.appendChild(row);
        if (state.item === item.id) body.appendChild(logApi.logBox(item));
      }
    }
  }

  const logApi = logFactory.create({
    el, x, model, state, order, chapterId, chapterName, numberText, api, markChanged, render, setStatus
  });
  const modalApi = modalFactory.create({
    state, model, el, x, modalHost, canRecord, load, openBookId, order, chapterId, numberText,
    markChanged, render, setStatus, DEFAULT_CATEGORY
  });

  // ── selection ────────────────────────────────────────────────────────────

  function selectionAnchor(context) {
    if (!context || !context.body || !context.paragraphEl || !context.range) return null;
    const bodyEl = context.body;
    if (!context.paragraphEl || context.paragraphEl.classList.contains('ghost')) return null;
    const map = sectionMap(bodyEl);
    const index = map.nodes.indexOf(context.paragraphEl);
    if (index < 0) return null;
    const section = map.forIndex(index);
    return {
      chapterId: chapterIdOf(bodyEl),
      sectionId: section ? section.id : '',
      paragraph: index < 0 ? 0 : index,
      quote: context.phrase,
      hash: anchorRules.hashText(section ? map.text(section) : (context.paragraphEl.textContent || ''))
    };
  }

  function canRecord() {
    try {
      return !!(enabled() && api.onManuscriptTab() && !state.readOnly);
    } catch { return false; }
  }

  // ── wiring ───────────────────────────────────────────────────────────────

  function onShow() {
    state.folded = new Set();
    state.item = null;
    state.confirming = null;
    if (!enabled()) return;
    if (state.book !== openBookId() || !state.loaded) { load(); return; }
    reconcile().then(render);
  }

  function onHide() {
    flush();
    if (!enabled()) {
      reconcileApi.cancel();
      persist.cancel();
      state.loaded = false;
    }
  }

  function register() {
    if (window.NeoRecords && typeof window.NeoRecords.registerView === 'function') {
      window.NeoRecords.registerView({ id: 'inventory', label: x('Inventory'), element: view, show: onShow, hide: onHide });
    }
    document.body.appendChild(modalHost);
  }

  window.NeoInventory = {
    canRecord,
    selectionAnchor,
    openFromSelection: modalApi.openFromSelection,
    isOpen: () => active()
  };

  // A bare Esc in the ledger stays in the book; in the modal it closes.
  window.addEventListener('keydown', (e) => {
    if (!active() && !state.modal) return;
    if (e.key !== 'Escape') return;
    if (state.modal) { e.preventDefault(); e.stopPropagation(); modalApi.closeModal(); return; }
    if (state.confirming) { e.preventDefault(); e.stopPropagation(); state.confirming = null; render(); return; }
    if (document.querySelector('.modal-backdrop:not([hidden])')) return;
    const target = e.target;
    const inside = (target && view.contains(target)) || document.activeElement === view;
    if (!inside) return;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  modalHost.addEventListener('click', (e) => { if (e.target === modalHost) modalApi.closeModal(); });

  const chapters = api.chaptersRoot();
  if (chapters) {
    chapters.addEventListener('input', (e) => {
      if (!state.loaded || !enabled()) return;
      const body = e.target && e.target.closest && e.target.closest('.chapter-body');
      scheduleReconcile(reconcileApi.RECONCILE_MS * 2, body ? chapterIdOf(body) : '');
    });
    chapters.addEventListener('focusin', () => { if (bookChanged()) return; if (active()) render(); });
    new MutationObserver(() => { if (state.loaded && enabled()) scheduleReconcile(); })
      .observe(chapters, { childList: true, subtree: true });
  }
  window.addEventListener('focus', () => { if (bookChanged()) return; if (state.loaded && enabled()) scheduleReconcile(300); });
  window.addEventListener('blur', () => { flush(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { flush(); return; }
    if (state.loaded && enabled()) scheduleReconcile(300);
  });
  window.addEventListener('pagehide', () => { flush(); });

  // Scrolling or moving the caret can change the chapter without a click; the
  // balances follow within a frame.
  let chapterTick = 0;
  function onChapterMaybe() {
    if (!active() || chapterTick) return;
    chapterTick = requestAnimationFrame(() => {
      chapterTick = 0;
      if (active() && chapterId() !== renderedChapter) render();
    });
  }
  api.paperScroll()?.addEventListener('scroll', onChapterMaybe, { passive: true });
  document.addEventListener('selectionchange', onChapterMaybe);

  window.neo?.onMenu?.((msg) => {
    if (!msg || msg.type !== 'moreFeatures') return;
    if (!msg.checked) {
      flush();
      modalApi.closeModal();
      reconcileApi.cancel();
      state.loaded = false;
    } else if (active()) {
      load();
    }
  });

  // A book switch happens while the view may be open; the ledger belongs to
  // the book, so a different id reloads before anything is drawn.
  const editor = api.editorView();
  if (editor) {
    new MutationObserver(() => {
      if (state.book !== openBookId()) {
        modalApi.closeModal();
        state.item = null;
        state.confirming = null;
        flush().then(() => { if (openBookId() && state.book !== openBookId()) load(); });
      }
    }).observe(editor, { attributes: true, attributeFilter: ['class', 'hidden'] });
  }

  register();
})();
