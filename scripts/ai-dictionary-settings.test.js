// NEO fork — the AI Dictionary tab in Settings (adr-020)
//
// The tab keeps its own endpoint, model, key, and prompt. An empty value follows
// AI Grammar; the key has its own secret and a cleared key borrows nothing.

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const reasons = require('../neo-ext/lib/rephrase-reasons.js');

function load({ settings = null, loadFails = false, more = true } = {}) {
  const groups = [];
  const saved = [];
  const validated = [];
  const secrets = [];
  const bridge = {
    getAiDictionarySettings: () => {
      if (loadFails) return Promise.reject(new Error('broken'));
      return Promise.resolve(settings || {
        stored: { endpoint: '', model: '', prompt: '', keyCleared: false },
        settings: { endpoint: 'http://127.0.0.1:9090/v1', model: 'grammar-model', prompt: '' },
        defaultPrompt: 'BUILT-IN DICTIONARY PROMPT',
        hasKey: true,
        hasOwnKey: true,
        secureStorage: true,
        secret: 'dictionary-key'
      });
    },
    saveAiDictionarySettings: (value) => { saved.push(value); return Promise.resolve({ ok: true }); },
    validateAiDictionarySettings: (value) => { validated.push(value); return Promise.resolve({ ok: true }); },
    testAiDictionary: () => Promise.resolve({ ok: true })
  };
  const context = {
    console,
    Promise,
    NeoForkNative: bridge,
    NeoExtApi: { moreFeatures: () => more },
    NeoRephraseReasons: reasons,
    NeoExt: { x: (text, vars) => {
      if (!vars) return text;
      return String(text).replace(/\{(\w+)\}/g, (match, key) => (key in vars ? String(vars[key]) : match));
    } },
    NeoSettings: { registerGroup: (group) => groups.push(group) },
    neo: { setSecret: (name, value) => { secrets.push([name, value]); return Promise.resolve(true); } }
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, '..', 'neo-ext', 'ai-dictionary-settings.js'), 'utf8'),
    context
  );
  return {
    group: groups[0],
    groups,
    saved,
    validated,
    secrets,
    context
  };
}

test('ai-dictionary-settings: a tab registers behind Show More Features', () => {
  const h = load();
  assert.ok(h.group);
  assert.equal(h.group.id, 'ai-dictionary');
  assert.equal(h.group.tab, 'AI Dictionary');
  assert.equal(h.group.show(), true);
  assert.equal(load({ more: false }).group.show(), false);
});

