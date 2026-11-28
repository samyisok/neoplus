// NEO fork — structural guards for the adr-026 refactor
//
// The refactor moves code between modules. These checks keep a move from
// silently dropping a page script, a seam entry, or a public global.

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// What the rest of the fork and Pocket may rely on. A name removed from the
// export block must be removed from here in the same commit, so a rename is
// visible in review.
const SURFACE = {
  'neo-ext/records.js': ['window.NeoRecords = {', 'tagReady', 'registerView', 'tagScans', 'tagExists', 'lookUpItem', 'openFromSelection'],
  'neo-ext/grammar.js': ['window.NeoGrammar = {', 'capture', 'has', 'openPending'],
  'neo-ext/inventory.js': ['window.NeoInventory = {', 'canRecord', 'selectionAnchor', 'openFromSelection', 'isOpen'],
  'neo-ext/word-context.js': ['window.NeoWordContext = {', 'current', 'matches', 'editor', 'clear', 'last', 'lookUpMenu', 'lookUpChoice', 'EDITOR', 'MAX_WORD']
};

test('architecture: every page script exists and boot.js loads after its dependencies', () => {
  const page = read('index.html');
  const srcs = [...page.matchAll(/<script src="(neo-ext\/[^"]+\.js)"/g)].map((match) => match[1]);
  assert.ok(srcs.length > 20, 'index.html loads the fork scripts');
  for (const src of srcs) {
    assert.ok(fs.existsSync(path.join(ROOT, src)), `${src} exists on disk`);
  }
  const boot = srcs.indexOf('neo-ext/boot.js');
  assert.ok(boot >= 0, 'boot.js is loaded');
  for (const dep of ['neo-ext/api.js', 'neo-ext/settings.js', 'neo-ext/interface-size.js']) {
    assert.ok(srcs.indexOf(dep) >= 0 && srcs.indexOf(dep) < boot, `${dep} loads before boot.js`);
  }
});

test('architecture: every page script is registered in check-seams', () => {
  const page = read('index.html');
  const seams = read('neo-ext/check-seams.js');
  for (const src of [...page.matchAll(/<script src="(neo-ext\/[^"]+\.js)"/g)].map((match) => match[1])) {
    assert.ok(seams.includes(src), `check-seams.js mentions ${src}`);
  }
});

test('architecture: the seam check passes', () => {
  const out = execFileSync(process.execPath, [path.join(ROOT, 'neo-ext/check-seams.js')], { encoding: 'utf8' });
  assert.match(out, /All neo-ext seams are in place/);
});

test('architecture: the public globals still export their methods', () => {
  for (const [file, names] of Object.entries(SURFACE)) {
    const text = read(file);
    const at = text.indexOf(names[0]);
    assert.ok(at >= 0, `${file} still assigns ${names[0]}`);
    const tail = text.slice(at);
    for (const name of names.slice(1)) {
      assert.ok(tail.includes(name), `${file} still exports ${name}`);
    }
  }
});
