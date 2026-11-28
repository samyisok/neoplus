// End-to-end tests for Records in the right-hand pane (adr-005).
// A throwaway library with two books; records are library-wide and must never
// touch a book.
// Run with `npm run test:records`.

'use strict';

const { app, BrowserWindow } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

for (const name of fs.readdirSync(os.tmpdir())) {
  const pid = /^neo-records-test-(\d+)-/.exec(name);
  if (!pid || +pid[1] === process.pid) continue;
  try { process.kill(+pid[1], 0); continue; } catch (err) { if (err.code === 'EPERM') continue; }
  fs.rmSync(path.join(os.tmpdir(), name), { recursive: true, force: true });
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `neo-records-test-${process.pid}-`));
app.setPath('userData', path.join(tmp, 'app'));
app.setPath('documents', tmp);
const lib = path.join(tmp, 'NEO Library');
fs.mkdirSync(lib);
const BOOK1 = 'book-the-lantern-year-1';
const BOOK2 = 'book-the-silver-sea-2';
for (const [id, title, chapter] of [[BOOK1, 'The Lantern Year', 'The Thaw'], [BOOK2, 'The Silver Sea', 'The Map']]) {
  const dir = path.join(lib, id);
  fs.mkdirSync(path.join(dir, 'chapters'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'book.json'), JSON.stringify({
    id, title, author: 'Ines', chapterOrder: ['ch-1'], chapterTitles: { 'ch-1': chapter }
  }));
  fs.writeFileSync(path.join(dir, 'chapters', 'ch-1.html'), '<p>Ines found the lantern in the ice house. A batch of letters waited.</p>');
}
fs.writeFileSync(path.join(lib, 'library.json'), JSON.stringify({
  authorName: '', penNames: [], firstRunDone: true, moreFeatures: true, pageTheme: 'night',
  spellLanguage: 'en-US',
  shelves: [{ id: 'shelf-1', name: 'Works in Progress', bookIds: [BOOK1, BOOK2] }]
}));
const loadFile = BrowserWindow.prototype.loadFile;
BrowserWindow.prototype.loadFile = function (file, opts) {
  return loadFile.call(this, path.resolve(__dirname, '..', file), opts);
};
require('../main.js');

let wc;
let win;
const js = (code) => wc.executeJavaScript(code, true);
const tick = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));
const waitFor = async (code, ms = 8000) => {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try { if (await js(code)) return true; } catch { /* reloading */ }
    await tick(80);
  }
  return false;
};
const click = (sel) => js(`document.querySelector(${JSON.stringify(sel)})?.click()`);
const type = (sel, text) => js(`(() => {
  const el = document.querySelector(${JSON.stringify(sel)});
  if (!el) return false;
  if (el.tagName === 'INPUT') el.value = ${JSON.stringify(text)};
  else el.textContent = ${JSON.stringify(text)};
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
})()`);
const key = (sel, key, shift = false) => js(`document.querySelector(${JSON.stringify(sel)})?.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, shiftKey: ${shift}, bubbles: true, cancelable: true }))`);
const openBook = async (id) => {
  await js(`(async () => { document.getElementById('firstrun').hidden = true; await openBook(${JSON.stringify(id)}); })()`);
  await waitFor(`typeof book !== 'undefined' && book && book.id === ${JSON.stringify(id)}`);
  await tick(500);
};
const showDetails = async (title) => {
  const opened = await js(`(() => {
    const find = () => [...document.querySelectorAll('.neo-record')]
      .find((r) => r.querySelector('.neo-record-title')?.textContent === ${JSON.stringify(title)});
    let r = find();
    if (!r) return false;
    if (!r.classList.contains('open')) { r.querySelector('.neo-record-title').click(); r = find(); }
    const d = r && r.querySelector('.neo-record-details');
    if (!d) return false;
    if (d.getAttribute('aria-expanded') !== 'true') d.click();
    return true;
  })()`);
  await tick(150);
  if (!opened) throw new Error('could not open details for ' + title);
  return opened;
};
const pinPane = (on = true) => js(`pinPane('side', ${on ? 'true' : 'false'})`);
const recordsTab = async () => {
  await pinPane(true);
  await js(`document.querySelector('#neo-side-tabs [data-view="records"]')?.click()`);
  await waitFor(`document.getElementById('side-pane').classList.contains('neo-records-open')`);
  await tick(300);
};
const notesTab = async () => {
  await pinPane(true);
  await js(`document.querySelector('#neo-side-tabs [data-view="notes"]')?.click()`);
  await tick(200);
};
const viewState = () => js(`(() => {
  const tabs = document.getElementById('neo-side-tabs');
  const pane = document.getElementById('side-pane');
  const view = document.getElementById('neo-records-view');
  const sticky = document.getElementById('sticky-list');
  return {
    tabs: !!tabs && !tabs.hidden,
    choices: tabs && !tabs.hidden ? [...tabs.querySelectorAll('[role="tab"]')].filter((t) => !t.hidden).map((t) => t.dataset.view) : [],
    active: tabs?.querySelector('[role="tab"][aria-selected="true"]')?.dataset.view,
    records: !!view && !view.hidden && !pane.hidden,
    paneOpen: pane.classList.contains('neo-records-open'),
    sticky: !!sticky && !!sticky.offsetParent,
    bottom: document.querySelector('#tabs .tab.active')?.dataset.tab || ''
  };
})()`);
const openRow = async (title) => js(`(() => {
  const r = [...document.querySelectorAll('.neo-record')].find((r) => r.querySelector('.neo-record-title')?.textContent === ${JSON.stringify(title)});
  if (!r) return false;
  if (!r.classList.contains('open')) r.querySelector('.neo-record-title').click();
  return true;
})()`);
const group = async (name) => js(`(() => {
  const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === ${JSON.stringify(name)});
  return !!g;
})()`);
const groupTitles = (name) => js(`(() => {
  const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === ${JSON.stringify(name)});
  return g ? [...g.querySelectorAll('.neo-record-title')].map((b) => b.textContent) : [];
})()`);

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test('the right pane offers Notes | Records while writing, and Notes shows the old content', async () => {
  await js(`switchTab('manuscript')`);
  await tick(300);
  await pinPane(true);
  await tick(150);
  const s = await viewState();
  assert.equal(s.tabs, true);
  assert.deepEqual(s.choices, ['notes', 'records', 'inventory', 'history']);
  assert.equal(s.active, 'notes');
  assert.equal(s.records, false);
  assert.equal(s.sticky, true);
  assert.equal(s.bottom, 'manuscript');
});

test('choosing Records fills the pane and leaves the manuscript tab active', async () => {
  await recordsTab();
  const s = await viewState();
  assert.equal(s.records, true);
  assert.equal(s.paneOpen, true);
  assert.equal(s.sticky, false);
  assert.equal(s.bottom, 'manuscript');
  const gripOverSearch = await js(`(() => {
    const grip = document.querySelector('.neo-ext-side-grip');
    const search = document.getElementById('neo-records-search');
    const box = search.getBoundingClientRect();
    const pane = document.getElementById('side-pane').getBoundingClientRect();
    return document.elementFromPoint(pane.left + 4, box.top + box.height / 2) === grip;
  })()`);
  assert.equal(gripOverSearch, true, 'the resize grip stays above the records toolbar');
  const tabsAboveTitle = await js(`(() => {
    const tabs = document.getElementById('neo-side-tabs').getBoundingClientRect();
    const head = document.getElementById('side-head').getBoundingClientRect();
    return tabs.bottom <= head.top + 1;
  })()`);
  assert.equal(tabsAboveTitle, true, 'the tabs sit above the pane title block');
});

