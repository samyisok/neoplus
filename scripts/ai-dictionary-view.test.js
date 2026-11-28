// NEO fork — the AI Dictionary window (adr-020)
//
// The DOM is faked to the shape the window uses. Every model word is a text
// node; the candidate list and an entry are two views in one dialog.

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function makeNode(tag) {
  const node = {
    tagName: String(tag || 'div').toUpperCase(),
    children: [],
    _text: '',
    className: '',
    id: '',
    hidden: false,
    disabled: false,
    tabIndex: 0,
    type: '',
    attrs: {},
    listeners: {}
  };
  Object.defineProperty(node, 'textContent', {
    get() { return node._text + node.children.map((child) => child.textContent).join(''); },
    set(value) { node._text = value === undefined ? '' : String(value); node.children = []; }
  });
  node.append = (...kids) => { for (const kid of kids) if (kid) node.children.push(kid); };
  node.appendChild = (kid) => { node.children.push(kid); kid.parent = node; return kid; };
  node.remove = () => {
    if (node.parent) node.parent.children = node.parent.children.filter((child) => child !== node);
    node.parent = null;
  };
  node.setAttribute = (key, value) => { node.attrs[key] = String(value); };
  node.getAttribute = (key) => node.attrs[key];
  node.addEventListener = (type, fn) => { (node.listeners[type] = node.listeners[type] || []).push(fn); };
  node.removeEventListener = (type, fn) => {
    node.listeners[type] = (node.listeners[type] || []).filter((held) => held !== fn);
  };
  node.click = () => { for (const fn of node.listeners.click || []) fn({ target: node, preventDefault() {}, stopPropagation() {} }); };
  node.focus = () => { node.focused = true; };
  const classes = () => String(node.className || '').split(/\s+/).filter(Boolean);
  node.classList = {
    add: (cls) => { if (!classes().includes(cls)) node.className = [...classes(), cls].join(' '); },
    remove: (cls) => { node.className = classes().filter((held) => held !== cls).join(' '); },
    contains: (cls) => classes().includes(cls),
    toggle: (cls, on) => {
      const has = classes().includes(cls);
      const want = on === undefined ? !has : !!on;
      if (want && !has) node.className = [...classes(), cls].join(' ');
      if (!want && has) node.className = classes().filter((held) => held !== cls).join(' ');
    }
  };
  return node;
}

function byClass(root, cls) {
  const out = [];
  const walk = (node) => {
    if (String(node.className || '').split(/\s+/).includes(cls)) out.push(node);
    for (const kid of node.children) walk(kid);
  };
  walk(root);
  return out;
}

function byTag(root, tag) {
  const out = [];
  const walk = (node) => {
    if (node.tagName === String(tag).toUpperCase()) out.push(node);
    for (const kid of node.children) walk(kid);
  };
  walk(root);
  return out;
}

function load({ modal = null } = {}) {
  const body = makeNode('body');
  const editor = makeNode('div');
  let keyHandler = null;
  const document = {
    body,
    activeElement: editor,
    createElement: (tag) => {
      const node = makeNode(tag);
      node.ownerDocument = document;
      node.focus = () => { document.activeElement = node; node.focused = true; };
      return node;
    },
    querySelector: (selector) => (String(selector).includes('.modal-backdrop') ? modal : null),
    addEventListener: (type, fn) => { if (type === 'keydown') keyHandler = fn; },
    removeEventListener: () => { keyHandler = null; },
    contains: () => true
  };
  const context = {
    console,
    document,
    NeoExt: { x: (text, vars) => {
      if (!vars) return text;
      return String(text).replace(/\{(\w+)\}/g, (match, key) => (key in vars ? String(vars[key]) : match));
    } }
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, '..', 'neo-ext', 'ai-dictionary-forms-view.js'), 'utf8'),
    context
  );
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, '..', 'neo-ext', 'ai-dictionary-window.js'), 'utf8'),
    context
  );
  return {
    context,
    body,
    editor,
    key: (event) => keyHandler && keyHandler(event)
  };
}

const candidates = [
  {
    word: 'receive',
    senses: [
      { pos: 'verb', definition: 'To take something given.', synonyms: ['accept', 'get'], example: 'She received the letter.' },
      { pos: 'verb', definition: 'To welcome a guest.', synonyms: [] }
    ]
  },
  { word: 'relieve', senses: [{ pos: 'verb', definition: 'To ease a burden.', synonyms: ['ease'] }] },
  { word: 'recipe', senses: [{ pos: 'noun', definition: 'Instructions for cooking.', synonyms: [] }] }
];

