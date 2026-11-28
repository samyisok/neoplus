// End-to-end tests for AI Dictionary… on a real page and a throwaway library.
// A stub loopback server stands in for the local model, so no request leaves
// 127.0.0.1 and the test can choose the answer shape.
// Run with `npm run test:ai-dictionary`.

'use strict';

const { app, BrowserWindow } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

for (const name of fs.readdirSync(os.tmpdir())) {
  const pid = /^neo-aidict-test-(\d+)-/.exec(name);
  if (!pid || +pid[1] === process.pid) continue;
  try { process.kill(+pid[1], 0); continue; } catch (err) { if (err.code === 'EPERM') continue; }
  fs.rmSync(path.join(os.tmpdir(), name), { recursive: true, force: true });
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `neo-aidict-test-${process.pid}-`));
app.setPath('userData', path.join(tmp, 'app'));
app.setPath('documents', tmp);
const lib = path.join(tmp, 'NEO Library');
fs.mkdirSync(lib);
const BOOK_ID = 'book-the-lantern-year-1';
const bookDir = path.join(lib, BOOK_ID);
fs.mkdirSync(path.join(bookDir, 'chapters'), { recursive: true });
fs.writeFileSync(path.join(bookDir, 'book.json'), JSON.stringify({
  id: BOOK_ID,
  title: 'The Lantern Year',
  author: 'Ines',
  chapterOrder: ['ch-1'],
  chapterTitles: { 'ch-1': 'The Thaw' },
  tabNames: { notes: 'Notes', outline: 'Outline' }
}));
fs.writeFileSync(path.join(bookDir, 'chapters', 'ch-1.html'),
  '<p>She did not recieve the letter.</p>');
fs.writeFileSync(path.join(lib, 'library.json'), JSON.stringify({
  authorName: '', penNames: [], firstRunDone: true, moreFeatures: true, pageTheme: 'night',
  spellLanguage: 'en-US',
  shelves: [{ id: 'shelf-1', name: 'Works in Progress', bookIds: [BOOK_ID] }]
}));
const loadFile = BrowserWindow.prototype.loadFile;
BrowserWindow.prototype.loadFile = function (file, opts) {
  return loadFile.call(this, path.resolve(__dirname, '..', file), opts);
};
require('../main.js');

let wc;
let base = '';
let mode = 'candidates';
let formsMode = 'ok';
let formsCalls = 0;
let defCalls = 0;
let lastFormsUser = '';
let lastDefUser = '';
const js = (code) => wc.executeJavaScript(code, true);
const tick = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));
const storyId = () => js(`book.chapterOrder.filter((c) => isStory(c))[0]`);

const MANY = [
  '{"word":"receive","pos":"verb","definition":"To take something given or sent.","synonyms":["accept","get"],"example":"She received the letter before dusk."}',
  '{"word":"receive","pos":"verb","definition":"To welcome a visitor or guest.","synonyms":["welcome"]}',
  '{"word":"relieve","pos":"verb","definition":"To ease a burden.","synonyms":["ease"]}'
].join('\n');
const ONE = '{"word":"receive","pos":"verb","definition":"To take something given or sent.","synonyms":["accept"],"example":"She received the letter."}';
const FALL_ONE = '{"word":"fall","pos":"verb","definition":"To drop down.","synonyms":[]}';
const FORMS = [
  '{"word":"fall","label":"base","pos":"verb","example":"Leaves fall in October."}',
  '{"word":"fell","label":"past","pos":"verb","example":"She fell on the ice."}',
  '{"word":"fallen","label":"past participle","pos":"verb","example":"The snow had fallen all night."}'
].join('\n');

