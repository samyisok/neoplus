// NEO fork — where a backup may go (adr-026)
//
// Destination admissibility, the fallback to the default folder, and the
// write probe. The copy itself lives in backup-book.js.

'use strict';

const fs = require('fs');
const path = require('path');

function create({ deps, dirs, settings, log }) {
  function libraryDir() {
    try { return deps && deps.libraryDir ? deps.libraryDir() : ''; } catch { return ''; }
  }

  function configuredFolder() {
    const read = (deps && deps.readSettings) || (() => ({}));
    return settings.readSettingsSafe(read).backupFolder || '';
  }

  function resolvedFolder() {
    const lib = libraryDir();
    if (!lib) return '';
    return dirs.resolveBackupDir({ libraryDir: lib, configured: configuredFolder() });
  }

  // Called by the daily-backup seam; a bad configured path falls back to the
  // default so the automatic backup never silently stops happening.
  function backupDir(lib) {
    const root = lib || libraryDir();
    try {
      const chosen = dirs.resolveBackupDir({ libraryDir: root, configured: configuredFolder() });
      const check = dirs.validateBackupDir({ folder: chosen, libraryDir: root });
      if (!check.ok) {
        log('backup folder refused: ' + check.reason);
        return dirs.defaultBackupDir(root);
      }
      return chosen;
    } catch (err) {
      log('backup folder: ' + (err && err.message));
      return dirs.defaultBackupDir(root);
    }
  }

  function probe(folder) {
    dirs.ensureDir(folder);
    const file = path.join(folder, `.neo-ext-write-check-${process.pid}`);
    fs.writeFileSync(file, 'ok');
    fs.unlinkSync(file);
  }

  async function checkFolder(folder, bookId, { create = false } = {}) {
    if (typeof folder !== 'string' || !folder.trim()) return { ok: false, reason: 'Choose a folder for backups' };
    const lib = libraryDir();
    let own = '';
    if (bookId) { try { own = deps.bookDir(bookId); } catch { own = ''; } }
    const check = dirs.validateBackupDir({ folder, libraryDir: lib, ownBookDir: own });
    if (!check.ok) return { ok: false, reason: check.reason };
    try {
      // a check never creates anything; only a save (or the backup itself) does
      if (create) dirs.ensureDir(check.folder);
      if (fs.existsSync(check.folder)) probe(check.folder);
      return { ok: true, folder: check.folder };
    } catch (err) {
      return { ok: false, reason: `NEO cannot write there (${(err && err.code) || 'error'})` };
    }
  }

  return { libraryDir, configuredFolder, resolvedFolder, backupDir, checkFolder };
}

module.exports = { create };
