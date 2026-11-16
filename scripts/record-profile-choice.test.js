// NEO fork — the profile each book remembers on this device (adr-022)
//
// Pure: a JSON map of book id to profile id, parsed and resolved without
// touching localStorage.

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const choice = require('../neo-ext/lib/record-profile-choice.js');

test('record-profile-choice: unreadable or non-object text reads as empty', () => {
  for (const value of [null, undefined, '', 'not json', '[]', '"x"', '3']) {
    assert.deepEqual(choice.parse(value), {}, String(value));
  }
  assert.deepEqual(choice.parse('{"book-1":"p1"}'), { 'book-1': 'p1' });
  assert.deepEqual(choice.parse('{"book-1":3,"book-2":"p2"}'), { 'book-2': 'p2' });
  assert.deepEqual(choice.parse('{"__proto__":"p1","constructor":"p2","book-1":"p1"}'), { 'book-1': 'p1' });
});

test('record-profile-choice: a choice resolves only for this book and a live profile', () => {
  const map = { 'book-1': 'p1', 'book-2': 'gone' };
  const live = new Set(['p1', 'p2']);
  assert.equal(choice.choiceFor(map, 'book-1', live), 'p1');
  assert.equal(choice.choiceFor(map, 'book-2', live), null);
  assert.equal(choice.choiceFor(map, 'book-3', live), null);
  assert.equal(choice.choiceFor(map, '', live), null);
  assert.equal(choice.choiceFor({}, 'book-1', live), null);
});

test('record-profile-choice: prune keeps the most recently remembered entries', () => {
  const map = { a: 'p1', b: 'p2', c: 'p3' };
  assert.deepEqual(choice.prune(map, 2), { b: 'p2', c: 'p3' });
  assert.deepEqual(choice.prune(map, 10), map);
  assert.equal(Object.keys(map).length, 3, 'prune does not mutate its input');
});

test('record-profile-choice: remember returns a new map and All Records removes the entry', () => {
  const before = { a: 'p1' };
  const next = choice.remember(before, 'b', 'p2');
  assert.deepEqual(next, { a: 'p1', b: 'p2' });
  assert.deepEqual(before, { a: 'p1' });
  assert.deepEqual(choice.remember(next, 'a', null), { b: 'p2' });
  const moved = choice.remember({ a: 'p1', b: 'p2' }, 'a', 'p9');
  assert.deepEqual(Object.keys(moved), ['b', 'a'], 'a remembered choice counts as recent');
  assert.equal(moved.a, 'p9');
});