const server = http.createServer((req, res) => {
  if (req.url.endsWith('/models')) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end('{"data":[]}');
    return;
  }
  let body = '';
  req.on('data', (chunk) => { body += chunk; });
  req.on('end', () => {
    let parsed = null;
    try { parsed = JSON.parse(body); } catch { parsed = null; }
    const user = parsed && Array.isArray(parsed.messages)
      ? (parsed.messages.find((message) => message.role === 'user') || {}).content || ''
      : '';
    if (user.includes('<pos>')) {
      formsCalls += 1;
      lastFormsUser = user;
      if (formsMode === 'fail') { res.writeHead(500); res.end('{}'); return; }
      const forms = formsMode === 'prose' ? 'The forms are fall and fell.' : FORMS;
      const answer = () => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ choices: [{ message: { content: forms } }] }));
      };
      if (formsMode === 'slow') setTimeout(answer, 400);
      else answer();
      return;
    }
    defCalls += 1;
    lastDefUser = user;
    const content = mode === 'none' ? 'NONE' : mode === 'fall' ? FALL_ONE : mode === 'single' ? ONE : MANY;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content } }] }));
  });
});

const pressed = async (key) => {
  wc.sendInputEvent({ type: 'keyDown', keyCode: key });
  wc.sendInputEvent({ type: 'keyUp', keyCode: key });
  await tick(120);
};

