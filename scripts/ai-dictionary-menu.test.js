// NEO fork — AI Dictionary in the editor and in the macOS Look Up popup (adr-020)
//
// The capture is taken when a word is resolved, before the native menu is built.
// The registry then offers AI Dictionary… between Dictionary… and Thesaurus….

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const forms = require('../neo-ext/lib/word-forms.js');
const contextRules = require('../neo-ext/lib/rephrase-context.js');
const reasons = require('../neo-ext/lib/rephrase-reasons.js');
const main = require('../neo-ext/main.js');

const DIR = path.join(__dirname, '..', 'neo-ext');
const read = (name) => fs.readFileSync(path.join(DIR, name), 'utf8');

function block(text, cls = '') {
  const el = {
    className: cls,
    textContent: text,
    classList: { contains: (name) => String(cls).split(/\s+/).includes(name) },
    focus() {}
  };
  el.closest = (selector) => {
    const list = String(selector).split(',').map((part) => part.trim());
    if (list.includes('p') || list.includes('li') || list.some((name) => /^h[1-6]$/.test(name))) return el;
    if (list.includes('.chapter-body')) return el.body || null;
    return null;
  };
  return el;
}

function renderer({ selection = 'recieve', more = true, language = 'en-US', editable = true, paragraphClass = '', paragraphText = 'She did not recieve the letter.', anchorInNodes = true } = {}) {
  let moreFlag = more;
  const timers = [];
  const before = block('The post was late.');
  const paragraph = block(paragraphText, paragraphClass);
  const after = block('He waited by the door.');
  const body = { isContentEditable: editable, focus() {} };
  body.closest = (selector) => (String(selector).includes('.chapter-body') ? body : null);
  paragraph.body = body;
  const node = { nodeType: 3, data: selection || 'recieve', parentElement: paragraph };
  const range = {
    startContainer: node,
    endContainer: node,
    startOffset: 0,
    endOffset: 7,
    cloneRange() { return this; }
  };
  const selectionObject = {
    rangeCount: selection ? 1 : 0,
    isCollapsed: !selection,
    toString: () => selection,
    getRangeAt: () => range
  };
  const calls = { word: [], phrase: [], started: 0, ran: [], ended: 0, endedSessions: [], opened: [] };
  const toasts = [];
  let handler = null;
  let controller = null;
  const document = {
    addEventListener: (type, fn) => { if (type === 'contextmenu') handler = fn; },
    getSelection: () => selectionObject,
    createRange: () => ({ ...range, setStart() {}, setEnd() {}, collapse() {} }),
    caretRangeFromPoint: () => ({ startContainer: node, startOffset: 0 }),
    contains: () => true,
    querySelector: () => null
  };
  const context = {
    console,
    Node: { TEXT_NODE: 3 },
    document,
    setInterval: (fn) => { timers.push(fn); return timers.length; },
    clearInterval: () => {},
    getSelection: () => selectionObject,
    NeoWordForms: forms,
    NeoRephraseContext: contextRules,
    NeoRephraseReasons: reasons,
    NeoExtApi: {
      moreFeatures: () => moreFlag,
      spellLanguage: () => language,
      paragraphNodes: () => (anchorInNodes ? [before, paragraph, after] : [before, after])
    },
    NeoForkNative: {
      setContextWord: (word) => calls.word.push(['set', word]),
      clearContextWord: () => calls.word.push(['clear']),
      setContextPhrase: (...args) => calls.phrase.push(args),
      clearContextPhrase: () => {},
      aiDictionaryStart: () => { calls.started += 1; return Promise.resolve({ ok: true, session: 'session-1' }); },
      aiDictionaryRun: (payload) => {
        calls.ran.push(payload);
        return Promise.resolve({
          ok: true,
          none: false,
          candidates: [{ word: 'receive', senses: [{ pos: 'verb', definition: 'To take.', synonyms: ['accept'] }] }]
        });
      },
      aiDictionaryEnd: (payload) => { calls.ended += 1; calls.endedSessions.push(payload && payload.session); return Promise.resolve({ ok: true }); }
    },
    NeoRephrase: { capture: () => false, has: () => false, openPending: () => {} },
    NeoGrammar: { capture: () => false, has: () => false, openPending: () => {} },
    NeoDictionary: {
      lookUpItem: () => ({ label: 'Dictionary…', value: 'dictionary' }),
      lookUpChoice: () => {}
    },
    NeoThesaurus: {
      lookUpItem: () => ({ label: 'Thesaurus…', value: 'thesaurus' }),
      lookUpChoice: () => {}
    },
    NeoAiDictionaryWindow: {
      otherModalOpen: () => false,
      open: (opts) => {
        calls.opened.push(opts);
        controller = {
          closed: false,
          loading: 0,
          failure: null,
          result: null,
          none: 0,
          setLoading() { controller.loading += 1; },
          setFailure(message) { controller.failure = message; },
          setResult(value) { controller.result = value; },
          setNone() { controller.none += 1; },
          retry() { if (opts.onRetry) opts.onRetry(); },
          close() { controller.closed = true; if (opts.onClose) opts.onClose(); }
        };
        return controller;
      }
    },
    NeoExt: { x: (text) => text, toast: (message) => toasts.push(message) }
  };
  context.window = context;
  vm.createContext(context);
  for (const name of ['word-context-hooks.js', 'word-context.js', 'ai-dictionary.js']) vm.runInContext(read(name), context);
  return {
    calls,
    toasts,
    body,
    context,
    get controller() { return controller; },
    rightClick: () => handler({ target: { closest: () => ({ isContentEditable: true }) }, clientX: 0, clientY: 0 }),
    setMore: (value) => { moreFlag = value; },
    fireTimers: () => { for (const fn of timers) fn(); },
    settle: () => new Promise((resolve) => setImmediate(resolve))
  };
}