test('choosing Notes returns the pane to its notes', async () => {
  await notesTab();
  const s = await viewState();
  assert.equal(s.records, false);
  assert.equal(s.sticky, true);
});

test('a record is added, opened, edited, and survives a reload', async () => {
  await recordsTab();
  console.log('     ready-debug', JSON.stringify(await js(`({ loaded: document.getElementById('neo-records-add')?.disabled, status: document.getElementById('neo-records-status')?.textContent || '', tagReady: window.NeoRecords?.tagReady?.() })`)));
  await click('#neo-records-add');
  await tick(100);
  console.log('     draft-debug', JSON.stringify(await js(`({ err: document.body.dataset.neoError, html: document.getElementById('neo-records-list').innerHTML.slice(0,200), state: document.body.dataset.neoDraft, draft: !!document.querySelector('.neo-record-draft input'), rows: document.querySelectorAll('.neo-record').length, view: document.getElementById('neo-records-view')?.hidden, status: document.querySelector('.neo-records-status-text')?.textContent || '' })`)));
  assert.equal(await js(`!!document.querySelector('.neo-record-draft input')`), true);
  await type('.neo-record-draft input', 'John Silver');
  await key('.neo-record-draft input', 'Enter');
  await tick(300);
  assert.equal(await js(`[...document.querySelectorAll('.neo-record-title')].some((b) => b.textContent === 'John Silver')`), true);
  if (!(await js(`!!document.querySelector('.neo-record-body .neo-record-text')`))) {
    await openRow('John Silver');
    await tick(100);
  }
  await type('.neo-record-body .neo-record-text', 'A missing leg.\nA parrot called Flint.');
  await tick(900);
  await wc.reload();
  assert.equal(await waitFor(`typeof library !== 'undefined' && !!library`), true);
  await openBook(BOOK1);
  await js(`switchTab('manuscript')`);
  await recordsTab();
  await openRow('John Silver');
  await tick(100);
  const body = await js(`(() => {
    const r = [...document.querySelectorAll('.neo-record')].find((r) => r.querySelector('.neo-record-title')?.textContent === 'John Silver');
    return r ? r.querySelector('.neo-record-text')?.textContent || '' : '';
  })()`);
  assert.match(String(body), /missing leg/);
});

test('delete asks first; Cancel and Esc keep the record, Delete removes only it', async () => {
  await recordsTab();
  const minus = (title) => js(`(() => {
    const r = [...document.querySelectorAll('.neo-record')].find((r) => r.querySelector('.neo-record-title')?.textContent === ${JSON.stringify(title)});
    r?.querySelector('.neo-record-minus')?.click();
  })()`);
  await minus('John Silver');
  await tick(100);
  assert.equal(await js(`!!document.querySelector('.neo-record-confirm')`), true);
  await click('.neo-record-confirm-cancel');
  await tick(100);
  assert.equal(await js(`[...document.querySelectorAll('.neo-record-title')].some((b) => b.textContent === 'John Silver')`), true);
  await minus('John Silver');
  await tick(100);
  await key('#side-pane', 'Escape');
  await tick(100);
  assert.equal(await js(`[...document.querySelectorAll('.neo-record-title')].some((b) => b.textContent === 'John Silver')`), true);
  await click('#neo-records-add');
  await tick(100);
  await type('.neo-record-draft input', 'The parrot');
  await key('.neo-record-draft input', 'Enter');
  await tick(300);
  await minus('John Silver');
  await tick(100);
  await click('.neo-record-confirm-delete');
  await tick(300);
  assert.equal(await js(`[...document.querySelectorAll('.neo-record-title')].some((b) => b.textContent === 'John Silver')`), false);
  assert.equal(await js(`[...document.querySelectorAll('.neo-record-title')].some((b) => b.textContent === 'The parrot')`), true);
});

test('folders group records, rename, and deleting one moves its records to Unsorted', async () => {
  await recordsTab();
  await click('#neo-records-add-folder');
  await tick(100);
  await type('.neo-folder-input', 'The Silver Series');
  await key('.neo-folder-input', 'Enter');
  await tick(300);
  assert.equal(await group('The Silver Series'), true);
  assert.equal(await js(`(() => { const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'The Silver Series'); return g.querySelector('.neo-record-folder-head').lastElementChild?.classList.contains('neo-record-folder-count'); })()`), true, 'the count is the last item, right of the hidden controls');
  await js(`(() => { const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'The Silver Series'); g.querySelector('.neo-record-folder-add').click(); })()`);
  await tick(100);
  await type('.neo-record-draft input', 'Flint');
  await key('.neo-record-draft input', 'Enter');
  await tick(300);
  assert.equal(await js(`(() => { const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'The Silver Series'); return !!g?.querySelector('.neo-record-title'); })()`), true);
  await js(`(() => { const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'The Silver Series'); g.querySelector('.neo-record-folder-name').dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); })()`);
  await tick(100);
  await type('.neo-folder-input', 'Silver Series');
  await key('.neo-folder-input', 'Enter');
  await tick(250);
  assert.equal(await group('Silver Series'), true);
  await js(`(() => { const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'Silver Series'); g.querySelector('.neo-folder-minus').click(); })()`);
  await tick(100);
  await click('.neo-folder-confirm-cancel');
  await tick(100);
  assert.equal(await group('Silver Series'), true);
  await js(`(() => { const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'Silver Series'); g.querySelector('.neo-folder-minus').click(); })()`);
  await tick(100);
  await click('.neo-folder-confirm-delete');
  await tick(300);
  assert.equal(await group('Silver Series'), false);
  assert.equal(await js(`[...document.querySelectorAll('.neo-record-title')].some((b) => b.textContent === 'Flint')`), true);
});

test('search finds titles and descriptions, highlights, clears, and no-match explains', async () => {
  await recordsTab();
  if (!(await js(`!!document.querySelector('.neo-record-body .neo-record-text')`))) { await openRow('Flint'); await tick(100); }
  await type('.neo-record-body .neo-record-text', 'A missing leg. A parrot called Flint.');
  await tick(900);
  await type('#neo-records-search', 'parrot');
  await tick(250);
  assert.equal(await js(`[...document.querySelectorAll('.neo-record-title')].some((b) => b.textContent === 'Flint')`), true);
  assert.equal(await js(`CSS.highlights.has('neo-record-search')`), true);
  await type('#neo-records-search', 'xyzzy');
  await tick(250);
  assert.match(await js(`document.querySelector('.neo-records-empty')?.textContent || ''`), /xyzzy/);
  await key('#neo-records-search', 'Escape');
  await tick(250);
  assert.equal(await js(`document.getElementById('neo-records-search').value`), '');
  assert.equal(await js(`CSS.highlights.has('neo-record-search')`), false);
});