test('ai-dictionary-window: several candidates list in order with a definition preview', () => {
  const h = load();
  const view = h.context.NeoAiDictionaryWindow.open({ word: 'recieve', editor: h.editor });
  view.setResult({ word: 'recieve', candidates });
  const buttons = byClass(h.body, 'neo-ext-aidict-candidate');
  assert.deepEqual(buttons.map((button) => byClass(button, 'neo-ext-aidict-candidate-word')[0].textContent),
    ['receive', 'relieve', 'recipe']);
  assert.match(byClass(buttons[0], 'neo-ext-aidict-candidate-def')[0].textContent, /To take something given/);
  assert.match(byClass(h.body, 'neo-ext-aidict-title')[0].textContent, /recieve/);
});

test('ai-dictionary-window: choosing a candidate shows grouped senses, synonyms, and example', () => {
  const h = load();
  const view = h.context.NeoAiDictionaryWindow.open({ word: 'recieve', editor: h.editor });
  view.setResult({ word: 'recieve', candidates });
  byClass(h.body, 'neo-ext-aidict-candidate')[0].click();
  assert.equal(byClass(h.body, 'neo-ext-aidict-entry-word')[0].textContent, 'receive');
  assert.equal(byClass(h.body, 'neo-ext-aidict-entry-word')[0].focused, true);
  assert.deepEqual(byClass(h.body, 'neo-ext-aidict-group-title').map((node) => node.textContent), ['Verb']);
  assert.equal(byClass(h.body, 'neo-ext-aidict-def').length, 2);
  assert.match(byClass(h.body, 'neo-ext-aidict-syns')[0].textContent, /accept, get/);
  assert.match(byClass(h.body, 'neo-ext-aidict-ex')[0].textContent, /“She received the letter.”/);
  const back = byClass(h.body, 'neo-ext-aidict-back')[0];
  assert.ok(back);
  back.click();
  assert.equal(byClass(h.body, 'neo-ext-aidict-candidate').length, 3);
});

test('ai-dictionary-window: one candidate opens its entry directly', () => {
  const h = load();
  const view = h.context.NeoAiDictionaryWindow.open({ word: 'recieve', editor: h.editor });
  view.setResult({ word: 'recieve', candidates: [candidates[0]] });
  assert.equal(byClass(h.body, 'neo-ext-aidict-candidate').length, 0);
  assert.equal(byClass(h.body, 'neo-ext-aidict-entry-word')[0].textContent, 'receive');
  assert.equal(byClass(h.body, 'neo-ext-aidict-back').length, 0);
});

test('ai-dictionary-window: loading, failure, try again, and no close', () => {
  const h = load();
  let retries = 0;
  const view = h.context.NeoAiDictionaryWindow.open({
    word: 'recieve', editor: h.editor, onRetry: () => { retries += 1; }
  });
  view.setLoading();
  assert.match(byClass(h.body, 'neo-ext-aidict-loading')[0].textContent, /Looking up/);
  view.setFailure('The model did not answer.', { retry: true });
  assert.equal(byClass(h.body, 'neo-ext-aidict-failure')[0].textContent, 'The model did not answer.');
  byClass(h.body, 'neo-ext-aidict-retry')[0].click();
  assert.equal(retries, 1);
  view.setNone('recieve');
  assert.match(byClass(h.body, 'neo-ext-aidict-failure')[0].textContent, /No close word was found/);
});

