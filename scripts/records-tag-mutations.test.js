// NEO fork — tag mutations for the record store (adr-026)
//
// Tag identity stays in record-tags.js. This module owns only what adding and
// removing one tag does to a record and its timestamps.

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const tags = require('../neo-ext/lib/records-tag-mutations.js');
const tagRules = require('../neo-ext/lib/record-tags.js');
const order = require('../neo-ext/lib/records-order.js');

const at = 1_700_000_000_000;

function room() {
  return tags.create({
    findRecord: (store, id) => (store.records || []).find((r) => r.id === id && !r.deletedAt) || null,
    touch: order.touch,
    rules: tagRules
  });
}

const store = () => ({
  format: 1,
  folders: [],
  records: [{ id: 'r1', title: 'A', tags: [], modifiedAt: at, deletedAt: 0 }],
  profiles: []
});

test('records-tag-mutations: a new tag is added, sorted, and stamped', () => {
  const ops = room();
  const value = store();
  assert.equal(ops.addTag(value, 'r1', '  Zulu ', at + 1).ok, true);
  assert.equal(ops.addTag(value, 'r1', 'alpha', at + 2).ok, true);
  assert.deepEqual(value.records[0].tags.map((tag) => tag.text), ['alpha', 'Zulu']);
  assert.equal(value.records[0].modifiedAt, at + 2);
});

test('records-tag-mutations: the same tag twice is one tag and no new stamp', () => {
  const ops = room();
  const value = store();
  ops.addTag(value, 'r1', 'alpha', at + 1);
  value.records[0].modifiedAt = at + 5;
  assert.deepEqual(ops.addTag(value, 'r1', 'ALPHA', at + 9), { ok: true, existing: true });
  assert.equal(value.records[0].tags.length, 1);
  assert.equal(value.records[0].modifiedAt, at + 5);
});

test('records-tag-mutations: re-adding a removed tag revives it', () => {
  const ops = room();
  const value = store();
  ops.addTag(value, 'r1', 'alpha', at + 1);
  assert.equal(ops.removeTag(value, 'r1', 'alpha', at + 2).ok, true);
  assert.equal(value.records[0].tags[0].removedAt, at + 2);
  assert.equal(ops.addTag(value, 'r1', 'alpha', at + 3).ok, true);
  assert.equal(value.records[0].tags[0].removedAt, 0);
  assert.equal(value.records[0].modifiedAt, at + 3);
});

test('records-tag-mutations: every refusal keeps its own reason', () => {
  const ops = room();
  const value = store();
  assert.deepEqual(ops.addTag(value, 'missing', 'a', at), { ok: false, reason: 'missing' });
  assert.deepEqual(ops.addTag(value, 'r1', '   ', at), { ok: false, reason: 'tag' });
  assert.deepEqual(ops.addTag(value, 'r1', 'x'.repeat(tagRules.MAX_TAG + 1), at), { ok: false, reason: 'long' });
  assert.deepEqual(ops.removeTag(value, 'r1', 'absent', at), { ok: false, reason: 'missing' });
  assert.deepEqual(ops.removeTag(value, 'missing', 'absent', at), { ok: false, reason: 'missing' });
});

test('records-tag-mutations: the active cap counts live tags only', () => {
  const ops = room();
  const value = store();
  for (let i = 0; i < tagRules.MAX_TAGS; i += 1) assert.equal(ops.addTag(value, 'r1', 'tag' + i, at).ok, true);
  assert.deepEqual(ops.addTag(value, 'r1', 'one-more', at), { ok: false, reason: 'many' });
  ops.removeTag(value, 'r1', 'tag0', at);
  assert.equal(ops.addTag(value, 'r1', 'one-more', at).ok, true);
});

test('records-store: tag mutation rules live in their own module', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'neo-ext', 'lib', 'records-store.js'), 'utf8');
  assert.equal(source.includes('function addTag('), true, 'the facade still exposes addTag');
  assert.equal(source.includes('record.tags.push'), false, 'adding a tag moved out');
  assert.equal(source.includes('record.tags.sort'), false, 'sorting tags moved out');
});
