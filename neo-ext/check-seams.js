#!/usr/bin/env node
// NEO fork — assert every seam still exists (adr-001)
//
// Upstream files are edited in a handful of marked lines. A merge that
// rewrites one of those areas fails here, loudly, before the feature quietly
// stops working. Run: node neo-ext/check-seams.js

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

// file -> substrings that must be present. Keep in step with the seam table
// in AGENTS.md; the remaining planned seams (switchTab, counters) are added
// here when they are implemented.
const SEAMS = [
  ['index.html', ['NEO-EXT seam', 'neo-ext/boot.js', 'neo-ext/settings-render.js', 'neo-ext/settings.js', 'neo-ext/interface-size.js', 'neo-ext/api.js', 'neo-ext/thesaurus-window.js', 'neo-ext/thesaurus.js', 'neo-ext/lib/word-forms.js', 'neo-ext/lib/thesaurus-lookup.js', 'neo-ext/word-context-hooks.js', 'neo-ext/word-context.js', 'neo-ext/dictionary-window.js', 'neo-ext/dictionary.js', 'neo-ext/ai-dictionary-forms-view.js', 'neo-ext/ai-dictionary-window.js', 'neo-ext/ai-dictionary.js', 'neo-ext/lib/side-resize.js', 'neo-ext/side-resize.js', 'neo-ext/lib/record-tags.js', 'neo-ext/lib/record-profiles.js', 'neo-ext/lib/record-profile-choice.js', 'neo-ext/lib/record-details.js', 'neo-ext/records-profiles.js', 'neo-ext/lib/inventory-ledger.js', 'neo-ext/lib/inventory-anchor.js', 'neo-ext/inventory-book-text.js', 'neo-ext/inventory-state.js', 'neo-ext/inventory-reconcile.js', 'neo-ext/inventory-log.js', 'neo-ext/inventory-modal.js', 'neo-ext/lib/history-log.js', 'neo-ext/lib/records-schema.js', 'neo-ext/lib/records-order.js', 'neo-ext/lib/records-folders.js', 'neo-ext/lib/records-tag-mutations.js', 'neo-ext/lib/records-profile-mutations.js', 'neo-ext/lib/records-store.js', 'neo-ext/record-tag-highlight.js', 'neo-ext/lib/records-search.js', 'neo-ext/records-row.js', 'neo-ext/records-draft.js', 'neo-ext/records-list.js', 'neo-ext/records-view.js', 'neo-ext/records-state.js', 'neo-ext/records-actions.js', 'neo-ext/records.js', 'neo-ext/inventory.js', 'neo-ext/lib/rephrase-context.js', 'neo-ext/lib/rephrase-endpoint.js', 'neo-ext/lib/rephrase-prompt.js', 'neo-ext/lib/rephrase-check.js', 'neo-ext/lib/rephrase-reasons.js', 'neo-ext/rephrase-settings.js', 'neo-ext/grammar-settings.js', 'neo-ext/ai-dictionary-settings.js', 'neo-ext/lib/dictionary-config.js', 'neo-ext/rephrase.js', 'neo-ext/grammar.js', 'neo-ext/lib/grammar-issues.js', 'neo-ext/lib/grammar-prompt.js', 'neo-ext/lib/grammar-config.js', 'neo-ext/grammar-board.js', 'neo-ext/grammar-session.js', 'neo-ext/grammar-view.js', 'neo-ext/history-record.js', 'neo-ext/history.js']],
  ['backup-worker.js', ['NEO-EXT seam', 'records.json', "!name.endsWith('.tmp')", 'isSymbolicLink']],
  ['preload.js', ['NEO-EXT seam', "exposeInMainWorld('NeoForkNative'"]],
  ['main.js', [
    'NEO-EXT seam',
    'require(\'./neo-ext/main.js\').init({',
    '.appMenu(template, { more: true, bookOpen: bookOpenState });',
    '.backupDir(LIBRARY_DIR);',
    '.contextMenu(items, params, win);'
  ]],
  ['app/core.js', ["'uiZoom', 'uiText'", "k !== 'uiText'"]],
  ['app/editor.js', ['NeoExt.bookOpened(book)']],
  ['app/shelf.js', ['NEO-EXT seam: adr-021']],
  ['app/spellcheck.js', [
    'NeoExtApi.lookUpMenu(items, word)',
    'window.NeoExtApi) window.NeoExtApi.lookUpChoice(choice, word)'
  ]],
  ['app/menu.js', [
    'NeoExt.uiZoom(library, true) : snapZoom(library.uiZoom); /* NEO-EXT seam */',
    'NeoExt.uiText(library)'
  ]]
];