test('the same records appear in another book', async () => {
  await openBook(BOOK2);
  await js(`switchTab('manuscript')`);
  await recordsTab();
  assert.equal(await js(`[...document.querySelectorAll('.neo-record-title')].some((b) => b.textContent === 'Flint')`), true);
  await openBook(BOOK1);
  await js(`switchTab('manuscript')`);
  await recordsTab();
});

test('+ Record shows a draft even with a search or a collapsed Unsorted', async () => {
  await recordsTab();
  await type('#neo-records-search', 'xyzzy');
  await tick(200);
  await click('#neo-records-add');
  await tick(100);
  console.log('     draft-debug', JSON.stringify(await js(`({ err: document.body.dataset.neoError, html: document.getElementById('neo-records-list').innerHTML.slice(0,200), state: document.body.dataset.neoDraft, draft: !!document.querySelector('.neo-record-draft input'), rows: document.querySelectorAll('.neo-record').length, view: document.getElementById('neo-records-view')?.hidden, status: document.querySelector('.neo-records-status-text')?.textContent || '' })`)));
  assert.equal(await js(`!!document.querySelector('.neo-record-draft input')`), true);
  assert.equal(await js(`document.getElementById('neo-records-search').value`), '');
  await key('.neo-record-draft input', 'Escape');
  await tick(80);
  const unsorted = await js(`(() => {
    const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'Unsorted');
    if (!g) return false;
    g.querySelector('.neo-record-folder-name').click();
    return true;
  })()`);
  assert.equal(unsorted, true);
  await tick(100);
  await click('#neo-records-add');
  await tick(100);
  console.log('     draft-debug', JSON.stringify(await js(`({ err: document.body.dataset.neoError, html: document.getElementById('neo-records-list').innerHTML.slice(0,200), state: document.body.dataset.neoDraft, draft: !!document.querySelector('.neo-record-draft input'), rows: document.querySelectorAll('.neo-record').length, view: document.getElementById('neo-records-view')?.hidden, status: document.querySelector('.neo-records-status-text')?.textContent || '' })`)));
  assert.equal(await js(`!!document.querySelector('.neo-record-draft input')`), true);
  await key('.neo-record-draft input', 'Escape');
});

