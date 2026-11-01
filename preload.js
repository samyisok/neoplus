const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('neo', {
  platform: process.platform,
  // macOS: the system dictionary panel for the selected word (#179)
  lookUpText: () => ipcRenderer.invoke('app:lookUp'),

  readLibrary: () => ipcRenderer.invoke('library:read'),
  writeLibrary: (data) => ipcRenderer.invoke('library:write', data),

  createBook: (meta) => ipcRenderer.invoke('book:create', meta),
  duplicateBook: (bookId, title) => ipcRenderer.invoke('book:duplicate', bookId, title),
  listBooks: () => ipcRenderer.invoke('library:listBooks'),
  readBookMeta: (bookId) => ipcRenderer.invoke('book:readMeta', bookId),
  writeBookMeta: (bookId, meta, known) => ipcRenderer.invoke('book:writeMeta', bookId, meta, known),
  deleteBook: (bookId, title) => ipcRenderer.invoke('book:delete', bookId, title),

  readChapter: (bookId, chId) => ipcRenderer.invoke('chapter:read', bookId, chId),
  chapterStamps: (bookId) => ipcRenderer.invoke('chapter:stamps', bookId),
  writeChapter: (bookId, chId, html, expected) => ipcRenderer.invoke('chapter:write', bookId, chId, html, expected),
  deleteChapter: (bookId, chId) => ipcRenderer.invoke('chapter:delete', bookId, chId),

  readAux: (bookId, name) => ipcRenderer.invoke('aux:read', bookId, name),
  writeAux: (bookId, name, html, expected) => ipcRenderer.invoke('aux:write', bookId, name, html, expected),
  snapshotList: (bookId) => ipcRenderer.invoke('snapshot:list', bookId),
  snapshotRead: (bookId, name, file) => ipcRenderer.invoke('snapshot:read', bookId, name, file),
  snapshotWrite: (bookId, name, file, text) => ipcRenderer.invoke('snapshot:write', bookId, name, file, text),
  snapshotRemove: (bookId, name) => ipcRenderer.invoke('snapshot:remove', bookId, name),

  readJSON: (bookId, name, fallback) => ipcRenderer.invoke('json:read', bookId, name, fallback),
  writeJSON: (bookId, name, data) => ipcRenderer.invoke('json:write', bookId, name, data),

  exportSave: (payload) => ipcRenderer.invoke('export:save', payload),
  emailDraft: (payload) => ipcRenderer.invoke('email:draft', payload),
  logError: (msg) => ipcRenderer.invoke('log:error', msg),
  importPick: (opts) => ipcRenderer.invoke('import:pick', opts),
  libraryPath: () => ipcRenderer.invoke('library:path'),
  pickCover: () => ipcRenderer.invoke('cover:pick'),
  setCover: (bookId, srcPath) => ipcRenderer.invoke('cover:set', bookId, srcPath),
  removeCover: (bookId) => ipcRenderer.invoke('cover:remove', bookId),
  readCover: (bookId, fname) => ipcRenderer.invoke('cover:read', bookId, fname),
  paintCover: (bookId, text, options) => ipcRenderer.invoke('cover:paint', bookId, text, options),
  setSecret: (name, value) => ipcRenderer.invoke('secret:set', name, value),
  hasSecret: (name) => ipcRenderer.invoke('secret:has', name),
  importFiles: (paths) => ipcRenderer.invoke('import:files', paths),
  pathForFile: (file) => webUtils.getPathForFile(file),
  fullscreenEscape: () => ipcRenderer.invoke('fullscreen:escape'),
  fullscreenToggle: () => ipcRenderer.invoke('fullscreen:toggle'),
  checkForUpdate: () => ipcRenderer.invoke('update:check'),
  pocketLibrary: () => ipcRenderer.invoke('library:pocket'),
  usePocketLibrary: () => ipcRenderer.invoke('library:usePocket'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  spellCheckWords: (words) => ipcRenderer.invoke('spell:check', words),
  spellSuggest: (word) => ipcRenderer.invoke('spell:suggest', word),
  spellLearn: (word) => ipcRenderer.invoke('spell:learn', word),
  setSpellLanguage: (code) => ipcRenderer.invoke('spell:setLanguage', code),
  appVersion: () => ipcRenderer.invoke('app:version'),
  isPackaged: () => ipcRenderer.sendSync('app:packaged'),
  openRelease: () => ipcRenderer.invoke('update:openRelease'),

  poetryState: (on) => ipcRenderer.send('poetry:state', on),
  flushState: (on) => ipcRenderer.send('flush:state', on),
  scriptState: (st) => ipcRenderer.send('script:state', st),
  printPaperback: (job) => ipcRenderer.invoke('print:paperback', job),
  printManuscript: (job) => ipcRenderer.invoke('print:manuscript', job), // File → Export → Manuscript Format… as a PDF
  // sent (and waited for) as a script line is right-clicked, so the menu
  // that opens next can offer Page Break Here
  scriptContext: (st) => ipcRenderer.sendSync('script:context', st),
  typewriterState: (st) => ipcRenderer.send('typewriter:state', st),
  nbspMarksState: (on) => ipcRenderer.send('nbspmarks:state', on),
  pagesState: (st) => ipcRenderer.send('pages:state', st),
  pageWidthState: (v) => ipcRenderer.send('pagewidth:state', v),
  pressHold: () => ipcRenderer.sendSync('pressHold:get'),
  vimState: (on) => ipcRenderer.send('vim:state', on),
  uiZoomState: (z) => ipcRenderer.send('uizoom:state', z),
  // interface language, fetched once before the page's scripts run
  i18n: ipcRenderer.sendSync('i18n:get'),
  paper: ipcRenderer.sendSync('paper:get'), // 'Letter' or 'A4', from the computer's region
  reloadForLanguage: () => ipcRenderer.invoke('i18n:reload'),

  writingStyleState: (st) => ipcRenderer.send('style:state', st),
  featuresState: (on) => ipcRenderer.send('features:state', on),
  uiLanguages: () => ipcRenderer.invoke('i18n:languages'),
  setUiLanguage: (code) => ipcRenderer.send('i18n:set', code),
  setPressHold: (on) => ipcRenderer.send('pressHold:set', on),
  viewState: (st) => ipcRenderer.send('view:state', st),
  onMenu: (cb) => ipcRenderer.on('menu', (_e, msg) => cb(msg))
});

// NEO-EXT seam: the fork's own bridge. Inline, not a require: a sandboxed
// preload cannot load a local file, only electron's built-ins.
contextBridge.exposeInMainWorld('NeoForkNative', {
  backupBook: (bookId) => ipcRenderer.invoke('neo-ext:backup-book', bookId),
  getBackupSettings: () => ipcRenderer.invoke('neo-ext:get-backup-settings'),
  pickBackupFolder: (current) => ipcRenderer.invoke('neo-ext:pick-backup-folder', current),
  checkBackupFolder: (folder, bookId) => ipcRenderer.invoke('neo-ext:check-backup-folder', folder, bookId),
  saveBackupSettings: (folder, bookId) => ipcRenderer.invoke('neo-ext:save-backup-settings', folder, bookId),
  revealBackup: (folder) => ipcRenderer.invoke('neo-ext:reveal-backup', folder),
  recordsRead: () => ipcRenderer.invoke('neo-ext:records-read'),
  recordsWrite: (store) => ipcRenderer.invoke('neo-ext:records-write', store),
  inventoryRead: (bookId) => ipcRenderer.invoke('neo-ext:inventory-read', bookId),
  getGrammarSettings: () => ipcRenderer.invoke('neo-ext:get-grammar-settings'),
  saveGrammarSettings: (value) => ipcRenderer.invoke('neo-ext:save-grammar-settings', value),
  validateGrammarSettings: (value) => ipcRenderer.invoke('neo-ext:validate-grammar-settings', value),
  testGrammar: (value) => ipcRenderer.invoke('neo-ext:test-grammar', value),
  getRephraseSettings: () => ipcRenderer.invoke('neo-ext:get-rephrase-settings'),
  saveRephraseSettings: (value) => ipcRenderer.invoke('neo-ext:save-rephrase-settings', value),
  validateRephraseSettings: (value) => ipcRenderer.invoke('neo-ext:validate-rephrase-settings', value),
  testRephrase: (value) => ipcRenderer.invoke('neo-ext:test-rephrase', value),
  rephraseStart: () => ipcRenderer.invoke('neo-ext:rephrase-start'),
  rephraseRun: (payload) => ipcRenderer.invoke('neo-ext:rephrase-run', payload),
  rephraseEnd: (payload) => ipcRenderer.invoke('neo-ext:rephrase-end', payload),
  grammarStart: () => ipcRenderer.invoke('neo-ext:grammar-start'),
  grammarRun: (payload) => ipcRenderer.invoke('neo-ext:grammar-run', payload),
  grammarStyle: (payload) => ipcRenderer.invoke('neo-ext:grammar-style', payload),
  grammarEnd: (payload) => ipcRenderer.invoke('neo-ext:grammar-end', payload),
  inventoryWrite: (bookId, store) => ipcRenderer.invoke('neo-ext:inventory-write', bookId, store),
  inventoryUnreadable: (bookId, chapterIds) => ipcRenderer.invoke('neo-ext:inventory-unreadable', bookId, chapterIds),
  historyRead: (bookId) => ipcRenderer.invoke('neo-ext:history-read', bookId),
  historyAdd: (bookId, entry) => ipcRenderer.invoke('neo-ext:history-add', bookId, entry),
  setContextWord: (word) => ipcRenderer.sendSync('neo-ext:context-word', typeof word === 'string' ? word : ''),
  setContextPhrase: (phrase, hasTag, anchor, inventory, records, rephrase, grammar) => ipcRenderer.sendSync('neo-ext:context-phrase', { phrase: typeof phrase === 'string' ? phrase : '', hasTag: !!hasTag, inventory: !!inventory, records: records !== false, rephrase: !!rephrase, grammar: !!grammar, anchor: anchor && typeof anchor === 'object' ? anchor : null }),
  clearContextPhrase: () => ipcRenderer.sendSync('neo-ext:context-phrase', null),
  clearContextWord: () => ipcRenderer.send('neo-ext:context-word', ''),
  thesaurus: (word) => ipcRenderer.invoke('neo-ext:thesaurus', word),
  thesaurusStatus: () => ipcRenderer.invoke('neo-ext:thesaurus-status'),
  dictionary: (word) => ipcRenderer.invoke('neo-ext:dictionary', word),
  dictionaryStatus: () => ipcRenderer.invoke('neo-ext:dictionary-status')
});