// Order matters for both menu seams: adding items after the menu is built (or
// after the Look Up popup is rendered) is the bug they exist to avoid.
function orderProblem(file, text) {
  if (file === 'main.js') {
    const seam = text.indexOf('.appMenu(template, { more: true, bookOpen: bookOpenState });');
    const built = text.indexOf('Menu.buildFromTemplate(featureTemplate(template, featuresState))');
    if (seam < 0 || built < 0) return 'ordering anchor missing: upstream moved buildMenu, re-place the appMenu seam';
    return seam < built ? null : 'appMenu seam must sit before Menu.buildFromTemplate(featureTemplate(...))';
  }
  if (file === 'index.html') {
    const boot = text.indexOf('neo-ext/boot.js');
    const settings = text.indexOf('neo-ext/settings.js');
    const size = text.indexOf('neo-ext/interface-size.js');
    const rephrase = text.indexOf('neo-ext/rephrase.js');
    if (boot < 0 || settings < 0 || size < 0 || rephrase < 0) return 'index.html is missing a fork script: boot, settings, interface-size, or rephrase';
    if (boot < settings || boot < size) return 'boot.js must load after settings.js and interface-size.js';
    if (boot > rephrase) return 'boot.js must load before the feature modules it wires (rephrase and later)';
    const context = text.indexOf('neo-ext/lib/rephrase-context.js');
    const reasons = text.indexOf('neo-ext/lib/rephrase-reasons.js');
    const ai = text.indexOf('neo-ext/ai-dictionary.js');
    const aiWindow = text.indexOf('neo-ext/ai-dictionary-window.js');
    if (ai >= 0 && (context < 0 || reasons < 0 || ai < context || ai < reasons)) {
      return 'ai-dictionary.js must load after rephrase-context.js and rephrase-reasons.js';
    }
    const aiForms = text.indexOf('neo-ext/ai-dictionary-forms-view.js');
    if (aiForms >= 0 && aiWindow >= 0 && aiForms > aiWindow) {
      return 'ai-dictionary-forms-view.js must load before ai-dictionary-window.js';
    }
    if (aiWindow >= 0 && reasons >= 0 && aiWindow < reasons) {
      return 'ai-dictionary-window.js must load after rephrase-reasons.js';
    }
    const config = text.indexOf('neo-ext/lib/dictionary-config.js');
    const aiSettings = text.indexOf('neo-ext/ai-dictionary-settings.js');
    if (aiSettings >= 0 && (reasons < 0 || config < 0 || aiSettings < reasons || aiSettings < config)) {
      return 'ai-dictionary-settings.js must load after rephrase-reasons.js and dictionary-config.js';
    }
    const profileRules = text.indexOf('neo-ext/lib/record-profiles.js');
    const recordsSchema = text.indexOf('neo-ext/lib/records-schema.js');
    const recordsOrder = text.indexOf('neo-ext/lib/records-order.js');
    const recordsFolders = text.indexOf('neo-ext/lib/records-folders.js');
    const tagMutations = text.indexOf('neo-ext/lib/records-tag-mutations.js');
    const profileMutations = text.indexOf('neo-ext/lib/records-profile-mutations.js');
    const recordStore = text.indexOf('neo-ext/lib/records-store.js');
    const profileBar = text.indexOf('neo-ext/records-profiles.js');
    const recordDetails = text.indexOf('neo-ext/lib/record-details.js');
    const recordsList = text.indexOf('neo-ext/records-list.js');
    if (profileRules < 0 || recordsSchema < 0 || recordsOrder < 0 || recordsFolders < 0 || tagMutations < 0 || profileMutations < 0 || recordStore < 0 || profileBar < 0 || recordDetails < 0 || recordsList < 0) {
      return 'record profiles scripts are missing from index.html';
    }
    if (profileRules > recordStore || recordsSchema > recordStore || recordsOrder > recordStore || recordsFolders > recordStore || tagMutations > recordStore || profileMutations > recordStore || recordStore > profileBar) {
      return 'record-profiles.js, records-order.js, and records-folders.js must load before records-store.js, and records-store.js before records-profiles.js';
    }
    if (recordDetails > recordsList) return 'record-details.js must load before records-list.js';
    return null;
  }
  if (file === 'app/spellcheck.js') {
    const add = text.indexOf('NeoExtApi.lookUpMenu(items, word)');
    const menu = text.indexOf('popMenu(e.clientX, e.clientY, items)');
    if (add < 0 || menu < 0) return 'ordering anchor missing: upstream moved the Look Up popup, re-place the seam';
    return add < menu ? null : 'lookUpMenu seam must sit before the Look Up popMenu call';
  }
  return null;
}

