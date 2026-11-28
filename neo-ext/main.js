// NEO fork — backup and settings, main process (adr-001)
//
// Registered through one seam in main.js's startup. Everything the renderer
// can ask for is named here; no path ever arrives from the window, only a book
// id, which is resolved through the core's own libName()/bookDir().

'use strict';

const fs = require('fs');

const names = require('./lib/backup-name.js');
const dirs = require('./lib/backup-dir.js');
const settings = require('./lib/settings-merge.js');
const { copyBookDir } = require('./lib/copy-book.js');
const policyFactory = require('./backup-policy.js');
const bookFactory = require('./backup-book.js');
const handlers = require('./backup-ipc.js');
const bookMeta = require('./lib/book-meta.js');
const menuRegistry = require('./lib/menu-registry.js').create();
const contextWord = require('./word-context-main.js');
const { t } = require('../i18n.js');

let deps = null;
let backupApi = null;

// The core reader turns a corrupt settings.json into {}, which cannot be told apart
// from a fresh install. Reading the file itself answers the real question, so a
// feature that writes settings can refuse to replace a lost file with its own block.
function settingsBroken() {
  try {
    const { app } = require('electron');
    const target = require('path').join(app.getPath('userData'), 'settings.json');
    const text = fs.readFileSync(target, 'utf8');
    if (!text.trim()) return true;
    JSON.parse(text);
    return false;
  } catch (err) {
    return !!(err && err.code !== 'ENOENT');
  }
}

function log(msg) {
  try { deps && deps.logError && deps.logError('neo-ext', new Error(String(msg))); } catch { /* logging is a nicety */ }
}

function init(injected) {
  deps = injected;
  if (!deps || !deps.ipcMain) return;
  const { ipcMain, dialog, shell, BrowserWindow } = deps;

  const policy = policyFactory.create({ deps, dirs, settings, log });
  const readBookTitle = bookMeta.create({
    bookDir: (id) => deps.bookDir(id),
    cloudOnlyAmong: (files) => deps.cloudOnlyAmong(files),
    requestDownload: (files) => deps.requestDownload(files)
  });
  const book = bookFactory.create({ deps, dirs, names, copyBookDir, policy, readBookTitle, log });
  backupApi = { policy, book };

  // the renderer stores the word in this same turn; the menu is built below
  try { contextWord.init({ ipcMain, logError: deps.logError }); } catch (err) { log('word context init: ' + (err && err.message)); }

  try {
    require('./records-main.js').init({
      ipcMain,
      libraryDir: deps.libraryDir,
      libName: deps.libName,
      whenLocal: deps.whenLocal,
      isCloudOnly: deps.isCloudOnly,
      requestDownload: deps.requestDownload,
      writeFileDurable: deps.writeFileDurable,
      logError: deps.logError
    });
  } catch (err) { log('records init: ' + (err && err.message)); }

  try {
    require('./inventory-main.js').init({
      bookDir: deps.bookDir,
      libName: deps.libName,
      whenLocal: deps.whenLocal,
      isCloudOnly: deps.isCloudOnly,
      cloudOnlyAmong: deps.cloudOnlyAmong,
      requestDownload: deps.requestDownload,
      writeFileDurable: deps.writeFileDurable,
      logError: deps.logError
    }, ipcMain);
  } catch (err) { log('inventory init: ' + (err && err.message)); }

  try {
    require('./history-main.js').init({
      bookDir: deps.bookDir,
      libName: deps.libName,
      whenLocal: deps.whenLocal,
      isCloudOnly: deps.isCloudOnly,
      cloudOnlyAmong: deps.cloudOnlyAmong,
      writeFileDurable: deps.writeFileDurable,
      logError: deps.logError
    }, ipcMain);
  } catch (err) { log('history init: ' + (err && err.message)); }

  try {
    require('./rephrase-main.js').init({
      readSettings: deps.readSettings,
      writeSettings: deps.writeSettings,
      readSecret: deps.readSecret,
      logError: deps.logError,
      settingsBroken
    }, ipcMain);
  } catch (err) { log('rephrase init: ' + (err && err.message)); }

  try {
    require('./grammar-main.js').init({
      readSettings: deps.readSettings,
      writeSettings: deps.writeSettings,
      readSecret: deps.readSecret,
      logError: deps.logError,
      settingsBroken
    }, ipcMain);
  } catch (err) { log('grammar init: ' + (err && err.message)); }

  let aiDictionaryReady = false;
  try {
    require('./ai-dictionary-main.js').init({
      readSettings: deps.readSettings,
      writeSettings: deps.writeSettings,
      readSecret: deps.readSecret,
      logError: deps.logError,
      settingsBroken
    }, ipcMain);
    aiDictionaryReady = true;
  } catch (err) { log('ai dictionary init: ' + (err && err.message)); }

  // each lexical feature owns its data, cache, and menu item; this file only
  // hands it the process objects and its place in the menu
  menuRegistry.clear();
  try {
    const dictionary = require('./dictionary-main.js');
    dictionary.init({ ipcMain, logError: deps.logError });
    menuRegistry.register({ id: 'dictionary', order: 10, menuItem: dictionary.menuItem });
  } catch (err) { log('dictionary init: ' + (err && err.message)); }
  if (aiDictionaryReady) {
    try {
      const aiDictionary = require('./ai-dictionary-main.js');
      menuRegistry.register({ id: 'ai-dictionary', order: 15, menuItem: aiDictionary.menuItem });
    } catch (err) { log('ai dictionary menu: ' + (err && err.message)); }
  }
  try {
    const thesaurus = require('./thesaurus-main.js');
    thesaurus.init({ ipcMain, logError: deps.logError });
    menuRegistry.register({ id: 'thesaurus', order: 20, menuItem: thesaurus.menuItem });
  } catch (err) { log('thesaurus init: ' + (err && err.message)); }
  handlers.register({ ipcMain, deps, dirs, settings, shell, BrowserWindow, dialog, policy, book, t });
}

