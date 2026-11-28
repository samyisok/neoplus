// NEO fork — the records list is a facade over row and draft renderers (adr-026)

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

test('records-row: the row module owns a record row and its strips', () => {
  const mod = require('../neo-ext/records-row.js');
  assert.equal(typeof mod.create, 'function');
  const source = fs.readFileSync(path.join(ROOT, 'neo-ext/records-row.js'), 'utf8');
  for (const name of ['function recordRow(', 'function profileStrip(', 'function tagStrip(']) {
    assert.ok(source.includes(name), name);
  }
});

test('records-draft: the draft module owns the draft row', () => {
  const mod = require('../neo-ext/records-draft.js');
  assert.equal(typeof mod.create, 'function');
  const source = fs.readFileSync(path.join(ROOT, 'neo-ext/records-draft.js'), 'utf8');
  assert.ok(source.includes('function draftRow('));
});

test('records-list: the list renders through the two modules', () => {
  const source = fs.readFileSync(path.join(ROOT, 'neo-ext/records-list.js'), 'utf8');
  assert.ok(source.includes('rowFactory.create('));
  assert.ok(source.includes('draftFactory.create('));
  assert.equal(source.includes('function recordRow('), false);
  assert.equal(source.includes('function draftRow('), false);
  assert.equal(source.includes('function profileStrip('), false);
  assert.equal(source.includes('function tagStrip('), false);
});