let missing = 0;
for (const [file, anchors] of SEAMS) {
  let text = '';
  try {
    text = fs.readFileSync(path.join(ROOT, file), 'utf8');
  } catch (err) {
    console.error(`MISSING FILE ${file}: ${err.message}`);
    missing++;
    continue;
  }
  for (const anchor of anchors) {
    if (!text.includes(anchor)) {
      console.error(`MISSING SEAM ${file}: ${anchor}`);
      missing++;
    }
  }
  const order = orderProblem(file, text);
  if (order) {
    console.error(`SEAM OUT OF ORDER ${file}: ${order}`);
    missing++;
  }
}

// The rephrase page scripts must load in dependency order.
try {
  const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const ordered = [
    'neo-ext/lib/rephrase-context.js',
    'neo-ext/lib/rephrase-endpoint.js',
    'neo-ext/lib/rephrase-prompt.js',
    'neo-ext/lib/rephrase-check.js',
    'neo-ext/lib/rephrase-reasons.js',
    'neo-ext/rephrase-settings.js',
    'neo-ext/rephrase.js'
  ];
  for (let i = 1; i < ordered.length; i += 1) {
    const prior = page.indexOf(ordered[i - 1]);
    const here = page.indexOf(ordered[i]);
    if (prior < 0 || here < 0 || here <= prior) {
      console.error(`SCRIPT ORDER index.html: ${ordered[i]} must load after ${ordered[i - 1]}`);
      missing++;
    }
  }
} catch (err) {
  console.error('SCRIPT ORDER index.html: could not be checked: ' + (err && err.message));
  missing++;
}

// The grammar page scripts must load in dependency order.
try {
  const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const ordered = [
    'neo-ext/lib/grammar-issues.js',
    'neo-ext/lib/grammar-prompt.js',
    'neo-ext/grammar-board.js',
    'neo-ext/grammar-session.js',
    'neo-ext/grammar-view.js',
    'neo-ext/grammar.js'
  ];
  for (let i = 1; i < ordered.length; i += 1) {
    const prior = page.indexOf(ordered[i - 1]);
    const here = page.indexOf(ordered[i]);
    if (prior < 0 || here < 0 || here <= prior) {
      console.error(`SCRIPT ORDER index.html: ${ordered[i]} must load after ${ordered[i - 1]}`);
      missing++;
    }
  }
} catch (err) {
  console.error('SCRIPT ORDER index.html: could not be checked: ' + (err && err.message));
  missing++;
}

// The history view renders what the pure log rules produce.
try {
  const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const prior = page.indexOf('neo-ext/lib/history-log.js');
  const here = page.indexOf('neo-ext/history.js');
  if (prior < 0 || here < 0 || here <= prior) {
    console.error('SCRIPT ORDER index.html: neo-ext/history.js must load after neo-ext/lib/history-log.js');
    missing++;
  }
} catch (err) {
  console.error('SCRIPT ORDER index.html: could not be checked: ' + (err && err.message));
  missing++;
}

if (missing) {
  console.error(`\n${missing} seam(s) missing — upstream moved something. Fix the seam (see AGENTS.md) before shipping.`);
  process.exit(1);
}
console.log('All neo-ext seams are in place.');
