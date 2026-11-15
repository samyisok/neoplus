// NEO fork — the AI Dictionary service (adr-020)
//
// Reads the AI settings and the encrypted key, snapshots one lookup window, asks
// the local model for closest words, and parses the answer before the window sees
// it. The page never sees the key, and the manuscript never leaves this module
// except in a loopback request.

'use strict';

const crypto = require('crypto');
const client = require('./llm-client.js');
const promptRules = require('./lib/dictionary-prompt.js');
const answerRules = require('./lib/dictionary-answer.js');
const configRules = require('./lib/dictionary-config.js');
const grammarConfig = require('./lib/grammar-config.js');
const rephraseRules = require('./lib/rephrase-prompt.js');
const { t } = require('../i18n.js');

const GRAMMAR_SECRET = 'grammar-key';
const REPHRASE_SECRET = 'rephrase-key';
const SESSION_TTL = 15 * 60 * 1000;
const MAX_SESSIONS = 8;
// A dictionary answer can hold five candidates with several senses each. The
// client's 30-second default is too short for a 4B on a laptop.
const TIMEOUT = 90 * 1000;
const MAX_KEY = 4096;

let deps = null;
const sessions = new Map();

function fail(reason) {
  return { ok: false, reason };
}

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

function logReason(reason) {
  try { deps && deps.logError && deps.logError('dictionary', new Error(reason)); } catch { /* logging is a nicety */ }
}

function now() {
  return deps && typeof deps.now === 'function' ? deps.now() : Date.now();
}

function drop(id, session) {
  if (session && session.controller) { try { session.controller.abort(); } catch { /* gone */ } }
  sessions.delete(id);
}

function expiry() {
  const at = now();
  for (const [id, session] of sessions) if (at - session.at > SESSION_TTL) drop(id, session);
}

function clean(value, max) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function trim(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function take(payload, owner) {
  expiry();
  const session = payload && sessions.get(payload.session);
  if (!session) return fail('session');
  if (session.owner !== (owner || '')) return fail('session');
  if (session.busy) return fail('busy');
  session.busy = true;
  // A retry is use: the TTL and the eight-session cap follow the last activity,
  // not the creation time.
  session.at = now();
  session.controller = new AbortController();
  return { session };
}

async function start(owner) {
  expiry();
  const settings = safeSettings();
  const endpoint = await client.resolveEndpoint(settings.endpoint, deps.lookup);
  if (!endpoint.ok) return fail(endpoint.reason || 'endpoint');
  const id = 'dictionary-' + crypto.randomUUID();
  if (sessions.size >= MAX_SESSIONS) {
    const oldest = [...sessions.entries()].sort((a, b) => a[1].at - b[1].at)[0];
    if (oldest) drop(oldest[0], oldest[1]);
  }
  sessions.set(id, {
    endpoint: settings.endpoint,
    model: settings.model,
    system: configRules.systemFor(settings, promptRules.DICTIONARY_SYSTEM),
    owner: owner || '',
    at: now(),
    busy: false,
    controller: null
  });
  return { ok: true, session: id };
}

async function runOne(session, payload) {
  const word = trim(payload && payload.word);
  const context = trim(payload && payload.context);
  if (!word || !context) return fail('empty');
  // A candidate word is capped at 40; a longer selection could never have a
  // usable candidate, so say so instead of an unreadable answer.
  if (word.length > answerRules.MAX_WORD) return fail('limits');
  if (typeof payload.context === 'string' && payload.context.length > promptRules.MAX_CONTEXT) return fail('limits');
  if (typeof payload.before === 'string' && payload.before.length > promptRules.MAX_REFERENCE) return fail('limits');
  if (typeof payload.after === 'string' && payload.after.length > promptRules.MAX_REFERENCE) return fail('limits');

  const messages = promptRules.dictionaryMessages({
    word,
    context,
    before: clean(payload.before, promptRules.MAX_REFERENCE),
    after: clean(payload.after, promptRules.MAX_REFERENCE),
    system: session.system
  });

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const answer = await client.postChat({
      endpoint: session.endpoint,
      model: session.model,
      key: keyOf(),
      system: messages.system,
      user: messages.user,
      temperature: 0,
      maxTokens: 1200,
      timeoutMs: deps.timeoutMs || TIMEOUT,
      lookup: deps.lookup,
      signal: session.controller ? session.controller.signal : undefined,
      logReason
    });
    if (!answer.ok) {
      // An empty reply is another unreadable answer, not a transport failure.
      if (answer.reason === 'empty' && attempt === 0) continue;
      return answer;
    }
    const parsed = answerRules.parse(answer.text);
    if (!parsed.ok) continue;
    if (parsed.none) return { ok: true, none: true, candidates: [] };
    return { ok: true, none: false, candidates: parsed.candidates };
  }
  return fail('unreadable');
}

function run(payload, owner) {
  const held = take(payload, owner);
  if (!held.session) return Promise.resolve(held);
  return runOne(held.session, payload).finally(() => {
    held.session.busy = false;
    held.session.controller = null;
  });
}

function end(payload, owner) {
  if (payload && payload.session) {
    const session = sessions.get(payload.session);
    if (session && session.owner === (owner || '')) {
      if (session.controller) { try { session.controller.abort(); } catch { /* gone */ } }
      sessions.delete(payload.session);
    }
  }
  return { ok: true };
}

function menuLabel(translate) {
  try {
    if (typeof translate === 'function') return translate('AI Dictionary…');
    return t('AI Dictionary…');
  } catch { return 'AI Dictionary…'; }
}

// The registry asks for this only after the renderer resolved one word. The
// Show More Features and English gates live in the shared word context.
function menuItem(word, translate) {
  if (!word) return null;
  return { label: menuLabel(translate), action: 'ai-dictionary-open' };
}

function create(dependencies) {
  deps = dependencies || {};
  sessions.clear();
  return { start, run, end, menuItem };
}

function senderId(event) {
  const id = event && event.sender && event.sender.id;
  return id === undefined || id === null ? '' : String(id);
}

function settingsReadable() {
  try {
    return !!(deps && typeof deps.readSettings === 'function' && deps.readSettings());
  } catch {
    return false;
  }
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

function init(dependencies, ipcMain) {
  create(dependencies);
  if (!ipcMain || typeof ipcMain.handle !== 'function') return;
  ipcMain.handle('neo-ext:get-ai-dictionary-settings', () => getSettings());
  ipcMain.handle('neo-ext:save-ai-dictionary-settings', (_e, value) => saveSettings(value));
  ipcMain.handle('neo-ext:validate-ai-dictionary-settings', (_e, value) => validateSettings(value));
  ipcMain.handle('neo-ext:test-ai-dictionary', (_e, input) => testConnection(input));
  ipcMain.handle('neo-ext:ai-dictionary-start', (event) => start(senderId(event)));
  ipcMain.handle('neo-ext:ai-dictionary-run', (event, payload) => run(payload, senderId(event)));
  ipcMain.handle('neo-ext:ai-dictionary-end', (event, payload) => end(payload, senderId(event)));
}

module.exports = {
  init, create, start, run, end, menuItem,
  getSettings, validateSettings, saveSettings, testConnection, settingsReadable,
  SESSION_TTL, MAX_SESSIONS, TIMEOUT, MAX_KEY, sessions
};
