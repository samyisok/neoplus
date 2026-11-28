// NEO fork — Grammar's board host and its loading/failure states (adr-026)
//
// Owns what fills the dialog body and the resize wiring around the board. The
// board's own rendering stays in grammar-board.js.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoGrammarView = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function create(ctx) {
    const { element, buildModel, renderBoard, drawLines, x, getWin, close, replace, suggestStyle, runGrammar } = ctx;

  function setLoading(current) {
    current.content.textContent = '';
    current.content.setAttribute('aria-busy', 'true');
    const line = element(document, 'p', 'neo-grammar-loading', x('Checking the text…'));
    line.setAttribute('role', 'status');
    line.tabIndex = -1;
    current.content.append(line);
    try { line.focus({ preventScroll: true }); } catch { /* focus */ }
  }

  function setFailure(current, message) {
    const win = getWin();
    if (!win || win !== current || current.closed) return;
    current.content.textContent = '';
    current.content.setAttribute('aria-busy', 'false');
    const line = element(document, 'p', 'neo-grammar-failure', message);
    line.setAttribute('role', 'alert');
    const retry = element(document, 'button', 'neo-grammar-retry', x('Try again'));
    retry.type = 'button';
    retry.addEventListener('click', () => {
      if (current.closed) return;
      current.styleRetried = false;
      current.sessionRestarted = false;
      runGrammar(current, false).catch(() => {});
    });
    current.content.append(line, retry);
    retry.focus({ preventScroll: true });
  }

  function fitBoard(view) {
    try {
      const width = view.body.offsetWidth;
      view.element.classList.toggle('neo-grammar-narrow', width > 0 && width < 560);
    } catch { /* decoration */ }
  }

  function renderBoardView(current) {
    const win = getWin();
    if (current.onResize) { try { window.removeEventListener('resize', current.onResize); } catch { /* gone */ } }
    if (current.onScroll) { try { current.view.body.removeEventListener('scroll', current.onScroll); } catch { /* gone */ } }
    if (current.observer) { try { current.observer.disconnect(); } catch { /* gone */ } current.observer = null; }
    const model = buildModel(current.entry, current.parsed, current.style, current.styleNotice);
    const view = renderBoard(document, model);
    current.model = model;
    current.view = view;
    current.content.textContent = '';
    current.content.setAttribute('aria-busy', 'false');
    current.content.append(view.element);
    view.style.addEventListener('click', () => {
      suggestStyle(current).catch(() => {
        if (current.closed || win !== current) return;
        current.styleBusy = false;
        current.styleNotice = x('The style pass could not be read.');
        try { renderBoardView(current); } catch { /* gone */ }
      });
    });
    view.close.addEventListener('click', () => close(current));
    view.replace.addEventListener('click', () => replace(current));
    current.onScroll = () => drawLines(view);
    current.onResize = () => { fitBoard(view); drawLines(view); };
    try { view.body.addEventListener('scroll', current.onScroll); } catch { /* decoration */ }
    try { window.addEventListener('resize', current.onResize); } catch { /* decoration */ }
    if (typeof ResizeObserver === 'function') {
      current.observer = new ResizeObserver(() => { fitBoard(view); drawLines(view); });
      try { current.observer.observe(view.element); } catch { /* decoration */ }
    }
    fitBoard(view);
    drawLines(view);
    setTimeout(() => {
      if (current.closed || current.view !== view) return;
      fitBoard(view);
      drawLines(view);
    }, 0);
    try { (view.replace.disabled ? view.close : view.replace).focus({ preventScroll: true }); } catch { /* focus */ }
  }

    return { setLoading, setFailure, fitBoard, renderBoardView };
  }

  return { create };
});
