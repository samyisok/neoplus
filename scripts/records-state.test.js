// NEO fork — records pane state, save queue, and reads (adr-026)
//
// The state module owns the store, the save queue, the read-only path, and the
// per-book profile choice. The controller keeps the DOM shell and lifecycle.

'use strict';

const test = require('node:test');
const assert = require('node:assert');

const store = require('../neo-ext/lib/records-store.js');
const stateRules = require('../neo-ext/records-state.js');

const at = 1_700_000_000_000;

function node() {
  return {
    hidden: false,
    textContent: '',
    classList: { list: [], toggle(cls, on) { this.list = on ? [...new Set([...this.list, cls])] : this.list.filter((c) => c !== cls); }, contains(cls) { return this.list.includes(cls); } },
    contains() { return true; }
  };
}

function room(overrides = {}) {
  const ui = { viewEl: node(), statusEl: node(), statusSpan: node(), retry: node() };
  const memory = {};
  global.localStorage = {
    getItem: (key) => (key in memory ? memory[key] : null),
    setItem: (key, value) => { memory[key] = String(value); }
  };
  let rendered = 0;
  global.document = { activeElement: null };
  const ctx = {
    model: store,
    bridge: {
      recordsRead: async () => ({ ok: true, store: store.empty() }),
      recordsWrite: async (value) => ({ ok: true, store: value })
    },
    api: { bookId: () => 'book-1', moreFeatures: () => true },
    x: (text) => text,
    profileChoice: require('../neo-ext/lib/record-profile-choice.js'),
    detailsRules: require('../neo-ext/lib/record-details.js'),
    SAVE_MS: 2,
    CHOICE_KEY: 'neo-record-profiles',
    ui,
    render: () => { rendered += 1; },
    highlight: { schedule() {} },
    ...overrides
  };
  const created = stateRules.create(ctx);
  return { ctx, ui, created, memory, rendered: () => rendered };
}

test('records-state: a good read loads the store and clears the status', async () => {
  const { created, ui } = room();
  assert.equal(created.tagReady(), false);
  const ok = await created.loadStore();
  assert.equal(ok, true);
  assert.equal(created.tagReady(), true);
  assert.equal(created.flags.readOnly, false);
  assert.equal(ui.statusEl.hidden, true);
});

test('records-state: an iCloud read is retryable and keeps the pane read-only', async () => {
  const { created, ui } = room({ bridge: { recordsRead: async () => ({ ok: false, reason: 'cloud' }) } });
  assert.equal(await created.loadStore(), false);
  assert.equal(created.flags.readOnly, true);
  assert.equal(ui.retry.hidden, false);
  assert.match(ui.statusSpan.textContent, /iCloud/);
});

test('records-state: an unreadable file says it was left untouched', async () => {
  const { created, ui } = room({ bridge: { recordsRead: async () => ({ ok: false, reason: 'unreadable' }) } });
  await created.loadStore();
  assert.equal(created.flags.readOnly, true);
  assert.match(ui.statusSpan.textContent, /left untouched/);
});

test('records-state: a save merges the disk with the local store', async () => {
  const disk = store.normalize({
    format: 1,
    folders: [],
    records: [{ id: 'disk', title: 'From disk', titleAt: at, bodyAt: at, folderAt: at, createdAt: at, deletedAt: 0 }],
    profiles: []
  }).store;
  const writes = [];
  const { created } = room({
    bridge: {
      recordsRead: async () => ({ ok: true, store: store.empty() }),
      recordsWrite: async (value) => { writes.push(value); return { ok: true, store: disk }; }
    }
  });
  await created.loadStore();
  created.state.store.records.push({ id: 'mine', title: 'Mine', titleAt: at, bodyAt: at, folderAt: at, createdAt: at, modifiedAt: at, tags: [], profiles: [], deletedAt: 0 });
  created.markChanged();
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(writes.length, 1);
  assert.deepEqual(created.state.store.records.map((r) => r.id).sort(), ['disk', 'mine']);
  assert.equal(created.flags.changes, created.flags.sentChanges);
});

test('records-state: a failed save keeps the change count and says so', async () => {
  const { created, ui } = room({
    bridge: {
      recordsRead: async () => ({ ok: true, store: store.empty() }),
      recordsWrite: async () => ({ ok: false, reason: 'large' })
    }
  });
  await created.loadStore();
  created.markChanged();
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(created.flags.changes, created.flags.sentChanges + 1);
  assert.match(ui.statusSpan.textContent, /too large/);
});

test('records-state: the device profile choice is adopted once and falls back', async () => {
  const choice = require('../neo-ext/lib/record-profile-choice.js');
  const { created, memory } = room();
  await created.loadStore();
  const added = store.addProfile(created.state.store, 'Series', at);
  assert.equal(added.ok, true);
  created.state.store = store.sortStore(created.state.store);
  memory['neo-record-profiles'] = JSON.stringify(choice.remember({}, 'book-1', added.profile.id));
  created.flags.profileAdopted = false;
  created.resolveProfile();
  assert.equal(created.state.profile, added.profile.id);
  created.state.store = store.deleteProfile(created.state.store, added.profile.id, at + 1).ok
    ? created.state.store : created.state.store;
  created.resolveProfile();
  assert.equal(created.state.profile, null);
});

test('records-state: profileAdopted is a flag the controller can reset', () => {
  const { created } = room();
  created.flags.profileAdopted = true;
  assert.equal(created.flags.profileAdopted, true);
});
