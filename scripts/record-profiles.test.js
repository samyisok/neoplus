// NEO fork — record profiles (adr-022)
//
// Pure: profile identity, membership events, and merge. The store calls this
// module rather than keeping a second copy of the rules.

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const profiles = require('../neo-ext/lib/record-profiles.js');

const at = 1_700_000_000_000;
const profile = (id, name, t = at, extra = {}) => ({
  id, name, nameAt: t, createdAt: t, deletedAt: 0, ...extra
});

test('record-profiles: names are trimmed, keyed without regard to case, and All Records is reserved', () => {
  assert.equal(profiles.normalizeName('  Silver Series  '), 'Silver Series');
  assert.equal(profiles.normalizeName('   '), '');
  assert.equal(profiles.profileKey('Silver Series'), profiles.profileKey('  silver series '));
  assert.equal(profiles.isReserved('All Records'), true);
  assert.equal(profiles.isReserved('  all records '), true);
  assert.equal(profiles.isReserved('All Records 2'), false);
});

test('record-profiles: a profile is validated and a tombstone may stand without a name', () => {
  const clean = profiles.cleanProfile(profile('p1', '  Silver Series '), at);
  assert.equal(clean.name, 'Silver Series');
  assert.equal(clean.nameAt, at);
  assert.equal(clean.deletedAt, 0);
  assert.equal(profiles.cleanProfile({ ...profile('p1', 'x'), id: '' }, at), null);
  assert.equal(profiles.cleanProfile(profile('p1', 'x'.repeat(201)), at), null);
  assert.equal(profiles.cleanProfile({ id: 'p1', deletedAt: at }, at).deletedAt, at);
});

test('record-profiles: active profiles are sorted, findable, and missing ones are not invented', () => {
  const list = [profile('p2', 'Book Two'), profile('p1', 'Silver Series'), profile('p3', 'Gone', at, { deletedAt: at })];
  const active = profiles.activeProfiles(list);
  assert.deepEqual(active.map((p) => p.name), ['Book Two', 'Silver Series']);
  assert.equal(profiles.findProfile(list, 'p1').name, 'Silver Series');
  assert.equal(profiles.findProfile(list, 'p3'), null);
  assert.equal(profiles.findProfile(list, 'nope'), null);
});

test('record-profiles: the add cap counts active profiles and the row cap bounds the file', () => {
  const many = Array.from({ length: profiles.MAX_PROFILES }, (_, i) => profile(`p${i}`, `P${i}`));
  assert.equal(profiles.canAddProfile(many), false);
  const withTombstone = [...many.slice(1), profile('p0', 'P0', at, { deletedAt: at })];
  assert.equal(profiles.canAddProfile(withTombstone), true);
  const rows = Array.from({ length: profiles.MAX_PROFILE_ROWS + 1 }, (_, i) => profile(`r${i}`, `R${i}`));
  assert.equal(profiles.normalizeProfiles(rows, at).ok, false);
});

test('record-profiles: malformed profiles are dropped alone and duplicate ids merge', () => {
  const out = profiles.normalizeProfiles([
    profile('p1', 'Old'),
    { id: '', name: 'No id' },
    profile('p1', 'New', at + 10),
    'not a profile'
  ], at);
  assert.equal(out.ok, true);
  assert.equal(out.profiles.length, 1);
  assert.equal(out.profiles[0].name, 'New');
  assert.equal(profiles.normalizeProfiles(undefined, at).profiles.length, 0);
});

test('record-profiles: memberships merge per profile, a newer event wins, and a tie keeps a removal', () => {
  const joined = [{ id: 'p1', at, removedAt: 0 }];
  const removed = [{ id: 'p1', at, removedAt: at }];
  assert.deepEqual(profiles.cleanMemberships(joined, at), joined);
  assert.equal(profiles.mergeMemberships(joined, removed, at)[0].removedAt, at);
  assert.equal(profiles.mergeMemberships(removed, joined, at)[0].removedAt, at);
  const both = profiles.mergeMemberships(joined, [{ id: 'p2', at: at + 1, removedAt: 0 }], at);
  assert.deepEqual(both.map((m) => m.id), ['p1', 'p2']);
});

