// NEO fork — profile mutations for the record store (adr-026)
//
// Profile identity, caps, and membership merge stay in record-profiles.js.
// This module owns the store commands: create, rename, delete, and membership.

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const profiles = require('../neo-ext/lib/records-profile-mutations.js');
const rules = require('../neo-ext/lib/record-profiles.js');
const order = require('../neo-ext/lib/records-order.js');

const at = 1_700_000_000_000;

function room() {
  let next = 0;
  const activeProfiles = (store) => rules.activeProfiles(store.profiles || []);
  return profiles.create({
    rules,
    newId: () => 'p' + (++next),
    findRecord: (store, id) => (store.records || []).find((r) => r.id === id && !r.deletedAt) || null,
    findProfile: (store, id) => rules.findProfile(store.profiles || [], id),
    profilesOf: (store) => (store.profiles || []),
    activeProfiles,
    sortStore: (store) => {
      store.folders.sort(order.byNameThenId);
      store.records.sort(order.byTitleThenId);
      return store;
    },
    touch: order.touch
  });
}

const store = () => ({
  format: 1,
  folders: [],
  records: [{ id: 'r1', title: 'A', profiles: [], modifiedAt: at, deletedAt: 0 }],
  profiles: []
});

test('records-profile-mutations: a profile is created, stamped, and sorted', () => {
  const ops = room();
  const value = store();
  const added = ops.addProfile(value, '  Series  ', at + 1);
  assert.equal(added.ok, true);
  assert.equal(added.profile.name, 'Series');
  assert.equal(added.profile.nameAt, at + 1);
  assert.equal(ops.addProfile(value, 'Book', at + 2).ok, true);
  assert.deepEqual(rules.activeProfiles(value.profiles).map((p) => p.name), ['Book', 'Series']);
});

test('records-profile-mutations: reserved, blank, and duplicate names are refused', () => {
  const ops = room();
  const value = store();
  ops.addProfile(value, 'Series', at);
  for (const name of ['', '   ', 'All Records', 'series', 'x'.repeat(rules.MAX_NAME + 1)]) {
    assert.deepEqual(ops.addProfile(value, name, at), { ok: false, reason: 'name' }, name);
  }
});

test('records-profile-mutations: rename keeps the id and refuses a taken name', () => {
  const ops = room();
  const value = store();
  const one = ops.addProfile(value, 'One', at).profile;
  ops.addProfile(value, 'Two', at);
  assert.deepEqual(ops.renameProfile(value, 'missing', 'Three', at), { ok: false, reason: 'missing' });
  assert.deepEqual(ops.renameProfile(value, one.id, 'Two', at), { ok: false, reason: 'name' });
  assert.equal(ops.renameProfile(value, one.id, 'Three', at + 4).ok, true);
  assert.equal(one.name, 'Three');
  assert.equal(one.nameAt, at + 4);
});

test('records-profile-mutations: deleting a profile keeps the memberships and stamps nothing', () => {
  const ops = room();
  const value = store();
  const one = ops.addProfile(value, 'One', at).profile;
  assert.equal(ops.addProfileToRecord(value, 'r1', one.id, at + 1).ok, true);
  const stamp = value.records[0].modifiedAt;
  assert.equal(ops.deleteProfile(value, one.id, at + 2).ok, true);
  assert.equal(one.deletedAt, at + 2);
  assert.equal(value.records[0].profiles.length, 1);
  assert.equal(value.records[0].profiles[0].removedAt, 0);
  assert.equal(value.records[0].modifiedAt, stamp);
});

test('records-profile-mutations: membership add, duplicate, and removal', () => {
  const ops = room();
  const value = store();
  const one = ops.addProfile(value, 'One', at).profile;
  assert.deepEqual(ops.addProfileToRecord(value, 'r1', 'missing', at), { ok: false, reason: 'profile' });
  assert.equal(ops.addProfileToRecord(value, 'r1', one.id, at + 1).ok, true);
  assert.equal(value.records[0].modifiedAt, at + 1);
  assert.deepEqual(ops.addProfileToRecord(value, 'r1', one.id, at + 2), { ok: true, existing: true });
  assert.equal(value.records[0].modifiedAt, at + 1);
  assert.equal(ops.removeProfileFromRecord(value, 'r1', one.id, at + 3).ok, true);
  assert.equal(value.records[0].profiles[0].removedAt, at + 3);
  assert.equal(value.records[0].modifiedAt, at + 3);
  assert.deepEqual(ops.removeProfileFromRecord(value, 'r1', one.id, at + 4), { ok: false, reason: 'missing' });
});

test('records-profile-mutations: a record stops at the membership cap', () => {
  const ops = room();
  const value = store();
  const ids = [];
  for (let i = 0; i < rules.MAX_PROFILES_PER_RECORD + 1; i += 1) ids.push(ops.addProfile(value, 'P' + i, at).profile.id);
  for (const id of ids.slice(0, rules.MAX_PROFILES_PER_RECORD)) assert.equal(ops.addProfileToRecord(value, 'r1', id, at).ok, true);
  assert.deepEqual(ops.addProfileToRecord(value, 'r1', ids[ids.length - 1], at), { ok: false, reason: 'many' });
});

test('records-store: profile mutation rules live in their own module', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'neo-ext', 'lib', 'records-store.js'), 'utf8');
  assert.equal(source.includes('function addProfile('), true, 'the facade still exposes addProfile');
  assert.equal(source.includes('record.profiles.push'), false, 'membership add moved out');
});