test('ai-dictionary-window: Esc closes and returns focus to the editor', () => {
  const h = load();
  let closed = 0;
  const view = h.context.NeoAiDictionaryWindow.open({
    word: 'recieve', editor: h.editor, onClose: () => { closed += 1; }
  });
  h.key({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
  assert.equal(view.closed, true);
  assert.equal(closed, 1);
  assert.equal(h.body.children.length, 0);
  assert.equal(h.editor.focused, true);
});

test('ai-dictionary-window: Tab stays inside the dialog', () => {
  const h = load();
  const view = h.context.NeoAiDictionaryWindow.open({ word: 'recieve', editor: h.editor });
  view.setResult({ word: 'recieve', candidates });
  const first = byClass(h.body, 'neo-ext-aidict-candidate')[0];
  const second = byClass(h.body, 'neo-ext-aidict-candidate')[1];
  first.focus();
  h.key({ key: 'Tab', preventDefault() {}, stopPropagation() {} });
  assert.equal(second.focused, true);
  h.key({ key: 'Tab', preventDefault() {}, stopPropagation() {} });
  h.key({ key: 'Tab', preventDefault() {}, stopPropagation() {} });
  h.key({ key: 'Tab', preventDefault() {}, stopPropagation() {} });
  assert.ok(first.focused || byClass(h.body, 'neo-ext-aidict-close')[0].focused);
});

test('ai-dictionary-window: another dialog blocks opening', () => {
  const h = load({ modal: {} });
  assert.equal(h.context.NeoAiDictionaryWindow.open({ word: 'recieve', editor: h.editor }), null);
  assert.equal(h.body.children.length, 0);
});

test('ai-dictionary-window: model markup stays literal text', () => {
  const h = load();
  const view = h.context.NeoAiDictionaryWindow.open({ word: 'recieve', editor: h.editor });
  view.setResult({
    word: 'recieve',
    candidates: [{ word: '<b>receive</b>', senses: [{ pos: 'verb', definition: '<b>To take.</b>', synonyms: [] }] }]
  });
  assert.equal(byTag(h.body, 'b').length, 0);
  assert.match(byClass(h.body, 'neo-ext-aidict-entry-word')[0].textContent, /<b>receive<\/b>/);
  assert.match(byClass(h.body, 'neo-ext-aidict-def')[0].textContent, /<b>To take.<\/b>/);
});

test('ai-dictionary-window: the close control and a backdrop click dismiss it', () => {
  const h = load();
  let closed = 0;
  const view = h.context.NeoAiDictionaryWindow.open({ word: 'recieve', editor: h.editor, onClose: () => { closed += 1; } });
  byClass(h.body, 'neo-ext-aidict-close')[0].click();
  assert.equal(view.closed, true);
  assert.equal(closed, 1);

  const again = h.context.NeoAiDictionaryWindow.open({ word: 'recieve', editor: h.editor, onClose: () => { closed += 1; } });
  const backdrop = byClass(h.body, 'neo-ext-aidict-backdrop')[0];
  for (const fn of backdrop.listeners.mousedown || []) fn({ target: backdrop, preventDefault() {} });
  assert.equal(again.closed, true);
  assert.equal(closed, 2);
});

test('ai-dictionary-window: a late answer after close does nothing', () => {
  const h = load();
  const view = h.context.NeoAiDictionaryWindow.open({ word: 'recieve', editor: h.editor });
  view.close();
  view.setResult({ word: 'recieve', candidates });
  assert.equal(h.body.children.length, 0);
  assert.equal(byClass(h.body, 'neo-ext-aidict-candidate').length, 0);
});

test('forms: an entry asks once for the viewed candidate and shows a loading line', () => {
  const h = load();
  const calls = [];
  const view = h.context.NeoAiDictionaryWindow.open({ word: 'fell', editor: h.editor, onForms: (payload) => calls.push(payload) });
  view.setResult({ word: 'fell', candidates: [{ word: 'fall', senses: [{ pos: 'verb', definition: 'To drop down.', synonyms: [] }] }] });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].word, 'fall');
  assert.deepEqual(calls[0].pos, ['verb']);
  assert.equal(calls[0].definition, 'To drop down.');
  assert.equal(typeof calls[0].key, 'string');
  const sections = byClass(h.body, 'neo-ext-aidict-forms');
  assert.equal(sections.length, 1);
  assert.match(sections[0].textContent, /Looking up the forms/);
});

test('forms: rows show the word, label, and example as text, base first', () => {
  const h = load();
  const calls = [];
  const view = h.context.NeoAiDictionaryWindow.open({ word: 'fell', editor: h.editor, onForms: (payload) => calls.push(payload) });
  view.setResult({ word: 'fell', candidates: [{ word: 'fall', senses: [{ pos: 'verb', definition: 'To drop down.', synonyms: [] }] }] });
  view.setForms(calls[0].key, { ok: true, forms: [
    { word: 'fall', label: 'base', pos: 'verb', example: 'Leaves fall in October.' },
    { word: 'fell', label: 'past', pos: 'verb', example: 'She fell on the ice.' }
  ] });
  const section = byClass(h.body, 'neo-ext-aidict-forms')[0];
  assert.match(section.textContent, /Forms/);
  assert.match(section.textContent, /fall/);
  assert.match(section.textContent, /fell/);
  assert.match(section.textContent, /past/);
  assert.match(section.textContent, /She fell on the ice\./);
  assert.equal(byClass(h.body, 'neo-ext-aidict-form').length, 2);
});