test('record-profiles: active memberships count only live events on live profiles', () => {
  const record = { profiles: [
    { id: 'p1', at, removedAt: 0 },
    { id: 'p2', at, removedAt: at + 1 },
    { id: 'p3', at, removedAt: 0 }
  ] };
  const live = new Set(['p1', 'p2']);
  assert.deepEqual(profiles.activeMemberships(record, live), ['p1']);
  assert.deepEqual(profiles.activeMemberships({}, live), []);
});

test('record-profiles: recordsInProfile returns active members, All Records returns every active record', () => {
  const list = [
    { id: 'r1', deletedAt: 0, profiles: [{ id: 'p1', at, removedAt: 0 }] },
    { id: 'r2', deletedAt: 0, profiles: [] },
    { id: 'r3', deletedAt: at, profiles: [{ id: 'p1', at, removedAt: 0 }] }
  ];
  const listProfiles = [profile('p1', 'Silver Series')];
  assert.deepEqual(profiles.recordsInProfile(list, listProfiles, 'p1').map((r) => r.id), ['r1']);
  assert.deepEqual(profiles.recordsInProfile(list, listProfiles, null).map((r) => r.id), ['r1', 'r2']);
});

test('record-profiles: merging profiles keeps the newest name and a deletion is final', () => {
  const a = profile('p1', 'Old', at);
  const b = profile('p1', 'New', at + 10);
  assert.equal(profiles.mergeProfile(a, b).name, 'New');
  const dead = profiles.mergeProfile(a, profile('p1', 'New', at + 10, { deletedAt: at + 20 }));
  assert.equal(dead.deletedAt, at + 20);
  const older = profiles.mergeProfile(dead, profile('p1', 'Newer', at + 30));
  assert.equal(older.deletedAt, at + 20, 'an older copy cannot restore a deleted profile');
  assert.equal(older.name, 'Newer');
  const blank = profiles.mergeProfile(profile('p1', 'Named', at), { id: 'p1', name: '', nameAt: at + 5, createdAt: at, deletedAt: at + 5 });
  assert.equal(blank.name, 'Named', 'an unreadably named tombstone does not blank a live name');
});

/* ---------- the records store ---------- */

const store = require('../neo-ext/lib/records-store.js');
const record = (id, title, t = at, extra = {}) => ({
  id, folderId: null, title, titleAt: t, body: '', bodyAt: t, folderAt: t, createdAt: t, deletedAt: 0, ...extra
});

test('records-store: an empty store carries an empty profile list', () => {
  assert.deepEqual(store.empty(), { format: 1, folders: [], records: [], profiles: [] });
  assert.deepEqual(store.activeProfiles(store.empty()), []);
});

test('records-store: an old file without profiles reads as no profiles and keeps its records', () => {
  const out = store.normalize({ format: 1, folders: [], records: [record('r1', 'John Silver')] });
  assert.equal(out.ok, true);
  assert.deepEqual(out.store.profiles, []);
  assert.equal(out.store.records[0].title, 'John Silver');
  assert.deepEqual(store.recordProfiles(out.store, out.store.records[0]), []);
});

test('records-store: a malformed profile or membership is dropped alone', () => {
  const out = store.normalize({
    format: 1,
    folders: [],
    profiles: [profile('p1', 'Silver Series'), { id: '', name: 'No id' }, profile('p2', 'x'.repeat(201))],
    records: [record('r1', 'John Silver', at, {
      profiles: [
        { id: 'p1', at, removedAt: 0 },
        { id: 'p2', at: 'soon', removedAt: 0 },
        { at, removedAt: 0 }
      ]
    })]
  });
  assert.equal(out.ok, true);
  assert.deepEqual(out.store.profiles.map((p) => p.id), ['p1']);
  assert.equal(out.store.records[0].title, 'John Silver');
  assert.equal(out.store.records[0].profiles.length, 1);
});

