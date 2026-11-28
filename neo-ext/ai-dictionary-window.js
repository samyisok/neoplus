// NEO fork — the AI Dictionary window (adr-020)
//
// One responsibility: show the closest words, then the chosen word's senses,
// and let the writer dismiss the dialog. It never touches the manuscript and it
// renders every model string as text, never as markup.

'use strict';

(function () {
  const POS = { noun: 'Noun', verb: 'Verb', adjective: 'Adjective', adverb: 'Adverb' };
  const reasons = (typeof window !== 'undefined' && window.NeoRephraseReasons) || null;
  const formsFactory = typeof window !== 'undefined' ? window.NeoAiDictionaryForms : null;

  const x = (s, vars) => {
    const dict = (typeof window !== 'undefined' && window.NeoExtLocale) || {};
    const text = typeof dict[s] === 'string' ? dict[s] : s;
    if (text !== s) {
      return vars
        ? String(text).replace(/\{(\w+)\}/g, (match, key) => (key in vars ? String(vars[key]) : match))
        : text;
    }
    if (typeof t === 'function') {
      try { return t(s, vars); } catch { /* English below */ }
    }
    return vars
      ? String(s).replace(/\{(\w+)\}/g, (match, key) => (key in vars ? String(vars[key]) : match))
      : s;
  };

  let openEl = null;
  let onKey = null;
  let returnFocus = null;
  let onCloseCb = null;
  let onRetryCb = null;
  let closed = false;
  let content = null;
  let card = null;
  let closeButton = null;
  let focusables = [];
  let shownCandidates = [];
  let selectedWord = '';
  let onFormsCb = null;
  let formsHost = null;

  function otherModalOpen() {
    return !!document.querySelector('.modal-backdrop:not([hidden])');
  }

  function h(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function close() {
    if (!openEl || closed) return false;
    closed = true;
    const el = openEl;
    openEl = null;
    content = null;
    formsHost = null;
    if (formsView) formsView.reset();
    if (onKey) document.removeEventListener('keydown', onKey, true);
    onKey = null;
    try { el.remove(); } catch { /* gone */ }
    const done = onCloseCb;
    onCloseCb = null;
    if (done) { try { done(); } catch { /* the page moved on */ } }
    try {
      if (returnFocus && document.contains(returnFocus) && typeof returnFocus.focus === 'function') {
        returnFocus.focus({ preventScroll: true });
      }
    } catch { /* the page moved on */ }
    returnFocus = null;
    onRetryCb = null;
    focusables = [];
    return true;
  }

  function focusList() {
    return [...focusables, closeButton].filter((node) => node && !node.disabled);
  }

  function keyHandler(event) {
    if (!openEl) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.key !== 'Tab') return;
    const list = focusList();
    event.preventDefault();
    event.stopPropagation();
    if (!list.length) {
      if (card && typeof card.focus === 'function') card.focus();
      return;
    }
    const at = list.indexOf(document.activeElement);
    const next = at < 0
      ? (event.shiftKey ? list.length - 1 : 0)
      : (at + (event.shiftKey ? -1 : 1) + list.length) % list.length;
    list[next].focus();
  }

  function setLoading() {
    if (closed || !content) return;
    content.textContent = '';
    formsHost = null;
    if (formsView) formsView.clear();
    const line = h('p', 'neo-ext-aidict-loading', x('Looking up “{word}”…', { word: lineWord() }));
    line.setAttribute('role', 'status');
    line.tabIndex = -1;
    content.appendChild(line);
    focusables = [];
    try { line.focus({ preventScroll: true }); } catch { /* focus */ }
  }

  function lineWord() {
    return selectedWord;
  }

  function setFailure(message, options) {
    if (closed || !content) return;
    content.textContent = '';
    const line = h('p', 'neo-ext-aidict-failure', message);
    line.setAttribute('role', 'alert');
    line.tabIndex = -1;
    content.appendChild(line);
    focusables = [];
    const retry = !options || options.retry !== false;
    if (retry && typeof onRetryCb === 'function') {
      const button = h('button', 'neo-ext-aidict-retry', x('Try again'));
      button.type = 'button';
      button.addEventListener('click', () => {
        if (closed) return;
        onRetryCb();
      });
      content.appendChild(button);
      focusables = [button];
      try { button.focus({ preventScroll: true }); } catch { /* focus */ }
      return;
    }
    try { line.focus({ preventScroll: true }); } catch { /* focus */ }
  }

  const formsView = formsFactory ? formsFactory.create({ x, h }) : null;

  function posTitle(pos) {
    return Object.hasOwn(POS, pos) ? x(POS[pos]) : String(pos || '');
  }

  function previewFor(candidate) {
    const sense = candidate && Array.isArray(candidate.senses) ? candidate.senses[0] : null;
    const definition = sense && typeof sense.definition === 'string' ? sense.definition : '';
    return definition.length > 110 ? definition.slice(0, 107) + '…' : definition;
  }

  function renderEntry(candidate, total) {
    if (closed || !content) return;
    content.textContent = '';
    formsHost = null;
    focusables = [];
    if (total > 1) {
      const back = h('button', 'neo-ext-aidict-back', x('All words'));
      back.type = 'button';
      back.addEventListener('click', () => renderList());
      content.appendChild(back);
      focusables.push(back);
    }
    const head = h('h3', 'neo-ext-aidict-entry-word', candidate.word);
    head.tabIndex = -1;
    content.appendChild(head);

    const groups = [];
    for (const sense of Array.isArray(candidate.senses) ? candidate.senses : []) {
      if (!sense || typeof sense.definition !== 'string' || !sense.definition.trim()) continue;
      let group = groups.find((item) => item.pos === sense.pos);
      if (!group) {
        group = { pos: sense.pos, senses: [] };
        groups.push(group);
      }
      group.senses.push(sense);
    }
    for (const group of groups) {
      const section = h('section', 'neo-ext-aidict-group');
      section.appendChild(h('h4', 'neo-ext-aidict-group-title', posTitle(group.pos)));
      for (const sense of group.senses) {
        section.appendChild(h('p', 'neo-ext-aidict-def', sense.definition));
        const synonyms = Array.isArray(sense.synonyms) ? sense.synonyms : [];
        if (synonyms.length) {
          section.appendChild(h('p', 'neo-ext-aidict-syns', x('Synonyms: {words}', { words: synonyms.join(', ') })));
        }
        if (typeof sense.example === 'string' && sense.example.trim()) {
          section.appendChild(h('p', 'neo-ext-aidict-ex', `“${sense.example}”`));
        }
      }
      content.appendChild(section);
    }
    const pos = formsView ? formsView.positions(candidate) : [];
    formsHost = h('section', 'neo-ext-aidict-forms');
    content.appendChild(formsHost);
    if (formsView) {
      formsView.start({
        host: formsHost,
        candidate,
        pos,
        focusables,
        onAsk: onFormsCb,
        describe: (reason) => {
          try {
            if (reasons && typeof reasons.reasonText === 'function') return reasons.reasonText(reason, x);
          } catch { /* English below */ }
          return x('The forms could not be loaded.');
        }
      });
    }

    // With a list behind it, the entry word is announced first; Back stays in
    // the Tab ring after it.
    const first = total > 1 ? head : (focusables[0] || head);
    try { first.focus({ preventScroll: true }); } catch { /* focus */ }
  }

  function renderList() {
    if (closed || !content) return;
    content.textContent = '';
    formsHost = null;
    if (formsView) formsView.clear();
    const hint = h('p', 'neo-ext-aidict-hint', x('Closest words'));
    content.appendChild(hint);
    const list = h('div', 'neo-ext-aidict-list');
    const candidates = shownCandidates;
    focusables = [];
    for (const candidate of candidates) {
      const button = h('button', 'neo-ext-aidict-candidate');
      button.type = 'button';
      button.appendChild(h('span', 'neo-ext-aidict-candidate-word', candidate.word));
      const preview = previewFor(candidate);
      if (preview) button.appendChild(h('span', 'neo-ext-aidict-candidate-def', preview));
      button.addEventListener('click', () => renderEntry(candidate, candidates.length));
      list.appendChild(button);
      focusables.push(button);
    }
    content.appendChild(list);
    try { focusables[0]?.focus({ preventScroll: true }); } catch { /* focus */ }
  }

  function setResult(value) {
    if (closed || !content) return;
    const candidates = value && Array.isArray(value.candidates) ? value.candidates : [];
    if (!candidates.length) {
      setFailure(reasons && reasons.reasonText ? reasons.reasonText('noclose', x) : x('No close word was found.'), { retry: true });
      return;
    }
    shownCandidates = candidates;
    if (candidates.length === 1) renderEntry(candidates[0], 1);
    else renderList();
  }

  function open({ word, editor, onRetry, onForms, onClose } = {}) {
    if (openEl) return null;
    if (otherModalOpen()) return null;
    const chosen = String(word || '').trim();
    if (!chosen) return null;

    returnFocus = editor || document.activeElement;
    onCloseCb = typeof onClose === 'function' ? onClose : null;
    onRetryCb = typeof onRetry === 'function' ? onRetry : null;
    onFormsCb = typeof onForms === 'function' ? onForms : null;
    formsHost = null;
    if (formsView) formsView.reset();
    closed = false;
    selectedWord = chosen;
    focusables = [];
    shownCandidates = [];

    const titleId = 'neo-ext-aidict-title';
    const el = h('div', 'modal-backdrop neo-ext-backdrop neo-ext-aidict-backdrop');
    card = h('div', 'modal neo-ext-aidict');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', titleId);
    card.tabIndex = -1;

    const title = h('h2', 'neo-ext-aidict-title', x('AI Dictionary for “{word}”', { word: chosen }));
    title.id = titleId;
    closeButton = h('button', 'neo-ext-aidict-close', '\u00d7');
    closeButton.type = 'button';
    closeButton.setAttribute('aria-label', x('Close'));
    closeButton.addEventListener('click', () => close());

    content = h('div', 'neo-ext-aidict-body');
    card.appendChild(title);
    card.appendChild(closeButton);
    card.appendChild(content);
    el.appendChild(card);
    document.body.appendChild(el);
    openEl = el;

    // Document capture, not the backdrop: clicking the dialog's own whitespace
    // moves focus to <body> and a handler on the box would never see Esc again.
    onKey = (event) => keyHandler(event);
    document.addEventListener('keydown', onKey, true);
    el.addEventListener('mousedown', (event) => {
      if (event.target === el) {
        event.preventDefault();
        close();
      }
    });

    const view = {
      element: el,
      get closed() { return closed; },
      setLoading,
      setFailure,
      setNone() {
        setFailure(reasons && reasons.reasonText ? reasons.reasonText('noclose', x) : x('No close word was found.'), { retry: true });
      },
      setResult,
      setForms: (key, value) => { if (formsView) formsView.set(key, value); },
      formsKey: (word, pos) => (formsView ? formsView.key(word, pos) : ''),
      close
    };
    setLoading();
    return view;
  }

  window.NeoAiDictionaryWindow = { open, close, otherModalOpen };
})();
