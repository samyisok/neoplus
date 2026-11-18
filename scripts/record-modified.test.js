// NEO fork — a record's hidden last-modified time (adr-025)
//
// Pure: the store stamps every real edit, derives a time for old records, and
// sorts groups newest-first without ever showing the number.

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const store = require('../neo-ext/lib/records-store.js');
const profiles = require('../neo-ext/lib/record-profiles.js');

const at = 1_700_000_000_000;
const oldRecord = (id, title, extra = {}) => ({
  id,
  folderId: null,
  title,
  titleAt: at,
  body: '',
  bodyAt: at,
  folderAt: at,
  createdAt: at,
  tags: [],
  profiles: [],
  deletedAt: 0,
  ...extra
});

test('record-modified: a new record is stamped at creation', () => {
  const r = store.newRecord('John Silver', null, at);
  assert.equal(r.modifiedAt, at);
});

test('record-modified: an old record derives the newest existing stamp', () => {
  const s = store.normalize({
    format: 1,
    folders: [],
    profiles: [profiles.cleanProfile({ id: 'p1', name: 'Silver', nameAt: at, createdAt: at, deletedAt: 0 }, at)],
    records: [
      oldRecord('r1', 'John Silver', {
        bodyAt: at + 20,
        tags: [{ text: 'Long Chen', at: at + 30, removedAt: 0 }],
        profiles: [{ id: 'p1', at: at + 40, removedAt: 0 }]
      }),
      oldRecord('r2', 'Flint', {
        bodyAt: at + 20,
        tags: [{ text: 'Parrot', at: at + 40, removedAt: 0 }],
        profiles: [{ id: 'p1', at: at + 30, removedAt: 0 }]
      })
    ]
  });
  assert.equal(s.ok, true);
  assert.equal(s.store.records.find((r) => r.id === 'r1').modifiedAt, at + 40);
  assert.equal(s.store.records.find((r) => r.id === 'r2').modifiedAt, at + 40);
});

test('record-modified: every real record edit refreshes the time', () => {
  const s = store.empty();
  store.addRecord(s, 'John Silver', null, at);
  const id = s.records[0].id;
  const p = store.addProfile(s, 'Silver Series', at).profile;
  assert.equal(store.renameRecord(s, id, 'John Silver II', at + 1).ok, true);
  assert.equal(s.records[0].modifiedAt, at + 1);
  assert.equal(store.setBody(s, id, 'A missing leg.', at + 2).ok, true);
  assert.equal(s.records[0].modifiedAt, at + 2);
  const f = store.addFolder(s, 'Characters', at).folder;
  assert.equal(store.moveRecord(s, id, f.id, at + 3).ok, true);
  assert.equal(s.records[0].modifiedAt, at + 3);
  assert.equal(store.addTag(s, id, 'Long Chen', at + 4).ok, true);
  assert.equal(s.records[0].modifiedAt, at + 4);
  assert.equal(store.removeTag(s, id, 'Long Chen', at + 5).ok, true);
  assert.equal(s.records[0].modifiedAt, at + 5);
  assert.equal(store.addProfileToRecord(s, id, p.id, at + 6).ok, true);
  assert.equal(s.records[0].modifiedAt, at + 6);
  assert.equal(store.removeProfileFromRecord(s, id, p.id, at + 7).ok, true);
  assert.equal(s.records[0].modifiedAt, at + 7);
  assert.equal(store.addTag(s, id, 'Long Chen', at + 8).ok, true);
  assert.equal(s.records[0].modifiedAt, at + 8);
  assert.equal(store.addProfileToRecord(s, id, p.id, at + 9).ok, true);
  assert.equal(s.records[0].modifiedAt, at + 9);
});

test('record-modified: a no-op title, body, or folder change does not refresh', () => {
  const s = store.empty();
  store.addRecord(s, 'John Silver', null, at);
  const id = s.records[0].id;
  store.renameRecord(s, id, 'John Silver', at + 1);
  assert.equal(s.records[0].modifiedAt, at);
  store.setBody(s, id, '', at + 2);
  assert.equal(s.records[0].modifiedAt, at);
  store.moveRecord(s, id, null, at + 3);
  assert.equal(s.records[0].modifiedAt, at);
});