test('records-store: profiles are added, renamed, and deleted without touching records', () => {
  const s = store.empty();
  assert.deepEqual(store.addProfile(s, '  all records '), { ok: false, reason: 'name' });
  const first = store.addProfile(s, 'Silver Series');
  assert.equal(first.ok, true);
  assert.equal(store.addProfile(s, 'silver series').ok, false);
  const second = store.addProfile(s, 'Book Two');
  assert.equal(second.ok, true);
  assert.equal(store.renameProfile(s, first.profile.id, 'Book Two').ok, false);
  assert.equal(store.renameProfile(s, first.profile.id, 'The Silver Series').ok, true);
  assert.equal(store.findProfile(s, first.profile.id).name, 'The Silver Series');
  assert.equal(store.deleteProfile(s, first.profile.id).ok, true);
  assert.equal(store.findProfile(s, first.profile.id), null);
  assert.equal(store.addProfile(s, 'The Silver Series').ok, true, 'a deleted name can be reused with a new identity');
});

test('records-store: the active profile cap refuses an add but reading keeps every profile', () => {
  const s = store.empty();
  for (let i = 0; i < profiles.MAX_PROFILES; i += 1) {
    assert.equal(store.addProfile(s, `Profile ${i}`).ok, true);
  }
  assert.deepEqual(store.addProfile(s, 'One too many'), { ok: false, reason: 'many' });
  assert.equal(store.activeProfiles(s).length, profiles.MAX_PROFILES);
  assert.equal(store.normalize(s).ok, true);
});

test('records-store: a membership to a missing profile is hidden but kept', () => {
  const s = store.normalize({
    format: 1, folders: [], profiles: [],
    records: [record('r1', 'John Silver', at, { profiles: [{ id: 'gone', at, removedAt: 0 }] })]
  }).store;
  assert.equal(s.records[0].profiles.length, 1);
  assert.deepEqual(store.recordProfiles(s, s.records[0]), []);
  assert.equal(store.recordsInProfile(s, 'gone').length, 0);
  assert.deepEqual(store.recordsInProfile(s, null).map((r) => r.id), ['r1']);
});

test('records-store: adding and removing a membership writes one live event and can reactivate it', () => {
  const s = store.empty();
  const { profile: p } = store.addProfile(s, 'Silver Series');
  store.addRecord(s, 'John Silver', null, at);
  const rec = s.records[0];
  assert.equal(store.addProfileToRecord(s, rec.id, p.id, at).ok, true);
  assert.equal(store.addProfileToRecord(s, rec.id, p.id, at + 1).ok, true);
  assert.equal(rec.profiles.length, 1, 'a second add keeps one event');
  assert.equal(store.recordsInProfile(s, p.id).length, 1);
  assert.equal(store.removeProfileFromRecord(s, rec.id, p.id, at + 2).ok, true);
  assert.equal(store.recordsInProfile(s, p.id).length, 0);
  assert.equal(store.addProfileToRecord(s, rec.id, p.id, at + 3).ok, true);
  assert.equal(rec.profiles.length, 1, 're-adding reactivates the same event');
  assert.equal(rec.profiles[0].removedAt, 0);
  assert.equal(rec.profiles[0].at, at + 3);
});

test('records-store: the per-record cap refuses an add and reading keeps an over-limit record', () => {
  const s = store.empty();
  store.addRecord(s, 'John Silver', null, at);
  const rec = s.records[0];
  for (let i = 0; i < profiles.MAX_PROFILES_PER_RECORD; i += 1) {
    const p = store.addProfile(s, `Profile ${i}`).profile;
    assert.equal(store.addProfileToRecord(s, rec.id, p.id, at).ok, true);
  }
  const extra = store.addProfile(s, 'One too many').profile;
  assert.deepEqual(store.addProfileToRecord(s, rec.id, extra.id, at), { ok: false, reason: 'many' });
  rec.profiles.push({ id: extra.id, at, removedAt: 0 });
  const read = store.normalize(s);
  assert.equal(read.ok, true);
  assert.equal(read.store.records[0].profiles.length, profiles.MAX_PROFILES_PER_RECORD + 1);
});

