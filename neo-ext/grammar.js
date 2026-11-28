// NEO fork — Grammar… in the editor (adr-017)
//
// Captures a selection (one block, up to 1,200 characters), asks the local model
// for issues or CLEAN, draws the corrected text and the original with joined
// cards, and can replace the selection as one undoable edit.

'use strict';

(function () {
  const issues = window.NeoGrammarIssues;
  const rules = window.NeoRephraseContext;
  const check = window.NeoRephraseCheck;
  const api = window.NeoExtApi;
  const board = window.NeoGrammarBoard;
  const sessionFactory = window.NeoGrammarSession;
  const viewFactory = window.NeoGrammarView;
  if (!issues || !rules || !check || !api || !board || !sessionFactory || !viewFactory) return;
  const { element, buildModel, renderBoard, drawLines } = board;

  const reasons = window.NeoRephraseReasons;
  const bridge = () => window.NeoForkNative || null;
  const x = (s, vars) => (window.NeoExt && typeof window.NeoExt.x === 'function' ? window.NeoExt.x(s, vars) : s);

  let last = null;
  let win = null;
  let opening = false;
  let sessionApi = null;
  const viewApi = viewFactory.create({
    element, buildModel, renderBoard, drawLines, x,
    getWin: () => win, close, replace,
    suggestStyle: (...args) => (sessionApi ? sessionApi.suggestStyle(...args) : Promise.resolve()),
    runGrammar: (...args) => (sessionApi ? sessionApi.runGrammar(...args) : Promise.resolve())
  });
  sessionApi = sessionFactory.create({
    bridge, x, more, issues, reasonText, getWin: () => win,
    setLoading: viewApi.setLoading,
    setFailure: viewApi.setFailure,
    renderBoardView: viewApi.renderBoardView,
    close,
    maxCorrected: issues.MAX_CORRECTED
  });
  const { setLoading, setFailure } = viewApi;
  const { runGrammar } = sessionApi;

  function toast(message) {
    try { if (window.NeoExt && window.NeoExt.toast) return window.NeoExt.toast(message); } catch { /* no toast */ }
    return null;
  }

  function more() {
    return !!(api && typeof api.moreFeatures === 'function' && api.moreFeatures());
  }

  function reasonText(reason) {
    if (reason === 'session') return x('That grammar window expired. Try again.');
    if (reason === 'limits') return x('That passage is too long for this check.');
    return reasons && reasons.reasonText ? reasons.reasonText(reason, x) : x('That could not be completed.');
  }

  function capture(selection) {
    try {
      const evaluated = rules.evaluate({
        text: selection && selection.text,
        sameBlock: !!(selection && selection.sameBlock),
        inChapter: !!(selection && selection.body),
        moreFeatures: more()
      });
      if (!evaluated.ok) { last = null; return false; }
      const parent = selection.range && selection.range.startContainer
        ? selection.range.startContainer.parentElement : null;
      if (parent && parent.closest && parent.closest('.fn, .fncall, .footnote')) { last = null; return false; }
      const body = selection.body;
      const nodes = api.paragraphNodes(body);
      const blocks = nodes.map((node) => (node.classList.contains('ghost') || node.classList.contains('scene-break') ? '' : node.textContent || ''));
      const index = Math.max(0, nodes.indexOf(selection.paragraphEl));
      last = {
        ok: true,
        range: selection.range.cloneRange(),
        text: evaluated.text,
        before: rules.takeBefore(blocks, index),
        after: rules.takeAfter(blocks, index),
        block: selection.paragraphEl
      };
      return true;
    } catch {
      last = null;
      return false;
    }
  }

  function has() {
    return !!(last && last.ok);
  }

  function close(current) {
    if (!win || win !== current) return;
    const session = current.session;
    win = null;
    current.closed = true;
    if (current.onKey) window.removeEventListener('keydown', current.onKey, true);
    if (current.watch) clearInterval(current.watch);
    if (current.onScroll) { try { current.view.body.removeEventListener('scroll', current.onScroll); } catch { /* gone */ } }
    if (current.onResize) { try { window.removeEventListener('resize', current.onResize); } catch { /* gone */ } }
    if (current.observer) { try { current.observer.disconnect(); } catch { /* gone */ } current.observer = null; }
    try { const apiBridge = bridge(); if (apiBridge && typeof apiBridge.grammarEnd === 'function') apiBridge.grammarEnd({ session }); } catch { /* the page moved on */ }
    try { current.el.remove(); } catch { /* gone */ }
    try {
      const range = last && last.range;
      const body = range && document.contains(range.startContainer) && range.startContainer.parentElement
        ? range.startContainer.parentElement.closest('.chapter-body')
        : (api && api.currentChapter && api.chapterBody ? api.chapterBody(api.currentChapter()) : null);
      if (body) body.focus({ preventScroll: true });
    } catch { /* the page moved on */ }
  }

  function replace(current) {
    if (!win || win !== current || current.closed) return;
    if (!more()) { close(current); return; }
    const entry = current.entry;
    const model = current.model;
    if (!model || !model.canReplace) return;
    try {
      const range = entry.range;
      const alive = range && document.contains(range.startContainer)
        && check.norm(range.toString()) === check.norm(entry.text);
      if (!alive) {
        close(current);
        toast(x('That text moved. Nothing was changed.'));
        return;
      }
      const editor = range.startContainer.parentElement?.closest('.chapter-body');
      if (!editor) {
        close(current);
        toast(x('That text moved. Nothing was changed.'));
        return;
      }
      editor.focus({ preventScroll: true });
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      let inserted = false;
      try { inserted = document.execCommand('insertText', false, model.corrected); } catch { inserted = false; }
      if (!inserted) { toast(x('That text could not be replaced.')); return; }
      close(current);
      last = null;
      if (editor) editor.focus({ preventScroll: true });
      try {
        if (window.NeoHistory && typeof window.NeoHistory.record === 'function') {
          Promise.resolve(window.NeoHistory.record({
            tool: 'grammar',
            label: '',
            from: entry.text,
            to: model.corrected,
            inChapter: true
          })).catch(() => {});
        }
      } catch { /* a record never blocks the replacement */ }
    } catch {
      toast(x('That text could not be replaced.'));
    }
  }

  async function openPending() {
    if (!more()) return false;
    if (opening || win) { toast(x('A grammar review is already open.')); return false; }
    if (document.querySelector('.modal-backdrop:not([hidden])')) return false;
    const entry = last;
    const apiBridge = bridge();
    if (!apiBridge || typeof apiBridge.grammarStart !== 'function') {
      toast(x('Grammar is not available in this build'));
      return false;
    }
    if (!entry) { toast(x('Select a paragraph to check.')); return false; }
    opening = true;
    let started = null;
    let el = null;
    let current = null;
    try {
      started = await apiBridge.grammarStart().catch(() => null);
      if (!started || !started.ok) {
        toast(reasonText(started && started.reason));
        return false;
      }
      if (last !== entry || !more() || document.querySelector('.modal-backdrop:not([hidden])')) {
        try { apiBridge.grammarEnd({ session: started.session }); } catch { /* page moved on */ }
        if (last !== entry || !more()) toast(x('Select a paragraph to check.'));
        return false;
      }

      const doc = document;
      el = element(doc, 'div', 'modal-backdrop neo-grammar-backdrop');
      const card = element(doc, 'div', 'modal neo-grammar');
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-modal', 'true');
      card.setAttribute('aria-labelledby', 'neo-grammar-title');
      const title = element(doc, 'h2', 'neo-grammar-title', x('Grammar'));
      title.id = 'neo-grammar-title';
      const closeButton = element(doc, 'button', 'neo-grammar-close', '\u00d7');
      closeButton.type = 'button';
      closeButton.setAttribute('aria-label', x('Close'));
      const content = element(doc, 'div', 'neo-grammar-content');
      card.append(title, closeButton, content);
      el.append(card);
      doc.body.appendChild(el);

      current = {
        el, card, content, entry, session: started.session, parsed: null, style: [],
        styleNotice: '', styleBusy: false, styleRetried: false, styleEmpty: false,
        sessionRestarted: false, closed: false, model: null, view: null,
        onKey: null, watch: null, onScroll: null, onResize: null
      };
      closeButton.addEventListener('click', () => close(current));
      el.addEventListener('click', (event) => { if (event.target === el) close(current); });
      current.onKey = (event) => {
        if (!win || win !== current) return;
        if ((event.metaKey || event.ctrlKey) && /^[zy]$/i.test(event.key)) {
          event.preventDefault();
          event.stopPropagation();
          if (event.stopImmediatePropagation) event.stopImmediatePropagation();
          return;
        }
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(current); return; }
        if (event.key === 'Tab') {
          const items = [...current.el.querySelectorAll('button, [tabindex="0"]')]
            .filter((node) => !node.disabled && !node.hidden);
          if (!items.length) return;
          const at = items.indexOf(document.activeElement);
          const step = event.shiftKey ? -1 : 1;
          const next = at < 0 ? 0 : (at + step + items.length) % items.length;
          event.preventDefault();
          items[next].focus();
        }
      };
      window.addEventListener('keydown', current.onKey, true);
      current.watch = setInterval(() => { if (!more()) close(current); }, 750);
      win = current;
      setLoading(current);
      closeButton.focus({ preventScroll: true });
      runGrammar(current, false).catch(() => setFailure(current, x('That could not be completed.')));
      return true;
    } catch {
      if (current) {
        current.closed = true;
        if (current.onKey) { try { window.removeEventListener('keydown', current.onKey, true); } catch { /* gone */ } }
        if (current.watch) clearInterval(current.watch);
      }
      if (win === current) win = null;
      try { if (started) apiBridge.grammarEnd({ session: started.session }); } catch { /* gone */ }
      try { if (el) el.remove(); } catch { /* gone */ }
      toast(x('The grammar window could not open.'));
      return false;
    } finally {
      opening = false;
    }
  }

  window.NeoGrammar = {
    capture, has, openPending
  };
})();