test('F6 reaches the records search, and moving a record changes its folder', async () => {
  await recordsTab();
  await js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F6', bubbles: true, cancelable: true }))`);
  await tick(100);
  assert.equal(await js(`document.activeElement === document.getElementById('neo-records-search')`), true);
  await click('#neo-records-add-folder');
  await type('.neo-folder-input', 'Move Here');
  await key('.neo-folder-input', 'Enter');
  await tick(250);
  if (!(await js(`[...document.querySelectorAll('.neo-record-title')].some((b) => b.textContent === 'Flint')`))) {
    await js(`(() => { const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'Unsorted'); g?.querySelector('.neo-record-folder-name')?.click(); })()`);
    await tick(100);
  }
  await showDetails('Flint');
  const moved = await js(`(() => {
    const r = [...document.querySelectorAll('.neo-record')].find((r) => r.querySelector('.neo-record-title')?.textContent === 'Flint');
    const s = r?.querySelector('.neo-record-folder-select');
    if (!s) return false;
    const opt = [...s.options].find((o) => o.textContent === 'Move Here');
    s.value = opt.value;
    s.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  assert.equal(moved, true);
  await tick(250);
  assert.equal(await js(`(() => { const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'Move Here'); return !!g?.querySelector('.neo-record-title'); })()`), true);
});

test('tabs are only in Manuscript and Notes; Outline and Darlings keep their pane', async () => {
  await js(`switchTab('outline')`);
  await tick(400);
  assert.equal((await viewState()).tabs, false);
  await js(`switchTab('darlings')`);
  await tick(400);
  assert.equal((await viewState()).tabs, false);
  await js(`switchTab('manuscript')`);
  await tick(300);
  assert.equal((await viewState()).tabs, true);
});

test('Escape inside Records does not leave the book', async () => {
  await recordsTab();
  const before = await js(`({ hidden: document.getElementById('editor-view').hidden, book: !!book })`);
  await key('#neo-records-view', 'Escape');
  await tick(200);
  const after = await js(`({ hidden: document.getElementById('editor-view').hidden, book: !!book })`);
  assert.equal(after.hidden, before.hidden);
  assert.equal(after.book, true);
});

test('the tabs are not behind a feature switch and the file is untouched', async () => {
  // NEO 2.0 has per-feature Options and no Simple NEO; the fork's tabs stay
  // wherever the fork runs, and a 2.0 feature switch does not take them away.
  const before = fs.readFileSync(path.join(lib, 'records.json'), 'utf8');
  await js(`setFeature('cards', false)`);
  await tick(300);
  const s = await viewState();
  assert.equal(s.tabs, true);
  assert.equal(s.records, true);
  await js(`setFeature('cards', true)`);
  await tick(300);
  assert.equal((await viewState()).tabs, true);
  assert.equal(fs.readFileSync(path.join(lib, 'records.json'), 'utf8'), before, 'the file is untouched');
});

test('records never change the chapter, save state, or structural undo', async () => {
  await js(`switchTab('manuscript')`);
  await tick(300);
  const ch = await js(`book.chapterOrder[0]`);
  const before = await js(`(() => {
    const body = document.querySelector('.chapter[data-id="${ch}"] .chapter-body');
    return { html: chapterHTML[${JSON.stringify(ch)}], saved: savedHTML[${JSON.stringify(ch)}], undo: undoStack.length, redo: redoStack.length };
  })()`);
  await recordsTab();
  await click('#neo-records-add');
  await type('.neo-record-draft input', 'A new record');
  await key('.neo-record-draft input', 'Enter');
  await tick(800);
  await type('#neo-records-search', 'leg');
  await tick(200);
  await key('#neo-records-search', 'Escape');
  await tick(200);
  const after = await js(`(() => ({ html: chapterHTML[${JSON.stringify(ch)}], saved: savedHTML[${JSON.stringify(ch)}], undo: undoStack.length }))()`);
  assert.equal(after.html, before.html);
  assert.equal(after.saved, before.saved);
  assert.equal(after.undo, before.undo);
});



/* ---------- details disclosure (adr-023) ---------- */

const detailsRow = (title) => `[...document.querySelectorAll('.neo-record')].find((r) => r.querySelector('.neo-record-title')?.textContent === ${JSON.stringify(title)})`;
const detailsState = (title) => js(`(() => {
  const r = ${detailsRow(title)};
  const d = r?.querySelector('.neo-record-details');
  const m = r?.querySelector('.neo-record-meta');
  return {
    row: !!r,
    text: !!r?.querySelector('.neo-record-text'),
    details: !!d,
    label: d?.textContent || '',
    expanded: d?.getAttribute('aria-expanded'),
    meta: !!m,
    hidden: m ? !!m.hidden : null,
    folder: !!m?.querySelector('.neo-record-folder-select'),
    tag: !!m?.querySelector('.neo-record-tags'),
    profile: !!m?.querySelector('.neo-record-profiles')
  };
})()`);

test('an expanded record shows title and description and hides metadata behind Details', async () => {
  await recordsTab();
  await openRow('Flint');
  await tick(150);
  let s = await detailsState('Flint');
  assert.equal(s.row, true);
  assert.equal(s.text, true);
  assert.equal(s.details, true);
  assert.match(s.label, /Details/);
  assert.equal(s.expanded, 'false');
  assert.equal(s.meta, true);
  assert.equal(s.hidden, true);
  assert.equal(s.folder, true);
  assert.equal(s.tag, true);
  assert.equal(s.profile, true);

  await js(`(${detailsRow('Flint')})?.querySelector('.neo-record-details')?.click()`);
  await tick(150);
  s = await detailsState('Flint');
  assert.equal(s.expanded, 'true');
  assert.equal(s.hidden, false);
  assert.equal(await js(`!!(${detailsRow('Flint')})?.querySelector('.neo-record-folder-select')?.offsetParent`), true);

  await js(`(${detailsRow('Flint')})?.querySelector('.neo-record-details')?.click()`);
  await tick(150);
  s = await detailsState('Flint');
  assert.equal(s.expanded, 'false');
  assert.equal(s.hidden, true);
});

test('a record with no metadata still offers Details, and a new record starts hidden', async () => {
  await recordsTab();
  await openRow('A new record');
  await tick(100);
  let s = await detailsState('A new record');
  assert.equal(s.details, true);
  assert.equal(s.hidden, true);
  await js(`(${detailsRow('A new record')})?.querySelector('.neo-record-details')?.click()`);
  await tick(100);
  s = await detailsState('A new record');
  assert.equal(s.hidden, false);
  assert.equal(await js(`!!(${detailsRow('A new record')})?.querySelector('.neo-tag-add')`), true);
  assert.equal(await js(`!!(${detailsRow('A new record')})?.querySelector('.neo-record-profile-select')`), true);

  await click('#neo-records-add');
  await tick(100);
  await type('.neo-record-draft input', 'Details Draft');
  await key('.neo-record-draft input', 'Enter');
  await tick(350);
  s = await detailsState('Details Draft');
  assert.equal(s.row, true);
  assert.equal(s.expanded, 'false');
  assert.equal(s.hidden, true);
});


test('details are forgotten on fold, leaving Records, and reload', async () => {
  await recordsTab();
  await showDetails('Flint');
  assert.equal((await detailsState('Flint')).hidden, false);

  await js(`(${detailsRow('Flint')})?.querySelector('.neo-record-title')?.click()`);
  await tick(150);
  await openRow('Flint');
  await tick(150);
  assert.equal((await detailsState('Flint')).hidden, true, 'folding forgets the details');

  await showDetails('Flint');
  assert.equal((await detailsState('Flint')).hidden, false);
  await notesTab();
  await recordsTab();
  await openRow('Flint');
  await tick(150);
  assert.equal((await detailsState('Flint')).hidden, true, 'returning to Records forgets the details');

  await showDetails('Flint');
  assert.equal((await detailsState('Flint')).hidden, false);
  await wc.reload();
  assert.equal(await waitFor(`typeof library !== 'undefined' && !!library`), true);
  await openBook(BOOK1);
  await js(`switchTab('manuscript')`);
  await recordsTab();
  await openRow('Flint');
  await tick(150);
  assert.equal((await detailsState('Flint')).hidden, true, 'a restart forgets the details');
});

test('opening details writes no record, book, library, or device state', async () => {
  await recordsTab();
  const files = ['records.json', 'library.json'].map((name) => ({
    name, path: path.join(lib, name), text: fs.existsSync(path.join(lib, name)) ? fs.readFileSync(path.join(lib, name), 'utf8') : ''
  }));
  const book = path.join(lib, BOOK1, 'book.json');
  const bookText = fs.readFileSync(book, 'utf8');
  const before = await js(`(() => ({
    storage: JSON.stringify(Object.entries(localStorage).sort()),
    html: chapterHTML[book.chapterOrder[0]],
    saved: savedHTML[book.chapterOrder[0]],
    undo: undoStack.length,
    redo: redoStack.length
  }))()`);
  await showDetails('Flint');
  await js(`(${detailsRow('Flint')})?.querySelector('.neo-record-details')?.click()`);
  await tick(900);
  const after = await js(`(() => ({
    storage: JSON.stringify(Object.entries(localStorage).sort()),
    html: chapterHTML[book.chapterOrder[0]],
    saved: savedHTML[book.chapterOrder[0]],
    undo: undoStack.length,
    redo: redoStack.length
  }))()`);
  assert.deepEqual(after, before);
  for (const f of files) assert.equal(fs.readFileSync(f.path, 'utf8'), f.text, f.name);
  assert.equal(fs.readFileSync(book, 'utf8'), bookText, 'book.json');
});

test('the Details button works from the keyboard and its hidden controls are out of reach', async () => {
  await recordsTab();
  await openRow('Flint');
  await tick(150);
  const hidden = await js(`(() => {
    const r = ${detailsRow('Flint')};
    const d = r?.querySelector('.neo-record-details');
    const meta = r?.querySelector('.neo-record-meta');
    const controls = [...(meta?.querySelectorAll('button, input, select, [tabindex]') || [])];
    return { focusable: !!d && d.tabIndex >= 0 && !d.disabled, hidden: meta?.hidden === true, reachable: controls.some((c) => c.offsetParent !== null) };
  })()`);
  assert.equal(hidden.focusable, true);
  assert.equal(hidden.hidden, true);
  assert.equal(hidden.reachable, false);

  win.focus();
  await js(`(${detailsRow('Flint')})?.querySelector('.neo-record-details')?.focus()`);
  wc.sendInputEvent({ type: 'char', keyCode: '\r' });
  await tick(200);
  assert.equal((await detailsState('Flint')).expanded, 'true');
  assert.equal(await js(`document.activeElement?.classList.contains('neo-record-details')`), true, 'focus stays on the control');
  wc.sendInputEvent({ type: 'keyDown', keyCode: 'Space' });
  wc.sendInputEvent({ type: 'keyUp', keyCode: 'Space' });
  await tick(200);
  assert.equal((await detailsState('Flint')).expanded, 'false');
});


test('a tag search opens details, while title and description matches do not', async () => {
  await recordsTab();
  await showDetails('Flint');
  await js(`(${detailsRow('Flint')})?.querySelector('.neo-tag-add')?.click()`);
  await tick(100);
  await type('.neo-tag-input', 'FlintTag');
  await key('.neo-tag-input', 'Enter');
  await tick(600);
  assert.equal(await js(`[...(${detailsRow('Flint')})?.querySelectorAll('.neo-tag-name') || []].some((b) => b.textContent === 'FlintTag')`), true);

  await js(`(${detailsRow('Flint')})?.querySelector('.neo-record-details')?.click()`);
  await tick(100);
  await type('#neo-records-search', 'Details Draft');
  await tick(250);
  const titleMatch = await detailsState('Details Draft');
  assert.equal(titleMatch.row, true);
  if (titleMatch.meta) assert.equal(titleMatch.hidden, true, 'a title match stays folded');
  else assert.equal(titleMatch.details, false, 'a title match does not create an open details body');

  await type('#neo-records-search', 'missing leg');
  await tick(250);
  assert.equal((await detailsState('Flint')).hidden, true, 'a description match stays folded');

  await type('#neo-records-search', 'FlintTag');
  await tick(250);
  let s = await detailsState('Flint');
  assert.equal(s.hidden, false, 'a tag match opens details');
  assert.equal(await js(`[...(${detailsRow('Flint')})?.querySelectorAll('.neo-tag-name') || []].some((b) => b.textContent === 'FlintTag')`), true);

  await js(`(${detailsRow('Flint')})?.querySelector('.neo-record-details')?.click()`);
  await tick(150);
  assert.equal((await detailsState('Flint')).hidden, true);
  await type('#neo-records-search', 'FlintTag');
  await tick(250);
  assert.equal((await detailsState('Flint')).hidden, true, 'closing keeps it closed for the same query');

  await key('#neo-records-search', 'Escape');
  await tick(250);
  await type('#neo-records-search', 'FlintTag');
  await tick(250);
  s = await detailsState('Flint');
  assert.equal(s.hidden, false, 'a new query opens it again');
  await key('#neo-records-search', 'Escape');
  await tick(250);
});


/* ---------- description focus (adr-024) ---------- */

test('Enter on a new title focuses its description and opens the row', async () => {
  await recordsTab();
  const before = await js(`(() => ({ html: chapterHTML[book.chapterOrder[0]], undo: undoStack.length }))()`);
  const countBefore = await js(`[...document.querySelectorAll('.neo-record-title')].filter((b) => b.textContent === 'Enter Focus').length`);
  await click('#neo-records-add');
  await tick(100);
  await type('.neo-record-draft input', 'Enter Focus');
  await key('.neo-record-draft input', 'Enter');
  await tick(400);
  const s = await js(`(() => {
    const r = ${detailsRow('Enter Focus')};
    const text = r?.querySelector('.neo-record-text');
    const meta = r?.querySelector('.neo-record-meta');
    return {
      open: !!r?.classList.contains('open'),
      active: !!text && document.activeElement === text,
      visible: !!text && text.offsetParent !== null,
      detailsHidden: meta ? meta.hidden : null,
      count: [...document.querySelectorAll('.neo-record-title')].filter((b) => b.textContent === 'Enter Focus').length
    };
  })()`);
  assert.equal(s.open, true);
  assert.equal(s.active, true);
  assert.equal(s.visible, true);
  assert.equal(s.detailsHidden, true);
  assert.equal(s.count, 1);
  assert.equal(s.count, countBefore + 1);
  const after = await js(`(() => ({ html: chapterHTML[book.chapterOrder[0]], undo: undoStack.length }))()`);
  assert.equal(after.html, before.html);
  assert.equal(after.undo, before.undo);
  await tick(900);
  const disk = JSON.parse(fs.readFileSync(path.join(lib, 'records.json'), 'utf8'));
  assert.equal(disk.records.filter((r) => r.title === 'Enter Focus' && !r.deletedAt).length, 1);
});

test('a folder heading + focuses the description; blur saves without stealing focus', async () => {
  await recordsTab();
  await click('#neo-records-add-folder');
  await tick(100);
  await type('.neo-folder-input', 'Focus Folder');
  await key('.neo-folder-input', 'Enter');
  await tick(300);
  await js(`(() => {
    const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'Focus Folder');
    g?.querySelector('.neo-record-folder-add')?.click();
  })()`);
  await tick(100);
  await type('.neo-record-draft input', 'Folder Focus');
  await key('.neo-record-draft input', 'Enter');
  await tick(350);
  const folderFocus = await js(`(() => {
    const r = ${detailsRow('Folder Focus')};
    const text = r?.querySelector('.neo-record-text');
    return { active: !!text && document.activeElement === text, visible: !!text && text.offsetParent !== null };
  })()`);
  assert.equal(folderFocus.active, true);
  assert.equal(folderFocus.visible, true);

  await js(`(() => {
    const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'Focus Folder');
    if (g?.querySelector('.neo-record-folder-name')?.getAttribute('aria-expanded') === 'true') g.querySelector('.neo-record-folder-name').click();
    g?.querySelector('.neo-record-folder-add')?.click();
  })()`);
  await tick(150);
  await type('.neo-record-draft input', 'Folded Folder Focus');
  await key('.neo-record-draft input', 'Enter');
  await tick(400);
  const foldedFolder = await js(`(() => {
    const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'Focus Folder');
    const r = ${detailsRow('Folded Folder Focus')};
    const text = r?.querySelector('.neo-record-text');
    return { expanded: g?.querySelector('.neo-record-folder-name')?.getAttribute('aria-expanded'), active: !!text && document.activeElement === text, visible: !!text && text.offsetParent !== null };
  })()`);
  assert.equal(foldedFolder.expanded, 'true');
  assert.equal(foldedFolder.active, true);
  assert.equal(foldedFolder.visible, true);

  await js(`(() => {
    const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'Unsorted');
    if (g?.querySelector('.neo-record-folder-name')?.getAttribute('aria-expanded') === 'true') g.querySelector('.neo-record-folder-name').click();
  })()`);
  await tick(150);
  await click('#neo-records-add');
  await tick(100);
  await type('.neo-record-draft input', 'Blur Focus');
  await js(`document.getElementById('neo-records-search').focus()`);
  await tick(400);
  assert.equal(await js(`document.activeElement === document.getElementById('neo-records-search')`), true);
  assert.equal(await js(`(() => { const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'Unsorted'); return g?.querySelector('.neo-record-folder-name')?.getAttribute('aria-expanded'); })()`), 'false', 'blur does not unfold the group');
  await tick(900);
  const blurDisk = JSON.parse(fs.readFileSync(path.join(lib, 'records.json'), 'utf8'));
  assert.equal(blurDisk.records.some((r) => r.title === 'Blur Focus' && !r.deletedAt), true);
});

test('Enter unfolds a folded group so the focused description is visible', async () => {
  await recordsTab();
  await js(`(() => {
    const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'Unsorted');
    if (g?.querySelector('.neo-record-folder-name')?.getAttribute('aria-expanded') === 'true') g.querySelector('.neo-record-folder-name').click();
  })()`);
  await tick(200);
  await click('#neo-records-add');
  await tick(100);
  await type('.neo-record-draft input', 'Folded Focus');
  await key('.neo-record-draft input', 'Enter');
  await tick(400);
  const s = await js(`(() => {
    const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'Unsorted');
    const r = ${detailsRow('Folded Focus')};
    const text = r?.querySelector('.neo-record-text');
    return { expanded: g?.querySelector('.neo-record-folder-name')?.getAttribute('aria-expanded'), active: !!text && document.activeElement === text, visible: !!text && text.offsetParent !== null };
  })()`);
  assert.equal(s.expanded, 'true');
  assert.equal(s.active, true);
  assert.equal(s.visible, true);
});

test('Create Record… in a folded Unsorted focuses a visible description', async () => {
  await recordsTab();
  await js(`(() => {
    const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'Unsorted');
    if (g?.querySelector('.neo-record-folder-name')?.getAttribute('aria-expanded') === 'true') g.querySelector('.neo-record-folder-name').click();
  })()`);
  await tick(200);
  await js(`NeoRecords.openFromSelection('Phrase Focus', 'create')`);
  await tick(600);
  const s = await js(`(() => {
    const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'Unsorted');
    const r = ${detailsRow('Phrase Focus')};
    const text = r?.querySelector('.neo-record-text');
    return { expanded: g?.querySelector('.neo-record-folder-name')?.getAttribute('aria-expanded'), active: !!text && document.activeElement === text, visible: !!text && text.offsetParent !== null, details: r?.querySelector('.neo-record-meta')?.hidden };
  })()`);
  assert.equal(s.expanded, 'true');
  assert.equal(s.active, true);
  assert.equal(s.visible, true);
  assert.equal(s.details, true);
});


/* ---------- modified ordering (adr-025) ---------- */

test('a group lists records newest modified first and moves an edited record up', async () => {
  await recordsTab();
  await click('#neo-records-add-folder');
  await tick(100);
  await type('.neo-folder-input', 'Sort Folder');
  await key('.neo-folder-input', 'Enter');
  await tick(300);
  const addHere = async (title, wait = 60) => {
    await js(`(() => {
      const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'Sort Folder');
      g?.querySelector('.neo-record-folder-add')?.click();
    })()`);
    await tick(100);
    await type('.neo-record-draft input', title);
    await key('.neo-record-draft input', 'Enter');
    await tick(wait);
  };
  await addHere('Alpha Sort');
  await addHere('Mike Sort');
  await addHere('Zulu Sort');
  assert.deepEqual(await groupTitles('Sort Folder'), ['Zulu Sort', 'Mike Sort', 'Alpha Sort']);

  await showDetails('Alpha Sort');
  await js(`(${detailsRow('Alpha Sort')})?.querySelector('.neo-tag-add')?.click()`);
  await tick(100);
  await type('.neo-tag-input', 'SortTag');
  await key('.neo-tag-input', 'Enter');
  await tick(450);
  assert.deepEqual(await groupTitles('Sort Folder'), ['Alpha Sort', 'Zulu Sort', 'Mike Sort']);
});

test('a new record is on top of its group and folder headings keep their order', async () => {
  await recordsTab();
  await click('#neo-records-add-folder');
  await tick(100);
  await type('.neo-folder-input', 'A Sort Folder');
  await key('.neo-folder-input', 'Enter');
  await tick(300);
  await js(`(() => {
    const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'Sort Folder');
    g?.querySelector('.neo-record-folder-add')?.click();
  })()`);
  await tick(100);
  await type('.neo-record-draft input', 'Whatever Sort');
  await key('.neo-record-draft input', 'Enter');
  await tick(400);
  assert.deepEqual(await groupTitles('Sort Folder'), ['Whatever Sort', 'Alpha Sort', 'Zulu Sort', 'Mike Sort']);

  const headings = await js(`[...document.querySelectorAll('.neo-record-folder-name')].map((b) => b.textContent)`);
  assert.equal(headings[0], 'Unsorted');
  const folders = headings.filter((h) => h !== 'Unsorted');
  assert.deepEqual(folders, [...folders].sort((a, b) => a.localeCompare(b)));
});

test('the modified field is saved but never shown in the card', async () => {
  await recordsTab();
  await tick(900);
  const disk = JSON.parse(fs.readFileSync(path.join(lib, 'records.json'), 'utf8'));
  const rec = disk.records.find((r) => r.title === 'Alpha Sort' && !r.deletedAt);
  assert.ok(rec && typeof rec.modifiedAt === 'number' && rec.modifiedAt > 0, 'modifiedAt is stored');
  const evidence = await js(`(() => {
    const r = ${detailsRow('Alpha Sort')};
    const attrs = [...(r?.querySelectorAll('[title],[aria-label]') || [])].map((n) => [n.getAttribute('title') || '', n.getAttribute('aria-label') || '']);
    return { text: r?.innerText || '', attrs, meta: r?.querySelector('.neo-record-meta')?.innerText || '' };
  })()`);
  assert.equal(evidence.text.includes(String(rec.modifiedAt)), false, 'the number is not rendered');
  assert.equal(evidence.meta.includes('modified'), false);
  const stampPattern = /\b(?:19|20)\d{2}\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/i;
  assert.equal(stampPattern.test(evidence.text), false, 'no formatted date in the card');
  assert.equal(stampPattern.test(evidence.attrs.flat().join(' ')), false, 'no date in title or aria labels');

  const before = rec.modifiedAt;
  await js(`(${detailsRow('Alpha Sort')})?.querySelector('.neo-record-details')?.click()`);
  await tick(100);
  await type('#neo-records-search', 'Sort');
  await tick(250);
  await key('#neo-records-search', 'Escape');
  await tick(900);
  const after = JSON.parse(fs.readFileSync(path.join(lib, 'records.json'), 'utf8')).records.find((r) => r.title === 'Alpha Sort' && !r.deletedAt);
  assert.equal(after.modifiedAt, before, 'opening Details and searching do not refresh the time');
});


test('search and a profile filter keep newest-modified order', async () => {
  await recordsTab();
  await click('#neo-records-add-profile');
  await tick(100);
  await type('.neo-profile-input', 'Sort Profile');
  await key('.neo-profile-input', 'Enter');
  await tick(300);
  const addToProfile = async (title) => {
    await showDetails(title);
    await js(`(() => {
      const row = ${detailsRow(title)};
      const select = row?.querySelector('.neo-record-profile-select');
      const opt = [...(select?.options || [])].find((o) => o.textContent === 'Sort Profile');
      if (!opt) return false;
      select.value = opt.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
    await tick(350);
  };
  await addToProfile('Zulu Sort');
  await addToProfile('Alpha Sort');
  await tick(900);
  const before = JSON.parse(fs.readFileSync(path.join(lib, 'records.json'), 'utf8')).records.find((r) => r.title === 'Alpha Sort' && !r.deletedAt).modifiedAt;
  await selectProfile('Sort Profile');
  assert.deepEqual(await groupTitles('Sort Folder'), ['Alpha Sort', 'Zulu Sort']);
  await type('#neo-records-search', 'Sort');
  await tick(250);
  assert.deepEqual(await groupTitles('Sort Folder'), ['Alpha Sort', 'Zulu Sort']);
  await key('#neo-records-search', 'Escape');
  await tick(900);
  const after = JSON.parse(fs.readFileSync(path.join(lib, 'records.json'), 'utf8')).records.find((r) => r.title === 'Alpha Sort' && !r.deletedAt).modifiedAt;
  assert.equal(after, before, 'profile selection and search do not refresh the time');
  await selectProfile('All Records');
});

