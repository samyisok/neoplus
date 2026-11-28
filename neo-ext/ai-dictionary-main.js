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
const formsPrompt = require('./lib/dictionary-forms-prompt.js');
const formsAnswer = require('./lib/dictionary-forms-answer.js');
const configRules = require('./lib/dictionary-config.js');
const settingsRules = require('./ai-dictionary-settings-main.js');
const { t } = require('../i18n.js');

const SESSION_TTL = 15 * 60 * 1000;
const MAX_SESSIONS = 8;
// A dictionary answer can hold five candidates with several senses each. The
// client's 30-second default is too short for a 4B on a laptop.
const TIMEOUT = 90 * 1000;
// Twelve forms with examples need more room than a quiet default but far less
// than the definitions answer.
const FORMS_MAX_TOKENS = 1000;
const MAX_KEY = settingsRules.MAX_KEY;

let deps = null;
let settingsApi = settingsRules.create({});
const sessions = new Map();

function fail(reason) {
  return { ok: false, reason };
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

async function runForms(session, payload) {
  const word = trim(payload && payload.word);
  if (!word) return fail('empty');
  // The forms prompt takes one word; a phrase could never be a candidate.
  if (word.length > formsPrompt.MAX_WORD || /\s/.test(word)) return fail('limits');
  const pos = formsPrompt.cleanPos(payload && payload.pos, Number.MAX_SAFE_INTEGER);
  if (!pos.length || pos.length > formsPrompt.MAX_POS) return fail('limits');
  const definition = trim(payload && payload.definition);
  if (definition.length > formsPrompt.MAX_DEFINITION) return fail('limits');

  const messages = formsPrompt.formsMessages({ word, pos, definition });

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const answer = await client.postChat({
      endpoint: session.endpoint,
      model: session.model,
      key: keyOf(),
      system: messages.system,
      user: messages.user,
      temperature: 0,
      maxTokens: FORMS_MAX_TOKENS,
      timeoutMs: deps.timeoutMs || TIMEOUT,
      lookup: deps.lookup,
      signal: session.controller ? session.controller.signal : undefined,
      logReason
    });
    if (!answer.ok) {
      if (answer.reason === 'empty' && attempt === 0) continue;
      return answer;
    }
    const parsed = formsAnswer.parse(answer.text, { pos });
    if (!parsed.ok) continue;
    if (parsed.none) return { ok: true, none: true, forms: [] };
    return { ok: true, none: false, forms: parsed.forms };
  }
  return fail('unreadable');
}

function run(payload, owner) {
  const held = take(payload, owner);
  if (!held.session) return Promise.resolve(held);
  const work = payload && payload.kind === 'forms' ? runForms : runOne;
  return work(held.session, payload).finally(() => {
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
  settingsApi = settingsRules.create(deps);
  sessions.clear();
  return { start, run, end, menuItem };
}

function senderId(event) {
  const id = event && event.sender && event.sender.id;
  return id === undefined || id === null ? '' : String(id);
}

function settingsReadable() {
  return settingsApi.settingsReadable();
}

// AI Dictionary keeps its own block, then takes what AI Grammar resolved, which
// already took what Rewrite has.
function safeSettings() {
  return settingsApi.safeSettings();
}

// The dictionary has its own key. Without one it uses the key Grammar uses,
// unless the writer cleared this tab's key on purpose.
function keyOf(settings) {
  return settingsApi.keyOf(settings);
}

function getSettings() {
  return settingsApi.getSettings();
}

function validateSettings(value) {
  return settingsApi.validateSettings(value);
}

function saveSettings(value) {
  return settingsApi.saveSettings(value);
}

function testConnection(input) {
  return settingsApi.testConnection(input);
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
  SESSION_TTL, MAX_SESSIONS, TIMEOUT, FORMS_MAX_TOKENS, MAX_KEY, sessions
};