test('ai-dictionary-settings: its prompt default does not collide with Grammar in one form', async () => {
  const groups = [];
  const context = {
    console,
    Promise,
    NeoForkNative: {
      getAiDictionarySettings: () => Promise.resolve({
        stored: { endpoint: '', model: '', prompt: '', keyCleared: false },
        settings: { endpoint: '', model: '', prompt: '' },
        defaultPrompt: 'DICTIONARY PROMPT',
        hasKey: false,
        secureStorage: true
      }),
      getGrammarSettings: () => Promise.resolve({
        stored: { endpoint: '', model: '', prompt: '', keyCleared: false },
        settings: { endpoint: '', model: '', prompt: '' },
        defaultPrompt: 'GRAMMAR PROMPT',
        hasKey: false,
        secureStorage: true
      })
    },
    NeoExtApi: { moreFeatures: () => true },
    NeoRephraseReasons: reasons,
    NeoGrammarConfig: {},
    NeoExt: { x: (text) => text },
    NeoSettings: { registerGroup: (group) => groups.push(group) },
    neo: {}
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'neo-ext', 'ai-dictionary-settings.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'neo-ext', 'grammar-settings.js'), 'utf8'), context);
  const merged = Object.assign({}, ...(await Promise.all(groups.map((group) => group.load()))));
  assert.equal(merged.__dictionaryDefaultPrompt, 'DICTIONARY PROMPT');
  assert.equal(merged.__grammarDefaultPrompt, 'GRAMMAR PROMPT', 'each tab restores its own default');
});

test('ai-dictionary-settings: load shows inherited values as placeholders', async () => {
  const h = load();
  const values = await h.group.load();
  assert.equal(values.dictionaryEndpoint, '');
  assert.equal(values.dictionaryModel, '');
  assert.equal(values.__inheritedEndpoint, 'http://127.0.0.1:9090/v1');
  assert.equal(values.__inheritedModel, 'grammar-model');
  assert.equal(values.dictionaryPrompt, 'BUILT-IN DICTIONARY PROMPT');
  assert.equal(values.__dictionaryDefaultPrompt, 'BUILT-IN DICTIONARY PROMPT');
  assert.equal(values.__hasKey, true);
  assert.equal(values.__hasOwnKey, true);
  assert.equal(values.__secretName, 'dictionary-key');
  const controls = h.group.controls({}, values);
  const keys = controls.filter((control) => control.key).map((control) => control.key);
  assert.deepEqual(keys, ['dictionaryEndpoint', 'dictionaryModel', 'dictionaryKey', 'dictionaryPrompt']);
  const prompt = controls.find((control) => control.key === 'dictionaryPrompt');
  assert.equal(prompt.reset, 'Restore default prompt');
  assert.equal(prompt.resetValue(values), 'BUILT-IN DICTIONARY PROMPT');
});

test('ai-dictionary-settings: an untouched default prompt saves empty', async () => {
  const h = load();
  const values = await h.group.load();
  const saved = await h.group.save(values);
  assert.equal(saved.ok, true);
  assert.deepEqual(h.saved[0], {
    endpoint: '', model: '', prompt: '', keyCleared: false
  });
});

test('ai-dictionary-settings: its own values are sent and a key is stored separately', async () => {
  const h = load();
  const values = await h.group.load();
  values.dictionaryEndpoint = 'http://127.0.0.1:7070/v1';
  values.dictionaryModel = 'own-model';
  values.dictionaryPrompt = 'Custom prompt.';
  values.dictionaryKey = 'new-secret';
  values.__keyTouched = true;
  const saved = await h.group.save(values);
  assert.equal(saved.ok, true);
  assert.deepEqual(h.saved[0], {
    endpoint: 'http://127.0.0.1:7070/v1',
    model: 'own-model',
    prompt: 'Custom prompt.',
    keyCleared: false
  });
  assert.deepEqual(h.secrets, [['dictionary-key', 'new-secret']]);
});

test('ai-dictionary-settings: an emptied key is marked cleared', async () => {
  const h = load();
  const values = await h.group.load();
  values.dictionaryKey = '';
  values.__keyTouched = true;
  await h.group.save(values);
  assert.equal(h.saved[0].keyCleared, true);
  assert.deepEqual(h.secrets, [['dictionary-key', '']]);
});

test('ai-dictionary-settings: a cleared key stays cleared through a later save', async () => {
  const h = load({
    settings: {
      stored: { endpoint: '', model: '', prompt: '', keyCleared: true },
      settings: { endpoint: 'http://127.0.0.1:9090/v1', model: 'grammar-model', prompt: '' },
      defaultPrompt: 'BUILT-IN DICTIONARY PROMPT',
      hasKey: false,
      secureStorage: true,
      secret: 'dictionary-key'
    }
  });
  const values = await h.group.load();
  assert.equal(values.__keyCleared, true);
  await h.group.save(values);
  assert.equal(h.saved[0].keyCleared, true);
  assert.equal(h.secrets.length, 0);
});

test('ai-dictionary-settings: a broken settings file shows the note and refuses the save', async () => {
  const h = load({ settings: { ok: false, reason: 'save' } });
  const values = await h.group.load();
  assert.ok(values.__loadNote);
  const saved = await h.group.save(values);
  assert.equal(saved.ok, false);
  assert.match(saved.reason, /could not be loaded/);
  assert.equal(h.saved.length, 0);
});

test('ai-dictionary-settings: a key that cannot be stored is reported after the settings save', async () => {
  const h = load();
  h.context.neo.setSecret = () => Promise.resolve(false);
  const values = await h.group.load();
  values.dictionaryKey = 'secret';
  values.__keyTouched = true;
  const saved = await h.group.save(values);
  assert.equal(saved.ok, false);
  assert.match(saved.reason, /key could not be stored/);
  assert.equal(h.saved.length, 1);
});

test('ai-dictionary-settings: a key save refuses when the main process gives no secret name', async () => {
  const h = load({
    settings: {
      stored: { endpoint: '', model: '', prompt: '', keyCleared: false },
      settings: { endpoint: 'http://127.0.0.1:9090/v1', model: 'grammar-model', prompt: '' },
      defaultPrompt: 'BUILT-IN DICTIONARY PROMPT',
      hasKey: false,
      secureStorage: true
    }
  });
  const values = await h.group.load();
  values.dictionaryKey = 'secret';
  values.__keyTouched = true;
  const saved = await h.group.save(values);
  assert.equal(saved.ok, false);
  assert.match(saved.reason, /key could not be stored/);
  assert.equal(h.saved.length, 0);
});

test('ai-dictionary-settings: Replace… on an inherited key keeps the inheritance', async () => {
  const h = load({
    settings: {
      stored: { endpoint: '', model: '', prompt: '', keyCleared: false },
      settings: { endpoint: 'http://127.0.0.1:9090/v1', model: 'grammar-model', prompt: '' },
      defaultPrompt: 'BUILT-IN DICTIONARY PROMPT',
      hasKey: true,
      hasOwnKey: false,
      secureStorage: true,
      secret: 'dictionary-key'
    }
  });
  const values = await h.group.load();
  values.dictionaryKey = '';
  values.__keyTouched = true;
  await h.group.save(values);
  assert.equal(h.saved[0].keyCleared, false);
});

test('ai-dictionary-settings: Replace… on a book with no key does not clear the fallback chain', async () => {
  const h = load({
    settings: {
      stored: { endpoint: '', model: '', prompt: '', keyCleared: false },
      settings: { endpoint: 'http://127.0.0.1:9090/v1', model: 'grammar-model', prompt: '' },
      defaultPrompt: 'BUILT-IN DICTIONARY PROMPT',
      hasKey: false,
      secureStorage: true,
      secret: 'dictionary-key'
    }
  });
  const values = await h.group.load();
  values.dictionaryKey = '';
  values.__keyTouched = true;
  await h.group.save(values);
  assert.equal(h.saved[0].keyCleared, false);
});

test('ai-dictionary-settings: a failed load refuses the save and keeps a note', async () => {
  const h = load({ loadFails: true });
  const values = await h.group.load();
  assert.ok(values.__loadNote);
  const saved = await h.group.save(values);
  assert.equal(saved.ok, false);
  assert.match(saved.reason, /could not be loaded/);
  assert.equal(h.saved.length, 0);
});

test('ai-dictionary-settings: validation reports the fixed sentence for a remote endpoint', async () => {
  const h = load();
  const values = await h.group.load();
  h.context.NeoForkNative.validateAiDictionarySettings = () => Promise.resolve({ ok: false, reason: 'host' });
  const checked = await h.group.validate(values);
  assert.equal(checked.ok, false);
  assert.equal(checked.reason, reasons.reasonText('host'));
});

test('ai-dictionary-settings: Test connection sends the typed endpoint and key', async () => {
  const h = load();
  const values = await h.group.load();
  const controls = h.group.controls({}, values);
  const testButton = controls.find((control) => control.type === 'button');
  values.dictionaryEndpoint = 'http://127.0.0.1:7070/v1';
  values.dictionaryKey = 'typed';
  const out = await testButton.run(values);
  assert.equal(out.ok, true);
});
