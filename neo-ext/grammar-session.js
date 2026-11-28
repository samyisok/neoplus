// NEO fork — Grammar's request lifecycle (adr-026)
//
// Owns the session, one request per attempt, the silent retry, the session
// restart, and the stale-answer guards. The window and its board stay in
// grammar-view.js; the controller keeps capture and replacement.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoGrammarSession = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function create(ctx) {
    const { bridge, x, more, issues, reasonText, getWin, setLoading, setFailure, renderBoardView, close, maxCorrected } = ctx;

  async function startSession(current) {
    const win = getWin();
    try {
      const previous = current.session;
      const started = await bridge().grammarStart();
      if (!started || !started.ok) return false;
      if (current.closed || win !== current) {
        try { bridge().grammarEnd({ session: started.session }); } catch { /* gone */ }
        return false;
      }
      current.session = started.session;
      if (previous && previous !== current.session) {
        try { bridge().grammarEnd({ session: previous }); } catch { /* gone */ }
      }
      return true;
    } catch {
      return false;
    }
  }

  async function sendGrammar(current) {
    try {
      return await bridge().grammarRun({
        session: current.session,
        text: current.entry.text,
        before: current.entry.before,
        after: current.entry.after
      });
    } catch (err) {
      return { ok: false, reason: String((err && err.message) || err) };
    }
  }

  async function runGrammar(current, isRetry) {
    const win = getWin();
    if (!win || win !== current || current.closed) return;
    if (!more()) { close(current); return; }
    if (!isRetry) setLoading(current);
    let raw = await sendGrammar(current);
    if (current.closed) return;
    if (raw && raw.reason === 'session' && !current.sessionRestarted) {
      current.sessionRestarted = true;
      if (await startSession(current)) raw = await sendGrammar(current);
    }
    if (current.closed) return;
    if (!raw || !raw.ok) {
      if (raw && raw.reason === 'empty' && !isRetry) { await runGrammar(current, true); return; }
      setFailure(current, raw && raw.reason === 'empty' ? x('The answer could not be read.') : reasonText(raw && raw.reason));
      return;
    }
    // The before/after paragraphs travel as context only; an issue the model
    // reports inside them is dropped here rather than shown as not applied.
    const parsed = issues.parse(raw.text, current.entry.text, {
      before: current.entry.before,
      after: current.entry.after
    });
    if (parsed.retry && !isRetry) { await runGrammar(current, true); return; }
    if (parsed.status === 'unreadable') { setFailure(current, x('The answer could not be read.')); return; }
    current.parsed = parsed;
    renderBoardView(current);
  }

  async function sendStyle(current) {
    try {
      return await bridge().grammarStyle({
        session: current.session,
        text: current.entry.text,
        corrected: current.model.corrected,
        before: current.entry.before,
        after: current.entry.after
      });
    } catch (err) {
      return { ok: false, reason: String((err && err.message) || err) };
    }
  }

  async function suggestStyle(current, fromRetry) {
    const win = getWin();
    if (!win || win !== current || current.closed || current.styleBusy) return;
    if (!more()) { close(current); return; }
    if (!fromRetry) {
      current.sessionRestarted = false;
      current.styleRetried = false;
    }
    const model = current.model;
    if (!model || model.blank) return;
    if (model.corrected.length > maxCorrected) {
      current.styleNotice = x('The corrected text is too long to review for style.');
      renderBoardView(current);
      return;
    }
    current.styleBusy = true;
    current.styleNotice = '';
    if (current.view) {
      current.view.style.textContent = x('Suggest style');
      current.view.style.disabled = true;
      if (current.view.spinner) current.view.spinner.hidden = false;
    }
    let raw = await sendStyle(current);
    if (current.closed) return;
    if (raw && raw.reason === 'session' && !current.sessionRestarted) {
      current.sessionRestarted = true;
      if (await startSession(current)) raw = await sendStyle(current);
    }
    if (current.closed) return;
    if (!raw || !raw.ok) {
      current.styleBusy = false;
      current.styleEmpty = false;
      if (raw && raw.reason === 'empty' && !current.styleRetried) {
        current.styleRetried = true;
        return suggestStyle(current, true);
      }
      current.styleNotice = raw && raw.reason === 'empty'
        ? x('The style pass could not be read.')
        : reasonText(raw && raw.reason);
      renderBoardView(current);
      return;
    }
    const parsed = issues.parseStyle(raw.text);
    if (parsed.retry && !current.styleRetried) {
      current.styleRetried = true;
      current.styleBusy = false;
      return suggestStyle(current, true);
    }
    current.styleBusy = false;
    if (parsed.status === 'unreadable') {
      current.styleNotice = x('The style pass could not be read.');
      renderBoardView(current);
      return;
    }
    current.style = parsed.status === 'suggestions' ? parsed.suggestions : [];
    const kept = current.style.length
      ? issues.filterStyle(current.style, current.entry.text, current.parsed.issues)
      : [];
    current.styleEmpty = kept.length === 0;
    current.styleNotice = current.styleEmpty ? x('Nothing to suggest.') : '';
    renderBoardView(current);
  }

    return { startSession, sendGrammar, runGrammar, sendStyle, suggestStyle };
  }

  return { create };
});