/* ---------- profiles (adr-022) ---------- */

const profileChip = (name) => `[...document.querySelectorAll('.neo-profile-select')].find((b) => b.textContent === ${JSON.stringify(name)})`;
const selectProfile = async (name) => {
  await js(`(${profileChip(name)})?.click()`);
  await tick(250);
};
const profilePressed = (name) => js(`(${profileChip(name)})?.getAttribute('aria-pressed') === 'true'`);
const profileNames = () => js(`[...document.querySelectorAll('.neo-profile-select')].map((b) => b.textContent)`);
const recordsInList = () => js(`[...document.querySelectorAll('.neo-record-title')].map((b) => b.textContent)`);
const recordByName = (name) => `[...document.querySelectorAll('.neo-record')].find((r) => r.querySelector('.neo-record-title')?.textContent === ${JSON.stringify(name)})`;

test('the profile bar lists All Records first, creates a profile, and filters to it', async () => {
  await recordsTab();
  assert.equal(await js(`!!document.querySelector('.neo-records-profile-bar')`), true);
  assert.equal((await profileNames())[0], 'All Records');
  assert.equal(await profilePressed('All Records'), true);
  await click('#neo-records-add-profile');
  await tick(100);
  await type('.neo-profile-input', 'Silver Series');
  await key('.neo-profile-input', 'Enter');
  await tick(350);
  assert.equal(await js(`(${profileChip('Silver Series')})?.textContent`), 'Silver Series');
  await click('#neo-records-add-profile');
  await tick(100);
  await type('.neo-profile-input', 'silver series');
  await key('.neo-profile-input', 'Enter');
  await tick(250);
  assert.match(await js(`document.querySelector('.neo-records-status-text')?.textContent || ''`), /already exists/);
  await click('#neo-records-add-profile');
  await tick(100);
  await type('.neo-profile-input', 'all records');
  await key('.neo-profile-input', 'Enter');
  await tick(250);
  assert.match(await js(`document.querySelector('.neo-records-status-text')?.textContent || ''`), /reserved/);
  assert.equal((await profileNames()).filter((n) => n === 'All Records').length, 1);
  await selectProfile('Silver Series');
  assert.equal(await profilePressed('Silver Series'), true);
  assert.match(await js(`document.querySelector('.neo-records-empty')?.textContent || ''`), /Silver Series/);
  assert.deepEqual(await recordsInList(), []);
  await click('#neo-records-add');
  await tick(100);
  await type('.neo-record-draft input', 'Profile Person');
  await key('.neo-record-draft input', 'Enter');
  await tick(350);
  assert.deepEqual(await recordsInList(), ['Profile Person']);
  assert.equal(await js(`document.activeElement?.classList.contains('neo-record-text')`), true, 'a profile-created record focuses its description');
  await click('#neo-records-add-folder');
  await tick(100);
  await type('.neo-folder-input', 'Profile Folder');
  await key('.neo-folder-input', 'Enter');
  await tick(300);
  await js(`(() => {
    const g = [...document.querySelectorAll('.neo-record-group')].find((g) => g.querySelector('.neo-record-folder-name')?.textContent === 'Profile Folder');
    g?.querySelector('.neo-record-folder-add')?.click();
  })()`);
  await tick(100);
  await type('.neo-record-draft input', 'Folder Person');
  await key('.neo-record-draft input', 'Enter');
  await tick(350);
  await showDetails('Folder Person');
  assert.equal(await js(`(${recordByName('Folder Person')})?.querySelector('.neo-record-profile-name')?.textContent`), 'Silver Series');
  await selectProfile('All Records');
  assert.equal((await recordsInList()).includes('Flint'), true);
  assert.equal((await recordsInList()).includes('Profile Person'), true);
  assert.equal((await recordsInList()).includes('Folder Person'), true);
});

