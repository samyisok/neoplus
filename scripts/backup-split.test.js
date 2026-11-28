// NEO fork — the backup split (adr-026)

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const main = fs.readFileSync(path.join(ROOT, 'neo-ext', 'main.js'), 'utf8');
const meta = require('../neo-ext/lib/book-meta.js');

test('book-meta: the title comes from the book file', async () => {
  const read = meta.create({
    bookDir: (id) => '/books/' + id,
    readFile: async (file) => {
      assert.equal(file, path.join('/books', 'b1', 'book.json'));
      return JSON.stringify({ title: 'The Lantern Year', id: 'b1' });
    }
  });
  assert.deepEqual(await read('b1'), { title: 'The Lantern Year', id: 'b1' });
});

test('book-meta: an iCloud file is asked for, then read', async () => {
  let asked = 0;
  let checks = 0;
  const read = meta.create({
    bookDir: () => '/books/b1',
    cloudOnlyAmong: () => { checks += 1; return checks === 1 ? new Set(['/books/b1/book.json']) : new Set(); },
    requestDownload: (files) => { asked += files.size; },
    readFile: async () => JSON.stringify({ title: 'Back', id: 'b1' })
  });
  assert.deepEqual(await read('b1'), { title: 'Back', id: 'b1' });
  assert.equal(asked, 1);
});

test('book-meta: an unreadable file falls back to the id', async () => {
  const read = meta.create({ bookDir: () => '/books/b1', readFile: async () => { throw new Error('EACCES'); } });
  assert.deepEqual(await read('b1'), { title: '', id: 'b1' });
});

test('backup split: main delegates to the policy and the use-case', () => {
  assert.equal(main.includes('async function backupBookNow('), false);
  assert.equal(main.includes('async function readBookTitle('), false);
  assert.equal(main.includes('function probe(folder)'), false);
  assert.ok(main.includes('policyFactory.create('));
  assert.ok(main.includes('bookFactory.create('));
  assert.ok(main.includes('handlers.register('));
  for (const name of ['backupDir', 'backupBook', 'checkFolder', 'resolvedFolder']) {
    assert.ok(main.includes('function ' + name), `${name} stays exported`);
  }
});

test('backup modules: one owner each', () => {
  const policy = require('../neo-ext/backup-policy.js');
  const book = require('../neo-ext/backup-book.js');
  const handlers = require('../neo-ext/backup-handlers.js');
  assert.equal(typeof policy.create, 'function');
  assert.equal(typeof book.create, 'function');
  assert.equal(typeof handlers.register, 'function');
});