test('ai-dictionary-menu: a one-word selection captures its paragraph and neighbours', () => {
  const h = renderer();
  h.rightClick();
  assert.equal(h.context.NeoAiDictionary.has(), true);
  const last = h.context.NeoAiDictionary.last();
  assert.equal(last.word, 'recieve');
  assert.equal(last.context, 'She did not recieve the letter.');
  assert.equal(last.before, 'The post was late.');
  assert.equal(last.after, 'He waited by the door.');
  assert.equal(h.calls.ran.length, 0, 'no request before the choice');
});

test('ai-dictionary-menu: a pointer-only right-click captures the word too', () => {
  const h = renderer({ selection: '' });
  h.rightClick();
  assert.equal(h.context.NeoAiDictionary.has(), true);
  assert.equal(h.context.NeoAiDictionary.last().word, 'recieve');
});

test('ai-dictionary-menu: a block outside paragraphNodes gets no invented neighbours', () => {
  const h = renderer({ anchorInNodes: false });
  h.rightClick();
  const held = h.context.NeoAiDictionary.last();
  assert.equal(held.before, '');
  assert.equal(held.after, '');
});

test('ai-dictionary-menu: a long paragraph keeps the word inside the context window', () => {
  const h = renderer({ paragraphText: 'a '.repeat(900) + 'recieve' });
  h.rightClick();
  assert.equal(h.context.NeoAiDictionary.has(), true);
  const held = h.context.NeoAiDictionary.last();
  assert.ok(held.context.length <= 1200);
  assert.ok(held.context.toLowerCase().includes('recieve'));
});

test('ai-dictionary-menu: a ghost placeholder offers nothing', () => {
  const h = renderer({ paragraphClass: 'ghost' });
  h.rightClick();
  assert.equal(h.context.NeoWordContext.current(), null);
  assert.equal(h.context.NeoAiDictionary.has(), false);
});

test('ai-dictionary-menu: multi-word selections, Simple NEO, and French offer nothing', () => {
  const multi = renderer({ selection: 'a batch of' });
  multi.rightClick();
  assert.equal(multi.context.NeoAiDictionary.has(), false);

  const simple = renderer({ more: false });
  simple.rightClick();
  assert.equal(simple.context.NeoAiDictionary.has(), false);

  const french = renderer({ language: 'fr' });
  french.rightClick();
  assert.equal(french.context.NeoAiDictionary.has(), false);
});

test('ai-dictionary-menu: the Look Up table offers it between Dictionary… and Thesaurus…', () => {
  const h = renderer();
  h.rightClick();
  const items = [];
  assert.equal(h.context.NeoWordContext.lookUpMenu(items, 'recieve'), true);
  assert.deepEqual(items.map((item) => item.value), ['dictionary', 'ai-dictionary', 'thesaurus']);
});

test('ai-dictionary-menu: the Look Up choice starts the lookup and opens the window', async () => {
  const h = renderer();
  h.rightClick();
  h.context.NeoWordContext.lookUpMenu([], 'recieve');
  h.context.NeoWordContext.lookUpChoice('ai-dictionary', 'recieve');
  await h.settle();
  assert.equal(h.calls.started, 1);
  assert.equal(h.calls.ran.length, 1);
  assert.equal(h.calls.ran[0].word, 'recieve');
  assert.equal(h.controller.result.candidates[0].word, 'receive');
});

test('ai-dictionary-menu: a failure shows its sentence and Try again runs the lookup again', async () => {
  const h = renderer();
  let hits = 0;
  h.context.NeoForkNative.aiDictionaryRun = () => {
    hits += 1;
    if (hits === 1) return Promise.resolve({ ok: false, reason: 'unreadable' });
    return Promise.resolve({
      ok: true, none: false,
      candidates: [{ word: 'receive', senses: [{ pos: 'verb', definition: 'To take.', synonyms: [] }] }]
    });
  };
  h.rightClick();
  h.context.NeoAiDictionary.openWord('recieve');
  await h.settle();
  assert.match(h.controller.failure, /could not read/);
  h.controller.retry();
  await h.settle();
  assert.equal(hits, 2);
  assert.equal(h.controller.result.candidates[0].word, 'receive');
});

