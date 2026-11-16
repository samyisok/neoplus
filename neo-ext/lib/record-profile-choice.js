// NEO fork — the profile each book remembers on this device (adr-022)
//
// Pure: parse, prune, resolve, and remember a map of book id to profile id.
// The caller owns localStorage.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoRecordProfileChoice = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const LIMIT = 1000;

  function isObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  function parse(text) {
    if (typeof text !== 'string' || !text) return {};
    let value;
    try { value = JSON.parse(text); } catch { return {}; }
    if (!isObject(value)) return {};
    const out = {};
    for (const [bookId, profileId] of Object.entries(value)) {
      if (!bookId || bookId === '__proto__' || bookId === 'constructor' || bookId === 'prototype') continue;
      if (typeof profileId !== 'string' || !profileId) continue;
      out[bookId] = profileId;
    }
    return out;
  }

  function prune(map, limit = LIMIT) {
    if (!isObject(map)) return {};
    const keys = Object.keys(map);
    const keep = Number.isFinite(limit) && limit >= 0 ? Math.floor(limit) : LIMIT;
    if (keys.length <= keep) return { ...map };
    const out = {};
    for (const key of keys.slice(keys.length - keep)) out[key] = map[key];
    return out;
  }

  // A remembered profile that is gone is All Records, with no error.
  function choiceFor(map, bookId, activeIds) {
    if (!bookId || !isObject(map)) return null;
    const stored = map[bookId];
    if (typeof stored !== 'string' || !stored) return null;
    const live = activeIds instanceof Set ? activeIds : new Set(activeIds || []);
    return live.has(stored) ? stored : null;
  }

  // Deleting then re-inserting keeps insertion order meaningful: the writer's
  // latest choice is the most recent, not the first time the book was opened.
  function remember(map, bookId, profileId) {
    const out = { ...(isObject(map) ? map : {}) };
    if (!bookId) return out;
    delete out[bookId];
    if (typeof profileId === 'string' && profileId) out[bookId] = profileId;
    return prune(out);
  }

  return { LIMIT, parse, prune, choiceFor, remember };
});