test('search inside a profile ignores records of other profiles', async () => {
  await recordsTab();
  await click('#neo-records-add-profile');
  await tick(100);
  await type('.neo-profile-input', 'Other World');
  await key('.neo-profile-input', 'Enter');
  await tick(300);
  await selectProfile('Other World');
  await click('#neo-records-add');
  await tick(100);
  await type('.neo-record-draft input', 'Other Person');
  await key('.neo-record-draft input', 'Enter');
  await tick(350);
  await selectProfile('Silver Series');
  await type('#neo-records-search', 'Other Person');
  await tick(250);
  assert.deepEqual(await recordsInList(), []);
  await key('#neo-records-search', 'Escape');
  await tick(200);
  await selectProfile('All Records');
  await type('#neo-records-search', 'Other Person');
  await tick(250);
  assert.deepEqual(await recordsInList(), ['Other Person']);
  await key('#neo-records-search', 'Escape');
  await tick(200);
});

test('a profile renames in place, survives a reload, and its records stay when deleted', async () => {
  await recordsTab();
  const id = await js(`(${profileChip('Silver Series')})?.dataset.profile`);
  await js(`(${profileChip('Silver Series')})?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))`);
  await tick(150);
  await type('.neo-profile-input', 'Silver Saga');
  await key('.neo-profile-input', 'Enter');
  await tick(350);
  assert.equal(await js(`(${profileChip('Silver Saga')})?.textContent`), 'Silver Saga');
  await selectProfile('Silver Saga');
  await showDetails('Profile Person');
  assert.equal(await js(`(${recordByName('Profile Person')})?.querySelector('.neo-record-profile-name')?.textContent`), 'Silver Saga');
  await wc.reload();
  assert.equal(await waitFor(`typeof library !== 'undefined' && !!library`), true);
  await openBook(BOOK1);
  await js(`switchTab('manuscript')`);
  await recordsTab();
  assert.equal(await profilePressed('Silver Saga'), true, 'the book remembers its profile');
  await js(`(() => { const item = (${profileChip('Silver Saga')})?.closest('.neo-profile-item'); item?.querySelector('.neo-profile-minus')?.click(); })()`);
  await tick(150);
  await click('.neo-profile-confirm-delete');
  await tick(350);
  assert.equal(await profilePressed('All Records'), true);
  assert.equal((await recordsInList()).includes('Profile Person'), true);
  assert.equal(await js(`(${profileChip('Silver Saga')})?.dataset.profile`), undefined);
  assert.ok(id);
});

