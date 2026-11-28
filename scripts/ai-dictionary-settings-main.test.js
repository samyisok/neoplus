// NEO fork — AI Dictionary settings and key policy (adr-026)
//
// Extracted from ai-dictionary-main.js so the lookup service owns sessions and
// requests while this module owns settings, the key chain, and their guards.

'use strict';

const test = require('node:test');
const assert = require('node:assert');

const settingsRules = require('../neo-ext/ai-dictionary-settings-main.js');

test('ai-dictionary-settings-main: own key wins, then grammar, then rephrase', () => {
  const secrets = { 'dictionary-key': 'own', 'grammar-key': 'grammar', 'rephrase-key': 'rephrase' };
  const deps = {
    readSettings: () => ({ dictionary: {}, grammar: {}, rephrase: {} }),
    readSecret: (name) => secrets[name] || ''
  };
  const mod = settingsRules.create(deps);
  assert.equal(mod.keyOf(), 'own');
  secrets['dictionary-key'] = '';
  assert.equal(mod.keyOf(), 'grammar');
  secrets['grammar-key'] = '';
  assert.equal(mod.keyOf(), 'rephrase');
});

test('ai-dictionary-settings-main: a cleared dictionary key stops the chain', () => {
  const secrets = { 'grammar-key': 'grammar', 'rephrase-key': 'rephrase' };
  const mod = settingsRules.create({
    readSettings: () => ({ dictionary: { keyCleared: true }, grammar: {}, rephrase: {} }),
    readSecret: (name) => secrets[name] || ''
  });
  assert.equal(mod.keyOf(), '');
});

test('ai-dictionary-settings-main: a cleared grammar key stops the rephrase fallback', () => {
  const mod = settingsRules.create({
    readSettings: () => ({ dictionary: {}, grammar: { keyCleared: true }, rephrase: {} }),
    readSecret: (name) => (name === 'rephrase-key' ? 'rephrase' : '')
  });
  assert.equal(mod.keyOf(), '');
});

test('ai-dictionary-settings-main: unreadable settings are refused, not blanked', () => {
  const mod = settingsRules.create({
    readSettings: () => ({}),
    readSecret: () => '',
    settingsBroken: () => true
  });
  assert.deepEqual(mod.getSettings(), { ok: false, reason: 'save' });
  const broken = settingsRules.create({
    readSettings: () => { throw new Error('EACCES'); },
    readSecret: () => '',
    settingsBroken: () => false
  });
  assert.deepEqual(broken.getSettings(), { ok: false, reason: 'save' });
});

test('ai-dictionary-settings-main: a missing checker is not treated as a clean file', async () => {
  const mod = settingsRules.create({
    readSettings: () => ({ dictionary: {} }),
    readSecret: () => '',
    lookup: async () => [{ address: '127.0.0.1', family: 4 }],
    settingsBroken: () => { throw new Error('check failed'); }
  });
  assert.deepEqual(await mod.saveSettings({ model: 'qwen3.5-4b' }), { ok: false, reason: 'save' });
});
