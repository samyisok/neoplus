// NEO fork — the record store's ordering rules (adr-026)
//
// The order module is the one owner of "newest modified first" and of the
// title/id and name/id tiebreaks. The store facade delegates to it.

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const order = require('../neo-ext/lib/records-order.js');

test('records-order: touch stamps one record and nothing else', () => {
  const record = { id: 'a', title: 'A', modifiedAt: 5 };
  const same = order.touch(record, 42);
  assert.equal(same, record);
  assert.equal(record.modifiedAt, 42);
  assert.deepEqual(Object.keys(record).sort(), ['id', 'modifiedAt', 'title']);
});

test('records-order: byTitleThenId compares title, then id', () => {
  const first = { id: 'b', title: 'Alpha' };
  const second = { id: 'a', title: 'Alpha' };
  assert.ok(order.byTitleThenId(first, second) > 0);
  assert.ok(order.byTitleThenId({ id: 'a', title: 'Beta' }, second) > 0);
  assert.equal(order.byTitleThenId(second, { id: 'a', title: 'Alpha' }), 0);
});

test('records-order: byNameThenId compares name, then id', () => {
  assert.ok(order.byNameThenId({ id: 'a', name: 'Beta' }, { id: 'b', name: 'Alpha' }) > 0);
  assert.ok(order.byNameThenId({ id: 'b', name: 'Alpha' }, { id: 'a', name: 'Alpha' }) > 0);
});

test('records-order: sortByModified is newest first, then title, then id', () => {
  const sorted = order.sortByModified([
    { id: 'a', title: 'Same', modifiedAt: 10 },
    { id: 'b', title: 'Same', modifiedAt: 10 },
    { id: 'c', title: 'Zeta', modifiedAt: 10 },
    { id: 'd', title: 'Newest', modifiedAt: 20 }
  ]);
  assert.deepEqual(sorted.map((record) => record.id), ['d', 'a', 'b', 'c']);
});

test('records-order: sortByModified does not mutate its input', () => {
  const list = [{ id: 'a', title: 'A', modifiedAt: 1 }, { id: 'b', title: 'B', modifiedAt: 2 }];
  const sorted = order.sortByModified(list);
  assert.deepEqual(list.map((record) => record.id), ['a', 'b']);
  assert.deepEqual(sorted.map((record) => record.id), ['b', 'a']);
});

test('records-store: no mutation writes modifiedAt itself', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'neo-ext', 'lib', 'records-store.js'), 'utf8');
  assert.equal(/\.modifiedAt\s*=\s*now\b/.test(source), false, 'touch() is the only writer of modifiedAt');
});
