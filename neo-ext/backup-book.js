// NEO fork — one manual book backup (adr-026)
//
// The copy use-case: resolve the destination, name the folder, bring the
// shared records along, and report what a stuck file left out.

'use strict';

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');

function create({ deps, dirs, names, copyBookDir, policy, readBookTitle, log }) {
  let backupRunning = false;

  async function backupBook(bookId) {
    if (typeof bookId !== 'string' || !bookId) return { ok: false, error: 'No book to back up' };
    if (backupRunning) return { ok: false, error: 'A backup is already running' };
    backupRunning = true;
    try {
      return await backupBookNow(bookId);
    } finally {
      backupRunning = false;
    }
  }

  async function backupBookNow(bookId) {
    let dir;
    try { dir = deps.bookDir(bookId); } catch { return { ok: false, error: 'That book cannot be found' }; }
    try { if (!fs.existsSync(dir)) return { ok: false, error: 'That book cannot be found' }; } catch { return { ok: false, error: 'That book cannot be found' }; }

    const lib = policy.libraryDir();
    let dest;
    try { dest = policy.resolvedFolder(); } catch (err) { return { ok: false, error: String(err.message || err) }; }
    if (!dest) return { ok: false, error: 'The library folder is not known yet' };
    const check = dirs.validateBackupDir({ folder: dest, libraryDir: lib, ownBookDir: dir });
    if (!check.ok) return { ok: false, error: check.reason };

    try {
      dirs.ensureDir(dest);
      const meta = await readBookTitle(bookId);
      const taken = new Set(await fsp.readdir(dest));
      const folderName = names.folderName({ title: meta.title, id: meta.id, now: new Date(), taken });
      const extras = [];
      for (const name of ['records.json', 'records.json.bak']) {
        const source = path.join(lib, name);
        try { if (fs.existsSync(source)) extras.push({ src: source, name }); } catch { /* listed if it cannot be read */ }
      }
      const res = await copyBookDir({
        src: dir,
        dest,
        folderName,
        extraFiles: extras,
        isCloudOnly: (file) => (deps.isCloudOnly ? deps.isCloudOnly(file) : false),
        requestDownload: (files) => { try { deps.requestDownload && deps.requestDownload(files); } catch { /* listed as left out */ } },
        log
      });
      if (!res.ok) {
        log('backup failed: ' + res.error);
        return { ok: false, error: res.error };
      }
      return {
        ok: true,
        path: res.path,
        name: res.name,
        incomplete: res.incomplete,
        skipped: res.skipped
      };
    } catch (err) {
      log('backup failed: ' + (err && err.message));
      return { ok: false, error: String((err && err.message) || err) };
    }
  }

  return { backupBook, backupBookNow };
}

module.exports = { create };