test('ai-dictionary-menu: turning Show More Features off closes the window and ends the session', async () => {
  const h = renderer();
  h.rightClick();
  h.context.NeoAiDictionary.openWord('recieve');
  await h.settle();
  assert.equal(h.calls.ended, 0);
  h.setMore(false);
  h.fireTimers();
  assert.equal(h.controller.closed, true);
  assert.equal(h.calls.ended, 1);
});

test('ai-dictionary-menu: a late answer after close does not reach the window', async () => {
  const h = renderer();
  let release = null;
  h.context.NeoForkNative.aiDictionaryRun = () => new Promise((resolve) => { release = resolve; });
  h.rightClick();
  h.context.NeoAiDictionary.openWord('recieve');
  await h.settle();
  h.controller.close();
  release({
    ok: true, none: false,
    candidates: [{ word: 'receive', senses: [{ pos: 'verb', definition: 'To take.', synonyms: [] }] }]
  });
  await h.settle();
  assert.equal(h.controller.result, null);
});

test('ai-dictionary-menu: a start failure shows the endpoint sentence and makes no run', async () => {
  const h = renderer();
  h.context.NeoForkNative.aiDictionaryStart = () => Promise.resolve({ ok: false, reason: 'host' });
  h.rightClick();
  h.context.NeoAiDictionary.openWord('recieve');
  await h.settle();
  assert.match(h.controller.failure, /Only the local machine/);
  assert.equal(h.calls.ran.length, 0);
});

test('ai-dictionary-menu: a session created after close is released at once', async () => {
  const h = renderer();
  let release = null;
  h.context.NeoForkNative.aiDictionaryStart = () => new Promise((resolve) => { release = resolve; });
  h.rightClick();
  h.context.NeoAiDictionary.openWord('recieve');
  await h.settle();
  h.controller.close();
  release({ ok: true, session: 'late-session' });
  await h.settle();
  assert.deepEqual(h.calls.endedSessions, ['late-session']);
  assert.equal(h.calls.ran.length, 0);
});

test('ai-dictionary-menu: after the shared context is spent, the captured editor restores focus', async () => {
  const h = renderer();
  h.rightClick();
  h.context.NeoWordContext.clear();
  h.context.NeoAiDictionary.openWord('recieve');
  await h.settle();
  assert.equal(h.calls.opened.length, 1);
  assert.equal(h.calls.opened[0].editor, h.body);
});

test('ai-dictionary-menu: a second open says it is already open', async () => {
  const h = renderer();
  h.rightClick();
  h.context.NeoAiDictionary.openWord('recieve');
  await h.settle();
  assert.equal(h.context.NeoAiDictionary.openWord('recieve'), false);
  assert.ok(h.toasts.some((message) => /already open/.test(message)));
});

test('ai-dictionary-menu: a stale word makes no request', async () => {
  const h = renderer();
  h.rightClick();
  h.context.NeoAiDictionary.clear();
  assert.equal(h.context.NeoAiDictionary.openWord('recieve'), false);
  await h.settle();
  assert.equal(h.calls.started, 0);
});

function mainRoom() {
  const handlers = new Map();
  const events = new Map();
  const sent = [];
  const ipcMain = {
    handle: (channel, fn) => handlers.set(channel, fn),
    on: (channel, fn) => events.set(channel, fn)
  };
  const deps = {
    ipcMain,
    dialog: {},
    shell: {},
    BrowserWindow: {},
    app: {},
    readSettings: () => ({}),
    writeSettings: () => {},
    readSecret: () => '',
    logError: () => {},
    bookDir: () => '/tmp/book',
    libName: (name) => name,
    libraryDir: () => '/tmp/library',
    whenLocal: async (fn) => fn(),
    isCloudOnly: () => false,
    cloudOnlyAmong: () => new Set(),
    requestDownload: () => {},
    writeFileDurable: () => {}
  };
  main.init(deps);
  const win = { webContents: { id: 1, send: (channel, msg) => sent.push({ channel, msg }) } };
  return { events, sent, win };
}

test('ai-dictionary-menu: the native registry places AI Dictionary… between the offline pair', () => {
  const r = mainRoom();
  const store = r.events.get('neo-ext:context-word');
  store({ sender: { id: 1 }, returnValue: false }, 'recieve');
  const items = main.menuRegistry.items('recieve');
  const labels = items.map((item) => item.label);
  assert.deepEqual(labels, ['Dictionary…', 'AI Dictionary…', 'Thesaurus…']);
  const menu = [];
  main.contextMenu(menu, {}, r.win);
  const ai = menu.find((item) => item.label === 'AI Dictionary…');
  assert.ok(ai);
  ai.click();
  assert.deepEqual(r.sent.at(-1).msg, { type: 'neo-ext', action: 'ai-dictionary-open', word: 'recieve' });
});
