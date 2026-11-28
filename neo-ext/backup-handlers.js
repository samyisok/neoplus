// NEO fork — the backup IPC surface (adr-026)
//
// The renderer's six backup calls. Names and answers are unchanged; the policy
// and the copy live in backup-policy.js and backup-book.js.

'use strict';

const os = require('os');
const path = require('path');

function register({ ipcMain, deps, dirs, settings, shell, BrowserWindow, dialog, policy, book, t }) {
  ipcMain.handle('neo-ext:get-backup-settings', async () => {
    const lib = deps.libraryDir ? deps.libraryDir() : '';
    const defaultFolder = lib ? dirs.defaultBackupDir(lib) : '';
    let folder = defaultFolder;
    try { folder = policy.resolvedFolder(); } catch { /* default stands */ }
    return { configured: policy.configuredFolder(), folder, defaultFolder };
  });

  ipcMain.handle('neo-ext:pick-backup-folder', async (_e, current) => {
    const win = BrowserWindow.getFocusedWindow();
    const fallback = policy.resolvedFolder() || os.homedir();
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: t('Choose a folder for backups'),
      defaultPath: typeof current === 'string' && path.isAbsolute(current) ? current : fallback,
      properties: ['openDirectory', 'createDirectory']
    });
    if (canceled || !filePaths || !filePaths[0]) return null;
    return filePaths[0];
  });

  ipcMain.handle('neo-ext:check-backup-folder', (_e, folder, bookId) => policy.checkFolder(folder, bookId));

  ipcMain.handle('neo-ext:save-backup-settings', async (_e, folder, bookId) => {
    if (folder === null || folder === '') {
      try {
        settings.patchSettingsFile({
          read: deps.readSettings,
          write: deps.writeSettings,
          patch: { backupFolder: undefined }
        });
        return { ok: true, folder: policy.resolvedFolder() };
      } catch (err) {
        return { ok: false, reason: String((err && err.message) || err) };
      }
    }
    const check = await policy.checkFolder(folder, bookId, { create: true });
    if (!check.ok) return check;
    try {
      settings.patchSettingsFile({
        read: deps.readSettings,
        write: deps.writeSettings,
        patch: { backupFolder: check.folder }
      });
      return { ok: true, folder: check.folder };
    } catch (err) {
      return { ok: false, reason: String((err && err.message) || err) };
    }
  });

  ipcMain.handle('neo-ext:backup-book', (_e, bookId) => book.backupBook(bookId));

  ipcMain.handle('neo-ext:reveal-backup', (_e, folder) => {
    if (typeof folder !== 'string' || !path.isAbsolute(folder)) return false;
    if (/^[\\/]{2}/.test(folder) || folder.startsWith('\\\\?\\')) return false; // no UNC
    const dest = policy.resolvedFolder();
    if (!dest) return false;
    const rel = path.relative(dirs.realish(dest), dirs.realish(folder));
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return false;
    try { shell.showItemInFolder(folder); return true; } catch { return false; }
  });
}

module.exports = { register };
