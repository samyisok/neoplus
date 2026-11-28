// NEO fork — AI Dictionary settings and the key chain (adr-026)
//
// Owns what the AI Dictionary tab reads and writes, the encrypted key order
// (own, then Grammar, then Rewrite), and the guards that stop a blank form
// from replacing an unreadable file.

'use strict';

const client = require('./llm-client.js');
const promptRules = require('./lib/dictionary-prompt.js');
const configRules = require('./lib/dictionary-config.js');
const grammarConfig = require('./lib/grammar-config.js');
const rephraseRules = require('./lib/rephrase-prompt.js');

const GRAMMAR_SECRET = 'grammar-key';
const REPHRASE_SECRET = 'rephrase-key';
const MAX_KEY = 4096;

function fail(reason) {
  return { ok: false, reason };
}

function create(dependencies) {
  const deps = dependencies || {};

  function safeAllSettings() {
    try {
      const all = deps && typeof deps.readSettings === 'function' ? deps.readSettings() : {};
      return all && typeof all === 'object' ? all : {};
    } catch {
      return {};
    }
  }

  // AI Dictionary keeps its own block, then takes what AI Grammar resolved, which
  // already took what Rewrite has.
  function safeSettings() {
    try {
      const all = safeAllSettings();
      const rephrase = rephraseRules.normalizeSettings(all.rephrase);
      const grammar = grammarConfig.normalizeSettings(all.grammar, rephrase);
      return configRules.normalizeSettings(all.dictionary, grammar);
    } catch {
      return configRules.defaultSettings();
    }
  }

  function secureStorage() {
    try {
      const { safeStorage } = require('electron');
      return !!(safeStorage && safeStorage.isEncryptionAvailable());
    } catch { return false; }
  }

  function readSecret(name) {
    try { return deps && typeof deps.readSecret === 'function' ? deps.readSecret(name) : ''; } catch { return ''; }
  }

  // The dictionary has its own key. Without one it uses the key Grammar uses,
  // unless the writer cleared this tab's key on purpose.
  function keyOf(settings) {
    const config = settings && typeof settings === 'object' ? settings : safeSettings();
    const own = readSecret(configRules.SECRET);
    if (config.keyCleared) return own;
    if (own) return own;
    const all = safeAllSettings();
    const grammar = all.grammar && typeof all.grammar === 'object' ? all.grammar : {};
    const grammarKey = readSecret(GRAMMAR_SECRET);
    if (!grammar.keyCleared) {
      if (grammarKey) return grammarKey;
      return readSecret(REPHRASE_SECRET);
    }
    return grammarKey;
  }

  function hasKey() {
    return !!keyOf();
  }

  function settingsReadable() {
    try {
      return !!(deps && typeof deps.readSettings === 'function' && deps.readSettings());
    } catch {
      return false;
    }
  }

  // Writing {} + dictionary over a settings file that could not be read would erase
  // libraryDir, the export folder, and the window bounds.
  function settingsLost() {
    try {
      if (!deps || typeof deps.settingsBroken !== 'function') return false;
      return !!deps.settingsBroken();
    } catch {
      // A checker that throws is not a clean file; refusing to write is safer than
      // replacing a settings file that may hold libraryDir or the export folder.
      return true;
    }
  }

  function logReason(reason) {
    try { deps && deps.logError && deps.logError('dictionary', new Error(reason)); } catch { /* logging is a nicety */ }
  }

  function getSettings() {
    // A corrupt settings file reads as {} to the core reader. The tab must say so
    // and refuse to save rather than present a blank form that could erase it.
    if (settingsLost() || !settingsReadable()) return { ok: false, reason: 'save' };
    const all = safeAllSettings();
    return {
      ok: true,
      // `stored` is what the file holds (empty means "follow"), `settings` is what
      // the lookup will use once the fallbacks are applied.
      stored: configRules.storedSettings(all.dictionary),
      settings: safeSettings(),
      defaultPrompt: promptRules.DICTIONARY_SYSTEM,
      hasKey: hasKey(),
      hasOwnKey: !!readSecret(configRules.SECRET),
      secureStorage: secureStorage(),
      secret: configRules.SECRET
    };
  }

  async function validateSettings(value) {
    const raw = value && typeof value === 'object' ? value : {};
    if (typeof raw.endpoint === 'string' && raw.endpoint.length > configRules.MAX_ENDPOINT) return fail('limits');
    if (typeof raw.model === 'string' && raw.model.length > configRules.MAX_MODEL) return fail('limits');
    if (typeof raw.prompt === 'string' && raw.prompt.length > configRules.MAX_PROMPT) return fail('limits');
    // An empty endpoint or model means "follow the AI Grammar setting". Only a
    // value that resolves to nothing is refused.
    const stored = configRules.storedSettings(raw);
    const resolved = configRules.normalizeSettings(stored, safeSettings());
    if (!resolved.model.trim()) return fail('modelId');
    const endpoint = await client.resolveEndpoint(resolved.endpoint, deps.lookup);
    if (!endpoint.ok) return fail(endpoint.reason || 'endpoint');
    return { ok: true, settings: stored, resolved };
  }

  async function saveSettings(value) {
    const checked = await validateSettings(value);
    if (!checked.ok) return checked;
    if (typeof deps.writeSettings !== 'function') return fail('save');
    if (settingsLost() || !settingsReadable()) {
      logReason('save');
      return fail('save');
    }
    try {
      deps.writeSettings({ ...safeAllSettings(), dictionary: checked.settings });
      return { ok: true, settings: checked.settings };
    } catch {
      logReason('save');
      return fail('save');
    }
  }

  async function testConnection(input) {
    if (input && typeof input.endpoint === 'string' && input.endpoint.length > configRules.MAX_ENDPOINT) return fail('limits');
    if (input && typeof input.key === 'string' && input.key.length > MAX_KEY) return fail('limits');
    const settings = safeSettings();
    const typed = input && typeof input.key === 'string' ? input.key : '';
    const asked = input && typeof input.endpoint === 'string' && input.endpoint ? input.endpoint : '';
    // The stored key goes only to the endpoint already in settings; a different
    // endpoint needs a key typed beside it, or the probe runs without one. A
    // trailing slash or padding is the same address.
    const normal = (value) => String(value || '').trim().replace(/\/+$/, '');
    const same = !asked || normal(asked) === normal(settings.endpoint);
    const endpoint = asked || settings.endpoint;
    const key = typed || (same ? keyOf(settings) : '');
    return client.probe({ endpoint, key, lookup: deps.lookup, timeoutMs: 5000 });
  }

  return {
    safeAllSettings, safeSettings, secureStorage, readSecret, keyOf, hasKey,
    settingsReadable, settingsLost, getSettings, validateSettings, saveSettings, testConnection,
    MAX_KEY
  };
}

module.exports = {
  create, GRAMMAR_SECRET, REPHRASE_SECRET, MAX_KEY
};