const writeSettings = () => {
  const file = path.join(app.getPath('userData'), 'settings.json');
  let all = {};
  try { all = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { all = {}; }
  all.rephrase = { endpoint: base + '/v1', model: 'qwen3.5-4b' };
  all.grammar = {};
  all.dictionary = {};
  fs.writeFileSync(file, JSON.stringify(all));
};

const pickWord = async (word = 'recieve') => {
  const ch = await storyId();
  return js(`(() => {
    const body = document.querySelector('.chapter[data-id="${ch}"] .chapter-body');
    body.innerHTML = '<p>She did not ${word} the letter.</p>';
    syncChapter(body, ${JSON.stringify(ch)});
    body.firstChild.scrollIntoView({ block: 'center' });
    const node = body.firstChild.firstChild;
    const at = node.data.indexOf(${JSON.stringify(word)});
    const r = document.createRange();
    r.setStart(node, at + 2);
    r.setEnd(node, at + 2);
    const box = r.getBoundingClientRect();
    body.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: box.left + 2, clientY: box.top + 2 }));
    return NeoWordContext.current() && NeoWordContext.current().word;
  })()`);
};

const awaitDialog = async (selector) => {
  for (let i = 0; i < 40 && !(await js(`!!document.querySelector(${JSON.stringify(selector)})`)); i++) await tick(50);
  return js(`!!document.querySelector(${JSON.stringify(selector)})`);
};

const awaitReady = async () => {
  for (let i = 0; i < 40; i++) {
    if (await js(`!!document.querySelector('.neo-ext-aidict-candidate, .neo-ext-aidict-entry-word, .neo-ext-aidict-failure')`)) return true;
    await tick(50);
  }
  return false;
};

const awaitForms = async () => {
  for (let i = 0; i < 60; i++) {
    if (await js(`!!document.querySelector('.neo-ext-aidict-form')`)) return true;
    await tick(50);
  }
  return false;
};

const awaitSelector = async (selector) => {
  for (let i = 0; i < 60; i++) {
    if (await js(`!!document.querySelector(${JSON.stringify(selector)})`)) return true;
    await tick(50);
  }
  return false;
};

const openFromMenu = async (word = 'recieve') => {
  wc.send('menu', { type: 'neo-ext', action: 'ai-dictionary-open', word });
  if (!(await awaitDialog('.neo-ext-aidict'))) return false;
  return awaitReady();
};

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test('the service returns parsed candidates over the page bridge', async () => {
  const started = await js(`NeoForkNative.aiDictionaryStart()`);
  assert.equal(started.ok, true);
  const out = await js(`NeoForkNative.aiDictionaryRun(${JSON.stringify({
    session: started.session,
    word: 'recieve',
    context: 'She did not recieve the letter.',
    before: '',
    after: ''
  })})`);
  assert.equal(out.ok, true);
  assert.deepEqual(out.candidates.map((candidate) => candidate.word), ['receive', 'relieve']);
  assert.equal(out.candidates[0].senses.length, 2);
});

test('the window lists the closest words, then the chosen entry', async () => {
  assert.equal(await pickWord('recieve'), 'recieve');
  assert.equal(await openFromMenu(), true);
  const view = await js(`(() => {
    const el = document.querySelector('.neo-ext-aidict');
    return {
      title: el.querySelector('.neo-ext-aidict-title').textContent,
      role: el.getAttribute('role'),
      words: [...el.querySelectorAll('.neo-ext-aidict-candidate-word')].map((n) => n.textContent),
      defs: [...el.querySelectorAll('.neo-ext-aidict-candidate-def')].map((n) => n.textContent)
    };
  })()`);
  assert.match(view.title, /recieve/);
  assert.equal(view.role, 'dialog');
  assert.deepEqual(view.words, ['receive', 'relieve']);
  assert.match(view.defs[0], /To take something given/);

  const entry = await js(`(() => {
    const el = document.querySelector('.neo-ext-aidict');
    el.querySelector('.neo-ext-aidict-candidate').click();
    return {
      word: el.querySelector('.neo-ext-aidict-entry-word').textContent,
      groups: [...el.querySelectorAll('.neo-ext-aidict-group-title')].map((n) => n.textContent),
      defs: [...el.querySelectorAll('.neo-ext-aidict-def')].map((n) => n.textContent),
      syns: [...el.querySelectorAll('.neo-ext-aidict-syns')].map((n) => n.textContent),
      ex: [...el.querySelectorAll('.neo-ext-aidict-ex')].map((n) => n.textContent)
    };
  })()`);
  assert.equal(entry.word, 'receive');
  assert.deepEqual(entry.groups, ['Verb']);
  assert.equal(entry.defs.length, 2);
  assert.match(entry.syns[0], /accept, get/);
  assert.match(entry.ex[0], /“She received the letter before dusk.”/);
  await pressed('Escape');
  assert.equal(await js(`!!document.querySelector('.neo-ext-aidict')`), false);
});

test('one candidate opens its entry directly, and NONE says no close word', async () => {
  mode = 'single';
  await pickWord('recieve');
  assert.equal(await openFromMenu(), true);
  const one = await js(`(() => {
    const el = document.querySelector('.neo-ext-aidict');
    return {
      candidates: el.querySelectorAll('.neo-ext-aidict-candidate').length,
      word: el.querySelector('.neo-ext-aidict-entry-word') && el.querySelector('.neo-ext-aidict-entry-word').textContent
    };
  })()`);
  assert.equal(one.candidates, 0);
  assert.equal(one.word, 'receive');
  await pressed('Escape');

  mode = 'none';
  await pickWord('recieve');
  assert.equal(await openFromMenu(), true);
  const none = await js(`(() => {
    const el = document.querySelector('.neo-ext-aidict');
    return {
      text: el.querySelector('.neo-ext-aidict-failure').textContent,
      retry: !!el.querySelector('.neo-ext-aidict-retry')
    };
  })()`);
  assert.match(none.text, /No close word was found/);
  assert.equal(none.retry, true);
  await pressed('Escape');
});

test('the AI Dictionary tab is in Settings and follows AI Grammar', async () => {
  await js(`NeoAiDictionaryWindow.close(); document.querySelectorAll('.neo-ext-toast').forEach((el) => el.remove())`);
  await js(`NeoSettings.open()`);
  for (let i = 0; i < 30 && !(await js(`!!document.querySelector('.neo-ext-settings')`)); i++) await tick(50);
  const tabs = await js(`[...document.querySelectorAll('.neo-ext-tab')].map((b) => b.textContent)`);
  assert.ok(tabs.includes('AI Dictionary'));
  await js(`[...document.querySelectorAll('.neo-ext-tab')].find((b) => b.textContent === 'AI Dictionary').click()`);
  const fields = await js(`(() => {
    const endpoint = document.getElementById('neo-ext-ai-dictionary-dictionaryEndpoint');
    const model = document.getElementById('neo-ext-ai-dictionary-dictionaryModel');
    return { endpoint: endpoint && endpoint.placeholder, model: model && model.placeholder };
  })()`);
  assert.match(String(fields.endpoint), /^http:\/\/127\.0\.0\.1:/);
  assert.equal(fields.model, 'qwen3.5-4b');
  await js(`document.querySelector('.neo-ext-settings .neo-ext-cancel').click()`);
  await tick(100);
  assert.equal(await js(`!!document.querySelector('.neo-ext-settings')`), false);
});

test('a remote endpoint is refused in Settings', async () => {
  const res = await js(`NeoForkNative.validateAiDictionarySettings({ endpoint: 'https://api.example.com/v1' })`);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'host');
});