test('forms: no further forms keeps the base row and says so', () => {
  const h = load();
  const calls = [];
  const view = h.context.NeoAiDictionaryWindow.open({ word: 'however', editor: h.editor, onForms: (payload) => calls.push(payload) });
  view.setResult({ word: 'however', candidates: [{ word: 'however', senses: [{ pos: 'adverb', definition: 'In whatever way.', synonyms: [] }] }] });
  view.setForms(calls[0].key, { ok: true, none: true, forms: [] });
  const section = byClass(h.body, 'neo-ext-aidict-forms')[0];
  assert.match(section.textContent, /however/);
  assert.match(section.textContent, /No other forms were found\./);
});

test('forms: a failure offers its own Try again and asks again', () => {
  const h = load();
  const calls = [];
  const view = h.context.NeoAiDictionaryWindow.open({ word: 'fell', editor: h.editor, onForms: (payload) => calls.push(payload) });
  view.setResult({ word: 'fell', candidates: [{ word: 'fall', senses: [{ pos: 'verb', definition: 'To drop down.', synonyms: [] }] }] });
  view.setForms(calls[0].key, { ok: false, reason: 'unreadable' });
  const retry = byClass(h.body, 'neo-ext-aidict-forms-retry')[0];
  assert.ok(retry, 'the retry button is rendered');
  assert.match(byClass(h.body, 'neo-ext-aidict-forms')[0].textContent, /could not be loaded/);
  retry.click();
  assert.equal(calls.length, 2);
  assert.equal(calls[1].word, 'fall');
});

test('forms: a cached candidate is not asked for twice', () => {
  const h = load();
  const calls = [];
  const view = h.context.NeoAiDictionaryWindow.open({ word: 'fell', editor: h.editor, onForms: (payload) => calls.push(payload) });
  const candidate = { word: 'fall', senses: [{ pos: 'verb', definition: 'To drop down.', synonyms: [] }] };
  view.setResult({ word: 'fell', candidates: [candidate] });
  view.setForms(calls[0].key, { ok: true, forms: [{ word: 'fell', label: 'past', pos: 'verb' }] });
  view.setResult({ word: 'fell', candidates: [candidate] });
  assert.equal(calls.length, 1);
  assert.match(byClass(h.body, 'neo-ext-aidict-forms')[0].textContent, /fell/);
});

test('forms: the key includes the parts of speech', () => {
  const h = load();
  const view = h.context.NeoAiDictionaryWindow.open({ word: 'lead', editor: h.editor });
  assert.notEqual(view.formsKey('lead', ['noun']), view.formsKey('lead', ['verb']));
  assert.equal(view.formsKey('Lead', ['verb']), view.formsKey('lead', ['verb']));
});

test('forms: markup stays text and a late answer for another key is ignored', () => {
  const h = load();
  const calls = [];
  const view = h.context.NeoAiDictionaryWindow.open({ word: 'fell', editor: h.editor, onForms: (payload) => calls.push(payload) });
  view.setResult({ word: 'fell', candidates: [{ word: 'fall', senses: [{ pos: 'verb', definition: 'To drop down.', synonyms: [] }] }] });
  view.setForms('other|noun', { ok: true, forms: [{ word: 'secret', label: 'plural', pos: 'noun' }] });
  assert.equal(byClass(h.body, 'neo-ext-aidict-forms')[0].textContent.includes('secret'), false);
  view.setForms(calls[0].key, { ok: true, forms: [{ word: 'fell', label: '<i>past</i>', pos: 'verb', example: '&amp; more' }] });
  const section = byClass(h.body, 'neo-ext-aidict-forms')[0];
  assert.match(section.textContent, /<i>past<\/i>/);
  assert.match(section.textContent, /&amp; more/);
  assert.equal(byTag(section, 'i').length, 0);
});

test('forms: a retry leaves no detached button in the Tab ring', () => {
  const h = load();
  const calls = [];
  const view = h.context.NeoAiDictionaryWindow.open({ word: 'fell', editor: h.editor, onForms: (payload) => calls.push(payload) });
  view.setResult({ word: 'fell', candidates: [{ word: 'fall', senses: [{ pos: 'verb', definition: 'To drop down.', synonyms: [] }] }] });
  view.setForms(calls[0].key, { ok: false, reason: 'unreadable' });
  const first = byClass(h.body, 'neo-ext-aidict-forms-retry')[0];
  first.click();
  view.setForms(calls[0].key, { ok: false, reason: 'unreadable' });
  const retries = byClass(h.body, 'neo-ext-aidict-forms-retry');
  const fresh = retries[retries.length - 1];
  assert.notEqual(fresh, first);
  h.context.document.activeElement = h.body;
  h.key({ key: 'Tab', preventDefault() {}, stopPropagation() {} });
  assert.equal(h.context.document.activeElement, fresh);
});
