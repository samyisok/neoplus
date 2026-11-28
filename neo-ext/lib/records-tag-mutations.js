// NEO fork — tag mutations for the record store (adr-026)
//
// Pure: no DOM, no filesystem. What a tag is stays in record-tags.js; this
// module owns only adding and removing one tag on a record.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoRecordsTagMutations = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function create({ findRecord, touch, rules }) {
    function addTag(store, id, text, now = Date.now()) {
      const record = findRecord(store, id);
      if (!record) return { ok: false, reason: 'missing' };
      const clean = rules.normalizeTag(text);
      if (!clean) return { ok: false, reason: 'tag' };
      if (clean.length > rules.MAX_TAG) return { ok: false, reason: 'long' };
      const key = rules.tagKey(clean);
      if (!Array.isArray(record.tags)) record.tags = [];
      const active = record.tags.filter((tag) => !tag.removedAt).length;
      const existing = record.tags.find((tag) => rules.tagKey(tag.text) === key);
      if (existing) {
        if (!existing.removedAt) return { ok: true, existing: true };
        if (active >= rules.MAX_TAGS) return { ok: false, reason: 'many' };
        existing.text = clean;
        existing.at = now;
        existing.removedAt = 0;
        touch(record, now);
        return { ok: true };
      }
      if (active >= rules.MAX_TAGS) return { ok: false, reason: 'many' };
      record.tags.push({ text: clean, at: now, removedAt: 0 });
      record.tags.sort((a, b) => a.text.localeCompare(b.text));
      touch(record, now);
      return { ok: true };
    }

    function removeTag(store, id, text, now = Date.now()) {
      const record = findRecord(store, id);
      if (!record) return { ok: false, reason: 'missing' };
      const key = rules.tagKey(text);
      if (!key) return { ok: false, reason: 'tag' };
      const tag = (record.tags || []).find((item) => !item.removedAt && rules.tagKey(item.text) === key);
      if (!tag) return { ok: false, reason: 'missing' };
      tag.removedAt = now;
      touch(record, now);
      return { ok: true };
    }

    return { addTag, removeTag };
  }

  return { create };
});
