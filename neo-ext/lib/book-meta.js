// NEO fork — a book's title for a backup (adr-026)
//
// One fork-owned reader. A book.json still in iCloud must not hold the main
// process: ask, wait a little, then fall back to the id as the name.

'use strict';

const path = require('path');
const fsp = require('fs').promises;

function create({ bookDir, cloudOnlyAmong, requestDownload, readFile }) {
  const read = readFile || ((file) => fsp.readFile(file, 'utf8'));
  const awayNow = (file) => {
    try { return cloudOnlyAmong ? cloudOnlyAmong([file]) : new Set(); } catch { return new Set(); }
  };

  return async function readBookTitle(fileBookId) {
    const file = path.join(bookDir(fileBookId), 'book.json');
    try {
      let away = awayNow(file);
      if (away.size) {
        try { requestDownload && requestDownload(away); } catch { /* the wait below decides */ }
        const until = Date.now() + 4000;
        while (Date.now() < until) {
          await new Promise((resolve) => setTimeout(resolve, 300));
          away = awayNow(file);
          if (!away.size) break;
        }
        if (away.size) return { title: '', id: fileBookId };
      }
      const raw = await read(file);
      const meta = JSON.parse(raw);
      return { title: meta.title || '', id: meta.id || fileBookId };
    } catch {
      return { title: '', id: fileBookId };
    }
  };
}

module.exports = { create };
