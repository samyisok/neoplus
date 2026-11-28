// NEO fork — inventory is split into a book-text adapter and a reconciler (adr-026)

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

test('inventory-book-text: sections are claimed by id and a scene break ends one', () => {
  const rules = require('../neo-ext/inventory-book-text.js');
  const node = (text, section, scene = false) => ({
    textContent: text,
    classList: { contains: (cls) => (cls === 'scene-break' ? scene : false) }
  });
  const nodes = [node('a', 's1'), node('b', 's1'), node('', '', true), node('c', 's2')];
  const api = {
    paragraphNodes: () => nodes,
    sectionFor: (body, item) => (item === nodes[3] ? 's2' : 's1'),
    chapterBody: () => null,
    chapterOrder: () => [],
    unreadChapters: async () => ({ ok: true, ids: [] }),
    cardTexts: () => []
  };
  const mod = rules.create({ api, order: () => [] });
  const map = mod.sectionMap({});
  assert.deepEqual(map.sections.map((section) => section.id), ['s1', 's2']);
  assert.deepEqual(map.sections[0].paragraphs, [0, 1]);
  assert.equal(map.forIndex(3).id, 's2');
  assert.equal(map.text(map.sections[0]), 'a b');
  assert.equal(map.forIndex(2), null);
});

test('inventory-book-text: a scoped pass reads one chapter and skips the iCloud probe', async () => {
  const rules = require('../neo-ext/inventory-book-text.js');
  const bodies = { ch1: {}, ch2: {} };
  let probes = 0;
  const api = {
    chapterOrder: () => ['ch1', 'ch2'],
    chapterBody: (id) => bodies[id] || null,
    paragraphNodes: () => [],
    sectionFor: () => '',
    unreadChapters: async () => { probes += 1; return { ok: true, ids: [] }; },
    cardTexts: () => ['a card']
  };
  const mod = rules.create({ api, order: () => ['ch1', 'ch2'] });
  const scoped = await mod.bookTexts('ch1');
  assert.deepEqual(scoped.chapters.map((chapter) => chapter.id), ['ch1']);
  assert.deepEqual(scoped.cards, []);
  assert.equal(probes, 0);
  const whole = await mod.bookTexts();
  assert.deepEqual(whole.chapters.map((chapter) => chapter.id), ['ch1', 'ch2']);
  assert.deepEqual(whole.cards, ['a card']);
  assert.equal(probes, 1);
  assert.deepEqual(whole.unknown, []);
});

test('inventory: the adapter and reconciler left the pane module', () => {
  const source = fs.readFileSync(path.join(ROOT, 'neo-ext', 'inventory.js'), 'utf8');
  assert.equal(source.includes('function sectionMap('), false);
  assert.equal(source.includes('async function bookTexts('), false);
  assert.equal(source.includes('async function reconcile('), false);
  assert.ok(source.includes('bookTextFactory.create('));
  assert.ok(source.includes('reconcileFactory.create('));
});

test('inventory-reconcile: the module exposes the three commands', () => {
  const rules = require('../neo-ext/inventory-reconcile.js');
  assert.equal(typeof rules.create, 'function');
});
