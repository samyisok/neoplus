// NEO fork — AI Dictionary… in the editor (adr-020)
//
// Captures one word with the paragraph that holds it and the nearest paragraphs
// around it, then asks the local model for the closest words. The window is
// read-only: this module never holds a range that could edit the manuscript.

'use strict';

(function () {
  const rules = window.NeoRephraseContext || null;
  const reasons = window.NeoRephraseReasons || null;
  const api = window.NeoExtApi || null;

  const MAX_WORD = (window.NeoWordForms && window.NeoWordForms.MAX_WORD) || 120;
  const MAX_CONTEXT = rules ? rules.MAX_CHARS : 1200;

  const bridge = () => window.NeoForkNative || null;

  let last = null;
  let current = null;
  let session = null;
  let watch = null;

  const x = (s, vars) => (window.NeoExt && typeof window.NeoExt.x === 'function'
    ? window.NeoExt.x(s, vars) : s);

  function more() {
    try { return !!(api && typeof api.moreFeatures === 'function' && api.moreFeatures()); } catch { return false; }
  }

  function toast(message) {
    try { if (window.NeoExt && typeof window.NeoExt.toast === 'function') return window.NeoExt.toast(message); } catch { /* no toast */ }
    return null;
  }

  function reasonText(reason) {
    if (reason === 'session') return x('That lookup window expired. Try again.');
    if (reason === 'limits') return x('That word is too long for this lookup.');
    if (reason === 'word') return x('That word is no longer on the page.');
    return reasons && typeof reasons.reasonText === 'function'
      ? reasons.reasonText(reason, x)
      : x('That could not be completed.');
  }

  function normalize(text) {
    return String(text || '').replace(/\s+/g, ' ').trim();
  }

  function words(text) {
    const body = text || '';
    return (api && typeof api.paragraphNodes === 'function')
      ? api.paragraphNodes(body) : [];
  }

  // Called by the shared word context after it resolved one word. The block is
  // kept as an element only: no range survives, so nothing here can edit.
  function capture(word, range) {
    if (!more()) { last = null; return false; }
    const text = String(word || '').trim();
    if (!text || text.length > MAX_WORD || /\s/.test(text)) { last = null; return false; }
    try {
      const node = range && range.startContainer;
      const element = node && node.nodeType === 3 ? node.parentElement : node;
      if (!element || typeof element.closest !== 'function') { last = null; return false; }
      // Prose is normally a p/li/heading, but a footnote, a blockquote, or an
      // imported bare div has no such owner. The nearest block is enough for the
      // containing text; the chapter body is still what supplies the neighbours.
      const block = element.closest('p, li, h1, h2, h3, h4, h5, h6, .fn-text, blockquote, div') || element;
      const body = element.closest('.chapter-body, #aux-editor') || block;
      const editorEl = element.closest('.chapter-body, #aux-editor, .fn-text') || body;
      if (!block || !body) { last = null; return false; }
      const full = normalize(block.textContent);
      // Keep the selected word inside the window even when the paragraph is
      // longer than the context cap.
      let context = full.slice(0, MAX_CONTEXT);
      if (full.length > MAX_CONTEXT) {
        const at = full.toLowerCase().indexOf(text.toLowerCase());
        if (at >= 0) {
          const start = Math.max(0, Math.min(
            at - Math.floor((MAX_CONTEXT - text.length) / 2),
            full.length - MAX_CONTEXT
          ));
          context = full.slice(start, start + MAX_CONTEXT);
        }
      }
      if (!context) { last = null; return false; }
      const nodes = words(body);
      const blocks = nodes.map((node) => (
        node.classList && (node.classList.contains('ghost') || node.classList.contains('scene-break'))
          ? '' : node.textContent || ''
      ));
      // A footnote/blockquote/bare div is not one of paragraphNodes; clamping
      // its -1 to 0 would hand the model the chapter's opening paragraphs as
      // the neighbours. With no honest anchor, the neighbours stay empty.
      const at = nodes.indexOf(block);
      last = {
        word: text,
        context,
        before: at >= 0 && rules && typeof rules.takeBefore === 'function' ? rules.takeBefore(blocks, at) : '',
        after: at >= 0 && rules && typeof rules.takeAfter === 'function' ? rules.takeAfter(blocks, at) : '',
        block,
        // The editor is kept only so closing the dialog can put the caret back,
        // even on the macOS Look Up path where the shared context is spent first.
        editor: editorEl
      };
      return true;
    } catch {
      last = null;
      return false;
    }
  }

  function has() {
    return !!(last && more());
  }

  function clear() {
    last = null;
  }

  function lookUpItem() {
    if (!has()) return null;
    return { label: x('AI Dictionary…'), value: 'ai-dictionary' };
  }

  function lookUpChoice(word) {
    openWord(word);
  }

  function stillHere(held) {
    try {
      return !!(held && held.block && document.contains(held.block)
        && String(held.block.textContent || '').toLowerCase().includes(held.word.toLowerCase()));
    } catch { return false; }
  }

  function stop() {
    if (watch && typeof clearInterval === 'function') clearInterval(watch);
    watch = null;
    const active = session;
    session = null;
    current = null;
    if (active && bridge() && typeof bridge().aiDictionaryEnd === 'function') {
      try { bridge().aiDictionaryEnd({ session: active }); } catch { /* the page moved on */ }
    }
  }

  function watchGate() {
    if (typeof setInterval !== 'function') return;
    if (watch) clearInterval(watch);
    watch = setInterval(() => {
      if (!current) { if (watch) clearInterval(watch); watch = null; return; }
      if (!more()) {
        try { current.view.close(); } catch { stop(); }
      }
    }, 250);
  }

  // One session per window, opened by whichever request needs it first.
  async function ensureSession(active) {
    if (session) return { session };
    if (!bridge() || typeof bridge().aiDictionaryStart !== 'function') return { reason: 'unsupported' };
    const started = await bridge().aiDictionaryStart();
    if (!started || !started.ok) return { reason: (started && started.reason) || 'error' };
    if (current !== active) {
      if (bridge() && typeof bridge().aiDictionaryEnd === 'function') {
        try { bridge().aiDictionaryEnd({ session: started.session }); } catch { /* gone */ }
      }
      return { reason: 'session' };
    }
    session = started.session;
    return { session };
  }

  // One forms request for the candidate on screen. A failure stays inside the
  // Forms section; an expired session is replaced once before giving up. Only
  // one forms request runs at a time, so a candidate picked while another is
  // in flight waits for it instead of reporting a false failure.
  let formsBusy = null;
  let formsQueued = null;

  async function loadForms(payload) {
    const active = current;
    if (!active || !payload || !more()) return;
    const view = active.view;
    if (!view || view.closed) return;
    if (formsBusy) {
      if (formsBusy !== payload.key) formsQueued = payload;
      return;
    }
    formsBusy = payload.key;
    try {
      const held = await ensureSession(active);
      if (current !== active || view.closed) return;
      if (!held.session) {
        view.setForms(payload.key, { ok: false, reason: held.reason });
        return;
      }
      const id = held.session;
      let answer = null;
      try {
        answer = bridge() && typeof bridge().aiDictionaryRun === 'function'
          ? await bridge().aiDictionaryRun({
            session: id,
            kind: 'forms',
            word: payload.word,
            pos: payload.pos,
            definition: payload.definition
          })
          : null;
      } catch {
        answer = { ok: false, reason: 'error' };
      }
      if (current !== active || view.closed || !more()) return;
      if (answer && answer.ok) {
        view.setForms(payload.key, {
          ok: true,
          none: !!answer.none,
          forms: Array.isArray(answer.forms) ? answer.forms : []
        });
        return;
      }
      if (answer && answer.reason === 'session') {
        // The dead session is released now instead of lingering until the TTL.
        try {
          if (bridge() && typeof bridge().aiDictionaryEnd === 'function') bridge().aiDictionaryEnd({ session: id });
        } catch { /* gone */ }
        session = null;
        if (!payload.retried) {
          formsQueued = { ...payload, retried: true };
          return;
        }
      }
      view.setForms(payload.key, { ok: false, reason: answer && answer.reason });
    } finally {
      formsBusy = null;
      const next = formsQueued;
      formsQueued = null;
      if (next && current === active && !view.closed && more()) loadForms(next);
    }
  }

  async function load(view, payload) {
    const active = current;
    if (!view || view.closed || !more() || !active) return;
    // A retry pressed while the first request is still in flight would duplicate
    // the work; the guard belongs to this window, not to the module.
    if (view.busy) return;
    view.busy = true;
    view.setLoading();
    try {
      if (!session) {
        const started = bridge() && typeof bridge().aiDictionaryStart === 'function'
          ? await bridge().aiDictionaryStart() : null;
        if (!started || !started.ok) {
          view.setFailure(reasonText(started && started.reason), { retry: true });
          return;
        }
        if (current !== active || view.closed) {
          // The window closed while the session was opening; release the new id
          // without publishing it, so a window that opened since keeps its own.
          if (bridge() && typeof bridge().aiDictionaryEnd === 'function') {
            try { bridge().aiDictionaryEnd({ session: started.session }); } catch { /* gone */ }
          }
          return;
        }
        session = started.session;
      }
      const answer = bridge() && typeof bridge().aiDictionaryRun === 'function'
        ? await bridge().aiDictionaryRun({
          session,
          word: payload.word,
          context: payload.context,
          before: payload.before,
          after: payload.after
        }) : null;
      if (current !== active || view.closed || !more()) return;
      if (answer && answer.ok && answer.none) {
        view.setNone();
        return;
      }
      if (answer && answer.ok && Array.isArray(answer.candidates) && answer.candidates.length) {
        view.setResult({ word: payload.word, candidates: answer.candidates });
        return;
      }
      if (answer && answer.reason === 'session') session = null;
      view.setFailure(reasonText(answer && answer.reason), { retry: true });
    } catch {
      if (current === active && !view.closed) view.setFailure(reasonText('error'), { retry: true });
    } finally {
      view.busy = false;
    }
  }

  function openWord(word) {
    if (!more()) return false;
    if (current) {
      toast(x('AI Dictionary is already open.'));
      return false;
    }
    const wanted = String(word || '').trim();
    if (!has()) {
      toast(x('That word could not be read.'));
      return false;
    }
    if (!wanted || last.word.toLowerCase() !== wanted.toLowerCase() || !stillHere(last)) {
      last = null;
      toast(x('That word is no longer on the page.'));
      return false;
    }
    if (!window.NeoAiDictionaryWindow || typeof window.NeoAiDictionaryWindow.open !== 'function') {
      toast(x('AI Dictionary is not available in this build'));
      return false;
    }
    if (window.NeoAiDictionaryWindow.otherModalOpen()) {
      toast(x('Close the other window first'));
      return false;
    }

    const payload = {
      word: last.word,
      context: last.context,
      before: last.before,
      after: last.after
    };
    let editor = null;
    try {
      editor = window.NeoWordContext && typeof window.NeoWordContext.editor === 'function'
        ? window.NeoWordContext.editor() : null;
    } catch { editor = null; }
    if (!editor) editor = last.editor || null;
    last = null;
    try { if (window.NeoWordContext && window.NeoWordContext.clear) window.NeoWordContext.clear(); } catch { /* the page moved on */ }

    let view = null;
    view = window.NeoAiDictionaryWindow.open({
      word: payload.word,
      editor,
      onRetry: () => { if (view) load(view, payload); },
      onForms: (candidate) => { loadForms(candidate).catch(() => {}); },
      onClose: stop
    });
    if (!view) {
      toast(x('Could not open the AI Dictionary'));
      return false;
    }
    current = { view, payload };
    watchGate();
    load(view, payload).catch(() => { if (view && !view.closed) view.setFailure(reasonText('error'), { retry: true }); });
    return true;
  }

  function openPending() {
    return openWord(last && last.word);
  }

  function lastHeld() {
    return last;
  }

  window.NeoAiDictionary = {
    capture,
    has,
    clear,
    last: lastHeld,
    lookUpItem,
    lookUpChoice,
    openWord,
    openPending
  };
})();
