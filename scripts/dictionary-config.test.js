// NEO fork — AI Dictionary settings rules (adr-020)
//
// Pure: the endpoint, model, and prompt the lookup uses. An empty value follows
// the AI Grammar block, which follows Rewrite; the key has its own secret.

'use strict';

const test = require('node:test');
const assert = require('node:assert');

const rules = require('../neo-ext/lib/dictionary-config.js');
const reasons = require('../neo-ext/lib/rephrase-reasons.js');

test('dictionary-config: defaults point at the local model', () => {
  assert.equal(rules.ENDPOINT, 'http://127.0.0.1:8080/v1');
  assert.equal(rules.MODEL, 'qwen3.5-4b');
  assert.equal(rules.SECRET, 'dictionary-key');
  assert.deepEqual(rules.defaultSettings(), {
    endpoint: rules.ENDPOINT, model: rules.MODEL, prompt: ''
  });
});

test('dictionary-config: stored values cap and keep a cleared key', () => {
  const stored = rules.storedSettings({
    endpoint: 'x'.repeat(250), model: 'm'.repeat(100), prompt: 'p'.repeat(9000), keyCleared: true
  });
  assert.equal(stored.endpoint.length, rules.MAX_ENDPOINT);
  assert.equal(stored.model.length, rules.MAX_MODEL);
  assert.equal(stored.prompt.length, rules.MAX_PROMPT);
  assert.equal(stored.keyCleared, true);
});

test('dictionary-config: an empty endpoint and model follow the grammar block', () => {
  const own = rules.storedSettings({ endpoint: '', model: '' });
  const grammar = { endpoint: 'http://127.0.0.1:9090/v1', model: 'grammar-model', prompt: 'unused' };
  const resolved = rules.normalizeSettings(own, grammar);
  assert.equal(resolved.endpoint, 'http://127.0.0.1:9090/v1');
  assert.equal(resolved.model, 'grammar-model');
  assert.equal(resolved.prompt, '');
});

test('dictionary-config: its own endpoint and model win over the fallback', () => {
  const own = rules.storedSettings({ endpoint: 'http://127.0.0.1:7070/v1', model: 'own-model' });
  const resolved = rules.normalizeSettings(own, { endpoint: 'http://127.0.0.1:9090/v1', model: 'grammar-model' });
  assert.equal(resolved.endpoint, 'http://127.0.0.1:7070/v1');
  assert.equal(resolved.model, 'own-model');
});

test('dictionary-config: with nothing stored the built-in model is used', () => {
  const resolved = rules.normalizeSettings(null, null);
  assert.equal(resolved.endpoint, rules.ENDPOINT);
  assert.equal(resolved.model, rules.MODEL);
  assert.equal(resolved.prompt, '');
});

test('dictionary-config: an empty prompt follows the prompt NEO ships', () => {
  assert.equal(rules.systemFor({ prompt: '' }, 'built-in'), 'built-in');
  assert.equal(rules.systemFor({ prompt: '   ' }, 'built-in'), 'built-in');
  assert.equal(rules.systemFor({ prompt: 'custom text' }, 'built-in'), 'custom text');
});

test('dictionary-config: the new fixed reasons exist', () => {
  for (const code of ['unreadable', 'noclose', 'word']) {
    assert.equal(typeof reasons.TEXT[code], 'string');
    assert.ok(reasons.TEXT[code].length > 10);
  }
});
