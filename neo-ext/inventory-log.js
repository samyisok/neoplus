// NEO fork — one item's Inventory log (adr-026)
//
// The rows for the open item, including the Remove confirmation and the jump
// back to the phrase. Rendering and commands only.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoInventoryLog = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function create({ el, x, model, state, order, chapterId, chapterName, numberText, api, markChanged, render, setStatus }) {
  function logBox(item) {
    const box = el('div', 'neo-inv-log');
    box.id = 'neo-inventory-log';
    const rows = model.log(state.store, order(), chapterId() || null, item.id);
    for (const transaction of state.store.transactions) {
      if (transaction.itemId !== item.id || transaction.removedAt) continue;
      if (order().includes(transaction.chapterId)) continue;
      if (!rows.includes(transaction)) rows.push(transaction);
    }
    if (!rows.length) {
      box.appendChild(el('p', 'neo-inv-empty', x('No transactions up to this chapter.')));
      return box;
    }
    for (const transaction of rows) {
      const line = el('div', 'neo-inv-line');
      line.dataset.id = transaction.id;
      if (state.confirming === transaction.id) {
        line.append(el('span', '', x('Remove this transaction?')));
        const yes = el('button', 'neo-inv-remove-confirm', x('Remove'));
        yes.type = 'button';
        yes.addEventListener('click', () => {
          model.retireTransaction(state.store, transaction.id, Date.now());
          state.confirming = null;
          markChanged();
          render();
        });
        const no = el('button', 'neo-inv-remove-cancel', x('Cancel'));
        no.type = 'button';
        no.addEventListener('click', () => { state.confirming = null; render(); });
        line.append(yes, no);
        box.appendChild(line);
        continue;
      }
      const label = order().includes(transaction.chapterId) ? chapterName(transaction.chapterId) : x('Unplaced');
      const go = el('button', 'neo-inv-line-go', `${label}: ${numberText(transaction.amount)}`);
      go.type = 'button';
      go.disabled = !transaction.quote || !api.phraseLocatable({ chapterId: transaction.chapterId, quote: transaction.quote });
      go.addEventListener('click', () => {
        if (!api.revealPhrase || !api.revealPhrase({ chapterId: transaction.chapterId, quote: transaction.quote, paragraph: transaction.paragraph })) {
          setStatus(x('That phrase is no longer on the page.'), 'error');
        }
      });
      const remove = el('button', 'neo-inv-remove', '×');
      remove.type = 'button';
      remove.setAttribute('aria-label', x('Remove transaction'));
      remove.addEventListener('click', (event) => { event.stopPropagation(); state.confirming = transaction.id; render(); });
      line.append(go, remove);
      box.appendChild(line);
    }
    return box;
  }

    return { logBox };
  }

  return { create };
});
