// NEO fork — AI Dictionary answer parser (adr-020)
//
// Pure: the model answers with one JSON object per sense. A line is read even
// inside a code fence; a bad line is dropped without losing the rest. The window
// only ever receives the validated candidates this module returns.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoDictionaryAnswer = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const MAX_CANDIDATES = 5;
  const MAX_SENSES = 4;
  const MAX_WORD = 40;
  const MAX_WORDS = 3;
  const MAX_DEFINITION = 400;
  const MAX_SYNONYMS = 5;
  const MAX_SYNONYM = 40;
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

  // One answer can be JSONL, a one-line array, or JSONL inside a code fence. A
  // line with braces that does not parse is skipped; prose carries no object.
  function readObjects(source) {
    const objects = [];
    if (typeof source !== 'string') return objects;
    const trimmed = source.trim();
    if (!trimmed || trimmed.toUpperCase() === 'NONE') return objects;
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
      if (first < 0 && last < 0) continue;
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
    if (!word || word.length > MAX_WORD || /[\r\n]/.test(word)) return '';
    if (word.split(/\s+/).length > MAX_WORDS) return '';
    return word;
  }

  function cleanSynonyms(value) {
    const list = Array.isArray(value) ? value : [];
    const seen = new Set();
    const out = [];
    for (const item of list) {
      const word = text(item);
      if (!word || word.length > MAX_SYNONYM) continue;
      const key = word.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(word);
      if (out.length >= MAX_SYNONYMS) break;
    }
    return out;
  }

  function parse(source) {
    if (typeof source === 'string' && source.trim().toUpperCase() === 'NONE') {
      return { ok: true, none: true, candidates: [] };
    }
    const objects = readObjects(source);
    if (!objects.length) return { ok: false, reason: 'unreadable' };

    const candidates = [];
    const byWord = new Map();
    for (const value of objects) {
      const word = cleanWord(value.word);
      const posKey = text(value.pos).toLowerCase();
      const pos = Object.hasOwn(POS, posKey) ? POS[posKey] : '';
      const definition = text(value.definition).slice(0, MAX_DEFINITION);
      if (!word || !pos || !definition) continue;

      const key = word.toLowerCase();
      let candidate = byWord.get(key);
      if (!candidate) {
        if (candidates.length >= MAX_CANDIDATES) continue;
        candidate = { word, senses: [] };
        byWord.set(key, candidate);
        candidates.push(candidate);
      }
      if (candidate.senses.length >= MAX_SENSES) continue;

      const duplicate = candidate.senses.some((sense) =>
        sense.pos === pos && sense.definition.toLowerCase() === definition.toLowerCase());
      if (duplicate) continue;

      const sense = { pos, definition, synonyms: cleanSynonyms(value.synonyms) };
      const example = text(value.example).slice(0, MAX_EXAMPLE);
      if (example) sense.example = example;
      candidate.senses.push(sense);
    }

    if (!candidates.length) return { ok: false, reason: 'unreadable' };
    return { ok: true, none: false, candidates };
  }

  return {
    MAX_CANDIDATES, MAX_SENSES, MAX_WORD, MAX_WORDS, MAX_DEFINITION,
    MAX_SYNONYMS, MAX_SYNONYM, MAX_EXAMPLE,
    readObjects, parse
  };
});