test('keyboard reaches profile entries and a record belongs to several profiles', async () => {
  await recordsTab();
  await js(`(${profileChip('All Records')})?.focus()`);
  await key('.neo-profile-select', 'ArrowRight');
  await tick(200);
  assert.equal(await js(`document.activeElement?.classList.contains('neo-profile-select')`), true);
  assert.equal(await profilePressed('Other World'), true);
  await js(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }))`);
  await tick(200);
  assert.equal(await profilePressed('All Records'), true);

  await click('#neo-records-add-profile');
  await tick(100);
  await type('.neo-profile-input', 'Third Earth');
  await key('.neo-profile-input', 'Enter');
  await tick(300);
  await js(`(${profileChip('Third Earth')})?.closest('.neo-profile-item')?.querySelector('.neo-profile-edit')?.click()`);
  await tick(150);
  await type('.neo-profile-input', 'Third Realm');
  await key('.neo-profile-input', 'Enter');
  await tick(350);
  assert.equal(await js(`(${profileChip('Third Realm')})?.textContent`), 'Third Realm', 'the rename control works without a double-click');

  await showDetails('Profile Person');
  const addProfile = (name) => js(`(() => {
    const row = ${recordByName('Profile Person')};
    const select = row?.querySelector('.neo-record-profile-select');
    const opt = [...(select?.options || [])].find((o) => o.textContent === ${JSON.stringify(name)});
    if (!opt) return false;
    select.value = opt.value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  assert.equal(await addProfile('Other World'), true);
  await tick(350);
  assert.equal(await addProfile('Third Realm'), true);
  await tick(350);
  assert.equal(await js(`(${recordByName('Profile Person')})?.querySelectorAll('.neo-record-profile-name').length`), 2);
  await wc.reload();
  assert.equal(await waitFor(`typeof library !== 'undefined' && !!library`), true);
  await openBook(BOOK1);
  await js(`switchTab('manuscript')`);
  await recordsTab();
  await showDetails('Profile Person');
  assert.equal(await js(`(${recordByName('Profile Person')})?.querySelectorAll('.neo-record-profile-name').length`), 2, 'both memberships survive a restart');
  await selectProfile('Other World');
  assert.equal((await recordsInList()).includes('Profile Person'), true);
  await selectProfile('All Records');
  await js(`(() => {
    const row = ${recordByName('Profile Person')};
    const chip = [...row.querySelectorAll('.neo-record-profile')].find((c) => c.querySelector('.neo-record-profile-name')?.textContent === 'Other World');
    chip?.querySelector('.neo-record-profile-remove')?.click();
  })()`);
  await tick(350);
  await selectProfile('Other World');
  assert.equal((await recordsInList()).includes('Profile Person'), false);
  await selectProfile('Third Realm');
  assert.equal((await recordsInList()).includes('Profile Person'), true);
  await selectProfile('All Records');
});