test('Simple NEO hides the capture', async () => {
  const before = await js(`library.moreFeatures`);
  await js(`library.moreFeatures = false`);
  await pickWord('recieve');
  assert.equal(await js(`NeoAiDictionary.has()`), false);
  await js(`library.moreFeatures = ${JSON.stringify(before)}`);
});

test('a word in a footnote is captured with its own text', async () => {
  const ch = await storyId();
  const info = await js(`(() => {
    try {
      const body = document.querySelector('.chapter[data-id="${ch}"] .chapter-body');
      const box = document.createElement('div');
      box.className = 'fn-box';
      const fn = document.createElement('div');
      fn.className = 'fn-text';
      fn.contentEditable = 'plaintext-only';
      fn.textContent = 'recieve';
      box.appendChild(fn);
      body.closest('.chapter').appendChild(box);
      fn.scrollIntoView({ block: 'center' });
      const node = fn.firstChild;
      const r = document.createRange();
      r.setStart(node, 2); r.setEnd(node, 2);
      const boxRect = r.getBoundingClientRect();
      fn.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: boxRect.left + 2, clientY: boxRect.top + 2 }));
      return { word: NeoWordContext.current() && NeoWordContext.current().word, has: NeoAiDictionary.has(), body: body.closest('.chapter') ? true : false };
    } catch (err) { return { error: String(err && err.stack || err) }; }
  })()`);
  assert.equal(info.error || null, null);
  assert.equal(info.word, 'recieve');
  assert.equal(info.has, true);
  assert.equal(await openFromMenu(), true);
  await pressed('Escape');
  assert.equal(await js(`document.activeElement && document.activeElement.classList.contains('fn-text')`), true);
  await js(`NeoAiDictionary.clear()`);
});

test('the chapter and book.json are unchanged by a lookup', async () => {
  const chapterFile = path.join(bookDir, 'chapters', 'ch-1.html');
  const metaFile = path.join(bookDir, 'book.json');
  mode = 'candidates';
  await pickWord('recieve');
  await tick(1200);
  const before = { chapter: fs.readFileSync(chapterFile, 'utf8'), meta: fs.readFileSync(metaFile, 'utf8') };
  assert.equal(await openFromMenu(), true);
  await pressed('Escape');
  await tick(300);
  assert.equal(fs.readFileSync(chapterFile, 'utf8'), before.chapter);
  assert.equal(fs.readFileSync(metaFile, 'utf8'), before.meta);
});

/* ---------- runner ---------- */


test('forms arrive for the viewed candidate, with one example each', async () => {
  mode = 'fall';
  formsMode = 'ok';
  formsCalls = 0;
  defCalls = 0;
  lastFormsUser = '';
  lastDefUser = '';
  assert.equal(await pickWord('fell'), 'fell');
  assert.equal(await openFromMenu('fell'), true);
  assert.equal(await awaitForms(), true);
  const forms = await js(`(() => {
    const el = document.querySelector('.neo-ext-aidict-forms');
    return {
      words: [...el.querySelectorAll('.neo-ext-aidict-form-word')].map((n) => n.textContent),
      labels: [...el.querySelectorAll('.neo-ext-aidict-form-label')].map((n) => n.textContent),
      examples: [...el.querySelectorAll('.neo-ext-aidict-form-ex')].map((n) => n.textContent)
    };
  })()`);
  assert.deepEqual(forms.words, ['fall', 'fell', 'fallen']);
  assert.deepEqual(forms.labels, ['base', 'past', 'past participle']);
  assert.match(forms.examples[1], /She fell on the ice/);
  assert.equal(formsCalls, 1);
  assert.equal(defCalls >= 1, true);
  assert.match(lastFormsUser, /<word>\nfall\n<\/word>/);
  assert.equal(lastFormsUser.includes('<context>'), false);
  assert.match(lastDefUser, /She did not fell the letter/);
  await pressed('Escape');
});