// Seam 5: the native context menu is built in the main process, so the fork's
// items have to be added here, in the same turn the renderer stored the word.
// The registry decides order and availability; one separator follows the pair.
function contextMenu(items, params, win) {
  if (!Array.isArray(items)) return;
  try {
    const word = contextWord.take(win);
    const phrase = contextWord.takePhrase(win);
    const present = word ? menuRegistry.items(word) : [];
    const record = phrase ? require('./lib/record-tags-main.js').menuItem(phrase, t) : null;
    const inventory = phrase ? require('./inventory-main.js').menuItem({ phrase: phrase.phrase, inventory: phrase.inventory }, t) : null;
    const rephrase = phrase ? require('./rephrase-main.js').menuItem(phrase, t) : null;
    const grammar = phrase ? require('./grammar-main.js').menuItem(phrase, t) : null;
    if (!present.length && !record && !inventory && !rephrase && !grammar) return;
    const choose = (item) => () => {
      try {
        const msg = { type: 'neo-ext', action: item.action };
        if (item.word !== undefined) msg.word = item.word;
        if (item.phrase !== undefined) msg.phrase = item.phrase;
        if (item.anchor !== undefined) msg.anchor = item.anchor;
        win.webContents.send('menu', msg);
      } catch { /* window closed */ }
    };
    const extras = [];
    if (record) extras.push({ label: record.label, click: choose(record) });
    if (inventory) extras.push({ label: inventory.label, click: choose({ ...inventory, anchor: phrase.anchor }) });
    if (rephrase) extras.push({ label: rephrase.label, click: choose(rephrase) });
    if (grammar) extras.push({ label: grammar.label, click: choose(grammar) });
    extras.push(...present.map((item) => ({ label: item.label, click: choose(item) })));
    items.unshift(...extras, { type: 'separator' });
  } catch (err) { log('context menu: ' + (err && err.message)); }
}

// Called from the File-menu seam, before the template is turned into a menu.
function appMenu(template, opts) {
  try {
    if (!Array.isArray(template)) return;
    // macOS puts the app menu first, so find File by its label (the same t()
    // core used to build it)
    const file = template.find((m) => m && m.label === t('File') && Array.isArray(m.submenu));
    if (!file) return;
    const backupItem = { id: 'neo-ext-backup', label: t('Backup Book…'), enabled: !!(opts && opts.bookOpen), click: () => send('backup-book') };
    const settingsItem = { id: 'neo-ext-settings', label: t('Settings…'), click: () => send('settings') };
    // a rebuilt menu starts from a fresh template, but guard against doubles
    file.submenu = file.submenu.filter((it) => !(it && (it.id === 'neo-ext-backup' || it.id === 'neo-ext-settings' || it.id === 'neo-ext-sep')));
    // keep Quit/Close last and Settings above it, where a writer looks for it
    let cut = file.submenu.length;
    const last = file.submenu[cut - 1];
    if (last && (last.role === 'quit' || last.role === 'close')) cut--;
    const before = file.submenu[cut - 1];
    const needsRule = !(before && before.type === 'separator');
    file.submenu.splice(cut, 0, ...(needsRule ? [{ type: 'separator', id: 'neo-ext-sep' }] : []), backupItem, settingsItem);
    if (!needsRule) {
      // the existing rule now sits above our items; mark it so a rebuild can drop it too
      file.submenu[cut - 1].id = 'neo-ext-sep';
    }
  } catch (err) {
    log('menu: ' + (err && err.message));
  }
}

function send(action) {
  try {
    const win = deps && deps.BrowserWindow
      ? (deps.BrowserWindow.getFocusedWindow() || deps.BrowserWindow.getAllWindows()[0])
      : null;
    if (win) win.webContents.send('menu', { type: 'neo-ext', action });
  } catch (err) {
    log('menu send: ' + (err && err.message));
  }
}

// The exports older callers still use: the daily-backup seam asks for the
// folder, the renderer tests ask for the copy. They delegate to the modules
// built in init().
function backupDir(lib) {
  return backupApi && backupApi.policy ? backupApi.policy.backupDir(lib) : (lib ? dirs.defaultBackupDir(lib) : '');
}

function backupBook(bookId) {
  return backupApi && backupApi.book
    ? backupApi.book.backupBook(bookId)
    : Promise.resolve({ ok: false, error: 'Backup is not available yet' });
}

function checkFolder(folder, bookId, options) {
  return backupApi && backupApi.policy
    ? backupApi.policy.checkFolder(folder, bookId, options)
    : Promise.resolve({ ok: false, reason: 'Backup is not available yet' });
}

function resolvedFolder() {
  return backupApi && backupApi.policy ? backupApi.policy.resolvedFolder() : '';
}

module.exports = { init, appMenu, contextMenu, menuRegistry, backupDir, backupBook, checkFolder, resolvedFolder };
