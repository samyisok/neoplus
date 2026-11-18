// NEO fork — record metadata disclosure state (adr-023)
//
// Pure: no DOM, no storage. The Records view keeps one state object and asks
// these rules whether a record's details are open.

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const details = require('../neo-ext/lib/record-details.js');

test('record-details: a fresh state hides details and a tag match opens them', () => {
  const state = details.empty();
  assert.equal(details.isOpen(state, 'r1', false), false);
  assert.equal(details.isOpen(state, 'r1', true), true);
  assert.equal(details.isOpen(state, 'r2', true), true);
});

test('record-details: an explicit open survives a no-match render and closes for a tag query until reset', () => {
  const state = details.empty();
  details.toggle(state, 'r1', false);
  assert.equal(details.isOpen(state, 'r1', false), true);

  details.toggle(state, 'r1', true);
  assert.equal(details.isOpen(state, 'r1', false), false);
  assert.equal(details.isOpen(state, 'r1', true), false, 'a close beats the tag match');

  details.resetSearch(state);
  assert.equal(details.isOpen(state, 'r1', true), true, 'a new query can open it again');
});

test('record-details: opening an auto-open record makes the choice explicit', () => {
  const state = details.empty();
  details.toggle(state, 'r1', false);
  assert.equal(details.isOpen(state, 'r1', true), true);
  assert.equal(details.isOpen(state, 'r1', false), true);
});

test('record-details: an explicit open removes a stale close', () => {
  const state = details.empty();
  state.closed.add('r1');
  assert.equal(details.isOpen(state, 'r1', false), false);
  details.toggle(state, 'r1', false);
  assert.equal(state.open.has('r1'), true);
  assert.equal(state.closed.has('r1'), false);
  assert.equal(details.isOpen(state, 'r1', false), true);
});

test('record-details: forget removes a record from both sets', () => {
  const state = details.empty();
  details.toggle(state, 'r1', false);
  details.toggle(state, 'r2', true);
  assert.equal(details.isOpen(state, 'r1', false), true);
  assert.equal(details.isOpen(state, 'r2', true), false);
  details.forget(state, 'r1');
  details.forget(state, 'r2');
  assert.equal(details.isOpen(state, 'r1', false), false);
  assert.equal(details.isOpen(state, 'r2', true), true, 'forget clears the close so a search can open it');
});

test('record-details: resetSearch keeps explicit opens and clears only closes', () => {
  const state = details.empty();
  details.toggle(state, 'r1', false);
  details.toggle(state, 'r2', true);
  details.resetSearch(state);
  assert.equal(details.isOpen(state, 'r1', false), true);
  assert.equal(details.isOpen(state, 'r2', true), true);
});

test('record-details: clear empties both sets without replacing them', () => {
  const state = details.empty();
  details.toggle(state, 'r1', false);
  details.toggle(state, 'r2', true);
  const open = state.open;
  details.clear(state);
  assert.equal(state.open, open);
  assert.equal(state.open.size, 0);
  assert.equal(state.closed.size, 0);
  assert.equal(details.isOpen(state, 'r1', false), false);
});
