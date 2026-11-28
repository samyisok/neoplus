// NEO fork — folder mutations (adr-026)
//
// The folder module owns the name rules and the delete-and-re-home step. The
// store facade passes its identity and ordering helpers in.

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const folders = require('../neo-ext/lib/records-folders.js');
const order = require('../neo-ext/lib/records-order.js');

const at = 1_700_000_000_000;

function room() {
  let next = 0;
  const room = {
    maxTitle: 200,
    newFolder: (name, now) => ({ id: 'f' + (++next), name, nameAt: now, createdAt: now, deletedAt: 0 }),
    findFolder: (store, id) => (store.folders || []).find((f) => f.id === id && !f.deletedAt) || null,
    sortStore: (store) => {
      store.folders.sort(order.byNameThenId);
      store.records.sort(order.byTitleThenId);
      return store;
    },
    touch: order.touch
  };
  return folders.create(room);
}

const store = () => ({ format: 1, folders: [], records: [], profiles: [] });
const rec = (id, folderId = null) => ({
  id, folderId, title: id, titleAt: at, body: '', bodyAt: at, folderAt: at,
  createdAt: at, modifiedAt: at, deletedAt: 0
});

test('records-folders: a trimmed name becomes a folder in name order', () => {
  const ops = room();
  const value = store();
  const added = ops.addFolder(value, '  Worlds  ', at + 1);
  assert.equal(added.ok, true);
  assert.equal(added.folder.name, 'Worlds');
  assert.equal(added.folder.nameAt, at + 1);
  assert.equal(ops.addFolder(value, 'Antarctica', at + 2).ok, true);
  assert.deepEqual(value.folders.map((f) => f.name), ['Antarctica', 'Worlds']);
});

test('records-folders: empty, overlong, reserved, and duplicate names are refused', () => {
  const ops = room();
  const value = store();
  ops.addFolder(value, 'Worlds', at);
  for (const name of ['', '   ', 'Unsorted', 'unsorted', 'WORLDS', 'x'.repeat(201)]) {
    assert.deepEqual(ops.addFolder(value, name, at), { ok: false, reason: 'name' }, name);
  }
  assert.equal(value.folders.length, 1);
});

test('records-folders: rename keeps the id and refuses a taken name', () => {
  const ops = room();
  const value = store();
  const one = ops.addFolder(value, 'One', at).folder;
  ops.addFolder(value, 'Two', at);
  assert.deepEqual(ops.renameFolder(value, 'missing', 'Three', at), { ok: false, reason: 'missing' });
  assert.deepEqual(ops.renameFolder(value, one.id, 'Two', at), { ok: false, reason: 'name' });
  assert.equal(ops.renameFolder(value, one.id, ' Three ', at + 5).ok, true);
  assert.equal(one.id, value.folders.find((f) => f.name === 'Three').id);
  assert.equal(one.nameAt, at + 5);
});

test('records-folders: delete re-homes its records and stamps them', () => {
  const ops = room();
  const value = store();
  const one = ops.addFolder(value, 'One', at).folder;
  const a = rec('a', one.id);
  const b = rec('b', one.id);
  const c = rec('c', null);
  value.records.push(a, b, c);
  assert.deepEqual(ops.deleteFolder(value, 'missing', at), { ok: false, reason: 'missing' });
  assert.equal(ops.deleteFolder(value, one.id, at + 9).ok, true);
  assert.equal(one.deletedAt, at + 9);
  for (const record of [a, b]) {
    assert.equal(record.folderId, null);
    assert.equal(record.folderAt, at + 9);
    assert.equal(record.modifiedAt, at + 9);
  }
  assert.equal(c.modifiedAt, at);
  assert.equal(c.folderAt, at);
});

test('records-store: folder rules live in their own module', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'neo-ext', 'lib', 'records-store.js'), 'utf8');
  assert.equal(source.includes('toLocaleLowerCase'), false, 'duplicate-name rule moved out');
  assert.equal(source.includes("'unsorted'"), false, 'reserved name moved out');
});
