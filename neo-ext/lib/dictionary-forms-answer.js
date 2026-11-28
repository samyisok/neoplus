// NEO fork — the forms answer parser (adr-027)
//
// Pure: one JSON object per line, validated before the window sees it. A line
// is read inside a code fence; a bad line is dropped without losing the rest.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoDictionaryFormsAnswer = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const MAX_FORMS = 12;
  const MAX_WORD = 40;
  const MAX_LABEL = 40;
  const MAX_EXAMPLE = 300;

  const POS = {
    noun: 'noun',
    verb: 'verb',
    adjective: 'adjective',
    adj: 'adjective',
    adverb: 'adverb',
    adv: 'adverb'
  };

  const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
  const text = (value) => (typeof value === 'string' ? value.trim() : '');

  // A small model often ends the word with a full stop.
  const isNone = (value) => String(value).trim().replace(/[.!]+$/, '').toUpperCase() === 'NONE';

  // Cut an over-long example at a word boundary so the quotes do not end
  // mid-word.
  function cutText(value, max) {
    const source = text(value);
    if (source.length <= max) return source;
    const slice = source.slice(0, max);
    const at = slice.lastIndexOf(' ');
    return (at > max / 2 ? slice.slice(0, at) : slice).trim();
  }

  // One answer can be JSONL, a one-line array, or JSONL inside a code fence. A
  // line with braces that does not parse is skipped; prose carries no object.
  function readObjects(source) {
    const objects = [];
    if (typeof source !== 'string') return objects;
    const trimmed = source.trim();
    if (!trimmed || isNone(trimmed)) return objects;
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const value = JSON.parse(trimmed);
        if (Array.isArray(value)) {
          for (const item of value) if (isObject(item)) objects.push(item);
          return objects;
        }
      } catch { /* fall through to the line reader */ }
    }
    for (const sourceLine of trimmed.split(/\r?\n/)) {
      const first = sourceLine.indexOf('{');
      const last = sourceLine.lastIndexOf('}');
      if (first < 0 || last <= first) continue;
      let value = null;
      try { value = JSON.parse(sourceLine.slice(first, last + 1)); } catch { continue; }
      if (isObject(value)) objects.push(value);
      else if (Array.isArray(value)) {
        for (const item of value) if (isObject(item)) objects.push(item);
      }
    }
    return objects;
  }

  function cleanWord(value) {
    const word = text(value);
    if (!word || word.length > MAX_WORD || /\s/.test(word)) return '';
    return word;
  }

  function cleanPos(value) {
    const key = text(value).toLowerCase();
    return Object.hasOwn(POS, key) ? POS[key] : '';
  }

  function allowedPositions(value) {
    const list = Array.isArray(value) ? value : [value];
    const out = new Set();
    for (const item of list) {
      const pos = cleanPos(item);
      if (pos) out.add(pos);
    }
    return out;
  }

  function parse(source, options = {}) {
    if (typeof source === 'string' && isNone(source.trim())) {
      return { ok: true, none: true, forms: [] };
    }
    const objects = readObjects(source);
    if (!objects.length) return { ok: false, reason: 'unreadable' };

    const allowed = allowedPositions(options.pos);
    const forms = [];
    const seen = new Set();
    let sawNone = false;
    for (const value of objects) {
      const word = cleanWord(value.word);
      // A model that wraps its NONE in JSON means the same as the bare line.
      if (word && isNone(word)) { sawNone = true; continue; }
      const label = text(value.label);
      if (label.length > MAX_LABEL) continue;
      const pos = cleanPos(value.pos);
      if (!word || !label || !pos) continue;
      if (allowed.size && !allowed.has(pos)) continue;
      const key = word.toLowerCase() + '\u0000' + label.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const form = { word, label, pos };
      const example = cutText(value.example, MAX_EXAMPLE);
      if (example) form.example = example;
      forms.push(form);
      if (forms.length >= MAX_FORMS) break;
    }

    if (!forms.length) {
      return sawNone ? { ok: true, none: true, forms: [] } : { ok: false, reason: 'unreadable' };
    }
    return { ok: true, none: false, forms };
  }

  return {
    MAX_FORMS, MAX_WORD, MAX_LABEL, MAX_EXAMPLE,
    readObjects, parse, isNone
  };
});