test('a new record in All Records has no profile, and each book keeps its own choice', async () => {
  await recordsTab();
  await selectProfile('All Records');
  await click('#neo-records-add');
  await tick(100);
  await type('.neo-record-draft input', 'Unfiled Person');
  await key('.neo-record-draft input', 'Enter');
  await tick(350);
  await showDetails('Unfiled Person');
  assert.equal(await js(`(${recordByName('Unfiled Person')})?.querySelectorAll('.neo-record-profile-name').length`), 0);
  await selectProfile('Other World');
  await openBook(BOOK2);
  await js(`switchTab('manuscript')`);
  await recordsTab();
  assert.equal(await profilePressed('All Records'), true, 'a first visit starts on All Records');
  await selectProfile('Other World');
  await openBook(BOOK1);
  await js(`switchTab('manuscript')`);
  await recordsTab();
  assert.equal(await profilePressed('Other World'), true);
  assert.equal(await js(`localStorage.getItem('neo-record-profiles') !== null`), true);
  const saved = fs.readFileSync(path.join(lib, 'records.json'), 'utf8');
  assert.equal(saved.includes('neo-record-profiles'), false, 'the choice is not written into the library');
});

test('Create Record… joins the selected profile and Find Record… returns to All Records', async () => {
  await recordsTab();
  await selectProfile('Other World');
  await js(`NeoRecords.openFromSelection('Lantern Keeper', 'record-create')`);
  await tick(500);
  assert.equal(await profilePressed('Other World'), true);
  assert.equal((await recordsInList()).includes('Lantern Keeper'), true);
  await showDetails('Lantern Keeper');
  assert.equal(await js(`(${recordByName('Lantern Keeper')})?.querySelector('.neo-record-profile-name')?.textContent`), 'Other World');

  await selectProfile('Other World');
  await js(`NeoRecords.openFromSelection('Lantern Keeper', 'find')`);
  await tick(500);
  assert.equal(await profilePressed('All Records'), true);
  assert.equal(await js(`document.getElementById('neo-records-search').value`), 'Lantern Keeper');
  assert.equal((await recordsInList()).includes('Lantern Keeper'), true);
  await key('#neo-records-search', 'Escape');
  await tick(200);
});

test('a profile deleted on another device falls back while Records is open', async () => {
  await recordsTab();
  await selectProfile('Other World');
  const id = await js(`(${profileChip('Other World')})?.dataset.profile`);
  const file = path.join(lib, 'records.json');
  const disk = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const p of disk.profiles || []) if (p.id === id) p.deletedAt = Date.now();
  fs.writeFileSync(file, JSON.stringify(disk, null, 2));
  await notesTab();
  await recordsTab();
  await tick(400);
  assert.equal(await profilePressed('All Records'), true);
  assert.equal((await js(`document.querySelector('.neo-records-status-text')?.textContent || ''`)).trim(), '', 'a deleted remembered profile is not an error');
});


test('a record stops at the profile cap and says why', async () => {
  const now = Date.now();
  const profiles = Array.from({ length: 51 }, (_, i) => ({
    id: `p-cap-${i}`, name: `Cap Profile ${i}`, nameAt: now, createdAt: now, deletedAt: 0
  }));
  const record = {
    id: 'r-cap', folderId: null, title: 'Cap Record', titleAt: now, body: '', bodyAt: now,
    folderAt: now, createdAt: now, tags: [],
    profiles: profiles.slice(0, 50).map((p) => ({ id: p.id, at: now, removedAt: 0 })),
    deletedAt: 0
  };
  fs.writeFileSync(path.join(lib, 'records.json'), JSON.stringify({ format: 1, folders: [], records: [record], profiles }, null, 2));
  await wc.reload();
  assert.equal(await waitFor(`typeof library !== 'undefined' && !!library`), true);
  await openBook(BOOK1);
  await js(`switchTab('manuscript')`);
  await recordsTab();
  await showDetails('Cap Record');
  assert.equal(await js(`(${recordByName('Cap Record')})?.querySelectorAll('.neo-record-profile-name').length`), 50);
  const tried = await js(`(() => {
    const row = ${recordByName('Cap Record')};
    const select = row?.querySelector('.neo-record-profile-select');
    const opt = [...(select?.options || [])].find((o) => o.textContent === 'Cap Profile 50');
    if (!opt) return false;
    select.value = opt.value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  assert.equal(tried, true);
  await tick(350);
  assert.match(await js(`document.querySelector('.neo-records-status-text')?.textContent || ''`), /50 profiles/);
  assert.equal(await js(`(${recordByName('Cap Record')})?.querySelectorAll('.neo-record-profile-name').length`), 50);
});

/* ---------- runner ---------- */

async function main() {
  await app.whenReady();
  let failed = 0;
  try {
    while (!(win = BrowserWindow.getAllWindows()[0])) await tick(50);
    wc = win.webContents;
    win.setSize(1200, 800);
    while (!(await js(`typeof library !== 'undefined' && !!library`).catch(() => false))) await tick(50);
    await tick(300);
    await openBook(BOOK1);
    await js(`window.addEventListener('error', (e) => { document.body.dataset.neoError = e.message + ' @ ' + e.filename + ':' + e.lineno; })`);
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
    app.exit(failed ? 1 : 0);
  }
}
main();
