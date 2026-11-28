// NEO fork — boot asks the adapter, not core globals (adr-026)

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const boot = fs.readFileSync(path.join(ROOT, 'neo-ext', 'boot.js'), 'utf8');
const api = fs.readFileSync(path.join(ROOT, 'neo-ext', 'api.js'), 'utf8');

test('boot: the open book is read through NeoExtApi', () => {
  assert.equal(boot.includes("typeof book === 'undefined'"), false, 'no global book guard');
  assert.equal(boot.includes('backupBook(book.id)'), false, 'the backup uses the adapter id');
  assert.match(boot, /hasBook\(\)/);
  assert.match(boot, /bookId\(\)/);
});

test('boot: translation goes through NeoExtApi.translate', () => {
  assert.match(api, /function translate\(/);
  assert.match(api, /translate,/);
  assert.match(boot, /translate\(s, vars\)/);
  assert.equal(/typeof\s+t\s*===\s*'function'/.test(boot), false, 'no direct t read');
});