test('records-store: addRecord takes a profile and a new record belongs to it', () => {
  const s = store.empty();
  const p = store.addProfile(s, 'Silver Series').profile;
  const res = store.addRecord(s, 'John Silver', null, at, [], [p.id, 'missing']);
  assert.equal(res.ok, true);
  assert.deepEqual(store.recordProfiles(s, res.record).map((x) => x.id), [p.id]);
});

test('records-store: two devices add different profiles to one record and both survive', () => {
  const base = store.normalize({
    format: 1, folders: [],
    profiles: [profile('p1', 'Silver Series', at), profile('p2', 'Book Two', at)],
    records: [record('r1', 'John Silver', at, { profiles: [{ id: 'p1', at, removedAt: 0 }] })]
  }).store;
  const other = store.normalize({
    format: 1, folders: [],
    profiles: [profile('p1', 'Silver Series', at), profile('p2', 'Book Two', at)],
    records: [record('r1', 'John Silver', at, { profiles: [{ id: 'p2', at: at + 1, removedAt: 0 }] })]
  }).store;
  const merged = store.merge(base, other, at + 10);
  assert.equal(merged.ok, true);
  assert.deepEqual(store.recordProfiles(merged.store, merged.store.records[0]).map((p) => p.name), ['Book Two', 'Silver Series']);
});

test('records-store: a membership removal beats an older membership and a deleted profile stays deleted', () => {
  const before = store.normalize({
    format: 1, folders: [],
    profiles: [profile('p1', 'Silver Series', at), profile('p2', 'Book Two', at)],
    records: [record('r1', 'John Silver', at, { profiles: [
      { id: 'p1', at, removedAt: 0 }, { id: 'p2', at, removedAt: 0 }
    ] })]
  }).store;
  const after = store.normalize({
    format: 1, folders: [],
    profiles: [profile('p1', 'Silver Series', at), profile('p2', 'Book Two', at, { deletedAt: at + 5 })],
    records: [record('r1', 'John Silver', at, { profiles: [
      { id: 'p1', at, removedAt: 0 }, { id: 'p2', at, removedAt: at + 4 }
    ] })]
  }).store;
  const merged = store.merge(before, after, at + 10);
  assert.equal(merged.ok, true);
  assert.equal(store.findProfile(merged.store, 'p2'), null, 'the deletion is final');
  assert.deepEqual(store.recordProfiles(merged.store, merged.store.records[0]).map((p) => p.id), ['p1']);
  assert.equal(merged.store.records[0].profiles.length, 2, 'the hidden membership is kept, not discarded');
});

test('records-store: same-name profiles from two devices both survive', () => {
  const a = store.normalize({ format: 1, folders: [], profiles: [profile('p1', 'Book Two')], records: [] }).store;
  const b = store.normalize({ format: 1, folders: [], profiles: [profile('p2', 'Book Two')], records: [] }).store;
  const merged = store.merge(a, b, at);
  assert.equal(merged.ok, true);
  assert.deepEqual(merged.store.profiles.map((p) => p.id), ['p1', 'p2']);
});

test('records-store: a merge that would exceed the profile row cap is refused, never written', () => {
  const side = (prefix) => store.normalize({
    format: 1,
    folders: [],
    records: [],
    profiles: Array.from({ length: 1500 }, (_, i) => profile(`${prefix}-${i}`, `${prefix} ${i}`))
  }).store;
  const out = store.merge(side('a'), side('b'), at);
  assert.equal(out.ok, false);
  assert.equal(out.reason, 'profiles');
});

test('records-store: a full profile row list refuses with a reason that does not promise deletion helps', () => {
  const s = store.empty();
  s.profiles = Array.from({ length: profiles.MAX_PROFILE_ROWS }, (_, i) => profile(`p${i}`, `P${i}`, at, { deletedAt: at }));
  assert.deepEqual(store.addProfile(s, 'Another'), { ok: false, reason: 'rows' });
});