test('a failed forms request keeps the definitions and retries from its section', async () => {
  mode = 'fall';
  formsMode = 'fail';
  formsCalls = 0;
  await pickWord('fell');
  assert.equal(await openFromMenu('fell'), true);
  assert.equal(await awaitSelector('.neo-ext-aidict-forms-retry'), true);
  const held = await js(`(() => {
    const el = document.querySelector('.neo-ext-aidict');
    return {
      defs: el.querySelectorAll('.neo-ext-aidict-def').length,
      message: el.querySelector('.neo-ext-aidict-forms .neo-ext-aidict-forms-status.is-error').textContent
    };
  })()`);
  assert.equal(held.defs > 0, true);
  assert.ok(held.message && held.message.length > 0, 'the forms section says it failed');
  formsMode = 'ok';
  await js(`document.querySelector('.neo-ext-aidict-forms-retry').click()`);
  assert.equal(await awaitForms(), true);
  assert.equal(formsCalls, 2);
  await pressed('Escape');
});

test('returning to a candidate does not ask for its forms twice', async () => {
  mode = 'candidates';
  formsMode = 'ok';
  formsCalls = 0;
  assert.equal(await pickWord('recieve'), 'recieve');
  assert.equal(await openFromMenu(), true);
  await js(`document.querySelector('.neo-ext-aidict-candidate').click()`);
  assert.equal(await awaitForms(), true);
  assert.equal(formsCalls, 1);
  await js(`document.querySelector('.neo-ext-aidict-back').click()`);
  await js(`document.querySelector('.neo-ext-aidict-candidate').click()`);
  await tick(200);
  assert.equal(formsCalls, 1);
  assert.equal(await awaitForms(), true);
  await pressed('Escape');
});


test('picking another candidate while forms are in flight queues, not errors', async () => {
  mode = 'candidates';
  formsMode = 'slow';
  formsCalls = 0;
  assert.equal(await pickWord('recieve'), 'recieve');
  assert.equal(await openFromMenu(), true);
  await js(`document.querySelector('.neo-ext-aidict-candidate').click()`);
  await tick(80);
  await js(`document.querySelector('.neo-ext-aidict-back').click()`);
  await js(`document.querySelectorAll('.neo-ext-aidict-candidate')[1].click()`);
  const errors = await js(`document.querySelectorAll('.neo-ext-aidict-forms-status.is-error').length`);
  assert.equal(errors, 0);
  formsMode = 'ok';
  assert.equal(await awaitForms(), true);
  for (let i = 0; i < 40; i++) { if (formsCalls >= 2) break; await tick(50); }
  assert.equal(formsCalls, 2);
  await pressed('Escape');
});

async function main() {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', () => {
    base = `http://127.0.0.1:${server.address().port}`;
    resolve();
  }));
  writeSettings();
  await app.whenReady();
  let failed = 0;
  try {
    let win;
    while (!(win = BrowserWindow.getAllWindows()[0])) await tick(50);
    wc = win.webContents;
    while (!(await js(`typeof library !== 'undefined' && !!library`).catch(() => false))) await tick(50);
    await tick(300);
    await js(`(async () => {
      document.getElementById('firstrun').hidden = true;
      await openBook(${JSON.stringify(BOOK_ID)});
    })()`);
    await tick(700);
    writeSettings();
    win.focus();
    for (const t of tests) {
      try {
        await t.fn();
        console.log('ok   ' + t.name);
      } catch (err) {
        failed++;
        console.log('FAIL ' + t.name + '\n     ' + String(err.message).replace(/\n/g, '\n     '));
      }
    }
    console.log(`\n${tests.length - failed} passed, ${failed} failed`);
  } catch (err) {
    failed++;
    console.error(err);
  } finally {
    server.close();
    app.exit(failed ? 1 : 0);
  }
}
main();
