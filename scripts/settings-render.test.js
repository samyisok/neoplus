// NEO fork — the Settings control registry (adr-026)

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

test('settings-render: one registry entry per control type', () => {
  const mod = require('../neo-ext/settings-render.js');
  const render = mod.create({ x: (s) => s });
  assert.equal(typeof render.controlRow, 'function');
  assert.deepEqual(Object.keys(render.types).sort(), [
    'button', 'checkbox', 'note', 'path', 'profiles', 'secret', 'select', 'text', 'textarea', 'zoom'
  ]);
  for (const [name, fn] of Object.entries(render.types)) {
    assert.equal(typeof fn, 'function', name);
  }
});

test('settings: the if-chain is gone and the registry renders every row', () => {
  const source = fs.readFileSync(path.join(ROOT, 'neo-ext', 'settings.js'), 'utf8');
  assert.equal(source.includes("control.type === 'path'"), false);
  assert.equal(source.includes("control.type === 'profiles'"), false);
  assert.ok(source.includes('renderFactory.create('));
  assert.ok(source.includes('render.controlRow('));
});
