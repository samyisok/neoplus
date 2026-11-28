// NEO fork — the AI Dictionary window (adr-020)
//
// One responsibility: show the closest words, then the chosen word's senses,
// and let the writer dismiss the dialog. It never touches the manuscript and it
// renders every model string as text, never as markup.

'use strict';

(function () {
  const POS = { noun: 'Noun', verb: 'Verb', adjective: 'Adjective', adverb: 'Adverb' };
  const reasons = (typeof window !== 'undefined' && window.NeoRephraseReasons) || null;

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
  let formsCache = new Map();
  let formsHost = null;
  let formsKeyOnScreen = '';
  let formsHeld = null;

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
    formsKeyOnScreen = '';
    formsHeld = null;
    formsCache = new Map();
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
    formsKeyOnScreen = '';
    formsHeld = null;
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

  function formsKey(word, pos) {
    const list = [...new Set((Array.isArray(pos) ? pos : []).filter(Boolean)
      .map((item) => String(item).toLowerCase()))].sort();
    return String(word || '').toLowerCase() + '|' + list.join(',');
  }

  function formsPosition(candidate) {
    const seen = new Set();
    const out = [];
    for (const sense of Array.isArray(candidate.senses) ? candidate.senses : []) {
      if (!sense || !sense.pos || seen.has(sense.pos)) continue;
      seen.add(sense.pos);
      out.push(sense.pos);
    }
    return out;
  }

  function baseLabel(pos) {
    if (pos.length > 1) return 'base';
    if (pos[0] === 'noun') return 'singular';
    if (pos[0] === 'adjective' || pos[0] === 'adverb') return 'positive';
    return 'base';
  }

  function formsPayload(candidate, pos) {
    const sense = Array.isArray(candidate.senses) ? candidate.senses[0] : null;
    return {
      word: candidate.word,
      pos,
      definition: sense && typeof sense.definition === 'string' ? sense.definition : '',
      key: formsKey(candidate.word, pos)
    };
  }

  function formRow(form) {
    const row = h('div', 'neo-ext-aidict-form');
    row.appendChild(h('span', 'neo-ext-aidict-form-word', form.word));
    if (form.label) row.appendChild(h('span', 'neo-ext-aidict-form-label', x(form.label)));
    if (typeof form.example === 'string' && form.example.trim()) {
      row.appendChild(h('p', 'neo-ext-aidict-form-ex', `“${form.example}”`));
    }
    return row;
  }

  function paintForms(candidate, pos) {
    if (!formsHost) return;
    const key = formsKey(candidate.word, pos);
    formsKeyOnScreen = key;
    formsHeld = { candidate, pos };
    formsHost.textContent = '';
    formsHost.appendChild(h('h4', 'neo-ext-aidict-forms-title', x('Forms')));
    const value = formsCache.get(key);
    if (!value) {
      formsHost.appendChild(h('p', 'neo-ext-aidict-forms-status', x('Looking up the forms…')));
      return;
    }
    if (!value.ok) {
      formsHost.appendChild(h('p', 'neo-ext-aidict-forms-status is-error', x('The forms could not be loaded.')));
      const retry = h('button', 'neo-ext-aidict-forms-retry', x('Try again'));
      retry.type = 'button';
      retry.addEventListener('click', () => {
        if (closed || formsKeyOnScreen !== key) return;
        formsCache.delete(key);
        paintForms(candidate, pos);
        if (typeof onFormsCb === 'function') onFormsCb(formsPayload(candidate, pos));
      });
      formsHost.appendChild(retry);
      if (!focusables.includes(retry)) focusables.push(retry);
      return;
    }
    const spelling = String(candidate.word || '').toLowerCase();
    const mine = value.forms.find((form) => String(form.word || '').toLowerCase() === spelling) || null;
    const base = { word: candidate.word, label: baseLabel(pos) };
    if (mine && mine.example) base.example = mine.example;
    formsHost.appendChild(formRow(base));
    const others = value.forms.filter((form) => String(form.word || '').toLowerCase() !== spelling);
    for (const form of others) formsHost.appendChild(formRow(form));
    if (!others.length) {
      formsHost.appendChild(h('p', 'neo-ext-aidict-forms-status', x('No other forms were found.')));
    }
  }

  function setForms(key, value) {
    if (closed || !formsHost) return;
    formsCache.set(key, value);
    if (key !== formsKeyOnScreen || !formsHeld) return;
    paintForms(formsHeld.candidate, formsHeld.pos);
  }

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
    formsKeyOnScreen = '';
    formsHeld = null;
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
    const pos = formsPosition(candidate);
    formsHost = h('section', 'neo-ext-aidict-forms');
    content.appendChild(formsHost);
    paintForms(candidate, pos);
    if (!formsCache.has(formsKey(candidate.word, pos)) && typeof onFormsCb === 'function') {
      onFormsCb(formsPayload(candidate, pos));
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
    formsKeyOnScreen = '';
    formsHeld = null;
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
    formsCache = new Map();
    formsHost = null;
    formsKeyOnScreen = '';
    formsHeld = null;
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
      setForms,
      formsKey,
      close
    };
    setLoading();
    return view;
  }

  window.NeoAiDictionaryWindow = { open, close, otherModalOpen };
})();