test('record-modified: a no-op tag or profile change does not refresh', () => {
  const s = store.empty();
  const p = store.addProfile(s, 'Silver Series', at).profile;
  store.addRecord(s, 'John Silver', null, at);
  const id = s.records[0].id;
  store.addTag(s, id, 'Long Chen', at + 1);
  const before = s.records[0].modifiedAt;
  assert.deepEqual(store.addTag(s, id, 'long chen', at + 2), { ok: true, existing: true });
  assert.equal(s.records[0].modifiedAt, before);
  store.addProfileToRecord(s, id, p.id, at + 3);
  const beforeProfile = s.records[0].modifiedAt;
  assert.equal(store.addProfileToRecord(s, id, p.id, at + 4).ok, true);
  assert.equal(s.records[0].modifiedAt, beforeProfile);
  assert.equal(store.removeTag(s, id, 'Missing', at + 5).ok, false);
  assert.equal(s.records[0].modifiedAt, beforeProfile);
  assert.equal(store.removeProfileFromRecord(s, id, 'missing', at + 6).ok, false);
  assert.equal(s.records[0].modifiedAt, beforeProfile);
});

test('record-modified: deleteFolder re-homes and refreshes its records', () => {
  const s = store.empty();
  const f = store.addFolder(s, 'Characters', at).folder;
  store.addRecord(s, 'John Silver', f.id, at);
  const id = s.records[0].id;
  assert.equal(store.deleteFolder(s, f.id, at + 10).ok, true);
  const rec = s.records.find((r) => r.id === id);
  assert.equal(rec.folderId, null);
  assert.equal(rec.modifiedAt, at + 10);
});

test('record-modified: a stored time newer than the stamps survives normalize', () => {
  const r = oldRecord('r1', 'John Silver', { bodyAt: at + 5, modifiedAt: at + 90 });
  const out = store.normalize({ format: 1, folders: [], records: [r] });
  assert.equal(out.ok, true);
  assert.equal(out.store.records[0].modifiedAt, at + 90);
});

test('record-modified: merge keeps the larger modified time', () => {
  const a = store.normalize({ format: 1, folders: [], records: [oldRecord('r1', 'John Silver', { modifiedAt: at + 1 })] }).store;
  const b = store.normalize({ format: 1, folders: [], records: [oldRecord('r1', 'John Silver', { modifiedAt: at + 5 })] }).store;
  const merged = store.merge(a, b, at + 10);
  assert.equal(merged.ok, true);
  assert.equal(merged.store.records[0].modifiedAt, at + 5);
});

test('record-modified: the comparator sorts newest first and ties by title then id', () => {
  const list = [
    oldRecord('r2', 'Zulu', { modifiedAt: at + 1 }),
    oldRecord('r3', 'Alpha', { modifiedAt: at + 1 }),
    oldRecord('r1', 'Newest', { modifiedAt: at + 5 })
  ];
  const sorted = store.sortByModified(list);
  assert.deepEqual(sorted.map((r) => r.id), ['r1', 'r3', 'r2']);
  assert.deepEqual(list.map((r) => r.id), ['r2', 'r3', 'r1'], 'sortByModified does not mutate its input');
  const sameTitle = [oldRecord('r-b', 'Same', { modifiedAt: at }), oldRecord('r-a', 'Same', { modifiedAt: at })];
  assert.deepEqual(store.sortByModified(sameTitle).map((r) => r.id), ['r-a', 'r-b']);
});

test('record-modified: a record with no stamps sorts at zero', () => {
  const out = store.normalize({ format: 1, folders: [], records: [{ id: 'r1', title: 'Old', deletedAt: 0 }] });
  assert.equal(out.ok, true);
  assert.equal(out.store.records[0].modifiedAt, 0);
});
