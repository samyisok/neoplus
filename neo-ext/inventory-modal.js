// NEO fork — the Inventory transaction dialog (adr-026)
//
// Owns the modal's state, focus, errors, and Save. The pane keeps the view and
// the ledger persistence.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoInventoryModal = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function create(ctx) {
    const { state, model, el, x, modalHost, canRecord, load, openBookId, order, chapterId, numberText, markChanged, render, setStatus, DEFAULT_CATEGORY } = ctx;

  // ── the modal ────────────────────────────────────────────────────────────

  async function openFromSelection(phrase, anchor) {
    if (!phrase) return false;
    if (!canRecord()) return false;
    if (!document.getElementById('neo-inventory-view')) return false;
    if (document.querySelector('.modal-backdrop:not([hidden])')) return false;
    if (anchor && anchor.quote && anchor.quote.length > model.MAX_QUOTE) return false;
    if (!state.loaded || state.book !== openBookId()) {
      const ready = await load();
      if (!ready) {
        setStatus(x('Inventory could not be read. The ledger has been left untouched.'), 'error');
        return false;
      }
    }
    modalReturn = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    state.modal = {
      phrase: String(phrase).slice(0, model.MAX_QUOTE),
      anchor: anchor || null,
      query: '',
      itemId: '',
      name: '',
      category: DEFAULT_CATEGORY,
      amount: '',
      newItem: false,
      focusSearch: true,
      focusSelector: '',
      scrollTop: 0,
      error: ''
    };
    renderModal();
    return true;
  }

  let modalReturn = null;

  function closeModal() {
    state.modal = null;
    modalHost.hidden = true;
    modalHost.innerHTML = '';
    try {
      if (modalReturn && modalReturn.isConnected && typeof modalReturn.focus === 'function') modalReturn.focus({ preventScroll: true });
      else document.querySelector('#neo-side-tabs [data-view="inventory"]')?.focus({ preventScroll: true });
    } catch { /* the page moved */ }
    modalReturn = null;
  }

  function failModal(text, field) {
    const modal = state.modal;
    if (!modal) return;
    const list = document.querySelector('.neo-inv-items');
    if (list) modal.scrollTop = list.scrollTop;
    modal.error = text;
    modal.focusSelector = field || '.neo-inv-save';
    renderModal();
  }

  // One projection of the message; every handler clears or sets it here.
  let errorNode = null;
  let errorAnchor = null;

  function showError(text) {
    const modal = state.modal;
    if (!modal) return;
    modal.error = text;
    if (!errorNode && errorAnchor) {
      errorNode = el('p', 'neo-inv-error');
      errorNode.setAttribute('role', 'alert');
      errorAnchor.parentNode?.insertBefore(errorNode, errorAnchor);
    }
    if (errorNode) errorNode.textContent = text;
  }

  function clearError() {
    const modal = state.modal;
    if (modal) modal.error = '';
    if (errorNode) { errorNode.remove(); errorNode = null; }
  }

  function renderModal() {
    const modal = state.modal;
    if (!modal) { modalHost.hidden = true; return; }
    modalHost.hidden = false;
    modalHost.innerHTML = '';
    const card = el('div', 'modal neo-inv-modal');
    card.setAttribute('role', 'document');
    const heading = el('h2', 'neo-inv-title', x('Inventory'));
    heading.id = 'neo-inv-modal-title';
    card.append(heading, el('p', 'neo-inv-quote', modal.phrase));

    const search = el('input', 'neo-inv-search');
    search.type = 'search';
    search.placeholder = x('Find an item');
    search.setAttribute('aria-label', x('Find an item'));
    search.value = modal.query;
    card.appendChild(search);

    const list = el('div', 'neo-inv-items');
    const sums = new Map(model.balances(state.store, order(), chapterId() || null).map((row) => [row.itemId, row.amount]));

    function fillItems() {
      list.innerHTML = '';
      const all = model.activeItems(state.store);
      const picked = modal.itemId ? all.find((item) => item.id === modal.itemId) : null;
      const matching = all.filter((item) => !modal.query || item.name.toLowerCase().includes(modal.query.toLowerCase()));
      // A picked item stays visible even when the query excludes it: Save must
      // record what the writer can see.
      const items = picked && !matching.includes(picked) ? [picked, ...matching] : matching;
      for (const item of items) {
        const pick = el('button', 'neo-inv-pick' + (modal.itemId === item.id ? ' is-picked' : ''));
        pick.type = 'button';
        pick.dataset.id = item.id;
        pick.textContent = `${item.name} — ${numberText(sums.get(item.id) || 0)}`;
        pick.addEventListener('click', () => {
          modal.itemId = item.id;
          modal.focusSearch = false;
          clearError();
          for (const other of list.querySelectorAll('.neo-inv-pick')) other.classList.toggle('is-picked', other === pick);
          pick.focus({ preventScroll: true });
        });
        list.appendChild(pick);
      }
      if (!items.length) list.appendChild(el('p', 'neo-inv-empty', x('No items yet.')));
    }

    fillItems();
    search.addEventListener('input', () => { modal.query = search.value; clearError(); fillItems(); list.scrollTop = 0; });
    card.appendChild(list);

    const toggle = el('button', 'neo-inv-new-toggle', `${modal.newItem ? '−' : '+'} ${x('New item')}`);
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', modal.newItem ? 'true' : 'false');
    toggle.addEventListener('click', () => {
      modal.scrollTop = list.scrollTop;
      modal.newItem = !modal.newItem;
      modal.error = '';
      if (modal.newItem) modal.itemId = '';
      modal.focusSelector = modal.newItem ? '.neo-inv-name-input' : '.neo-inv-new-toggle';
      renderModal();
    });
    card.appendChild(toggle);

    if (modal.newItem) {
      const newBox = el('div', 'neo-inv-new');
      const name = el('input', 'neo-inv-name-input');
      name.type = 'text';
      name.placeholder = x('Name');
      name.setAttribute('aria-label', x('Name'));
      name.value = modal.name;
      name.addEventListener('input', () => {
        modal.name = name.value;
        modal.itemId = '';
        for (const other of list.querySelectorAll('.neo-inv-pick')) other.classList.remove('is-picked');
        clearError();
      });
      const category = el('input', 'neo-inv-category-input');
      category.type = 'text';
      category.placeholder = x('Category');
      category.setAttribute('aria-label', x('Category'));
      category.value = modal.category;
      category.addEventListener('input', () => { modal.category = category.value; clearError(); });
      newBox.append(name, category);
      card.appendChild(newBox);
    }

    const amountRow = el('label', 'neo-inv-amount-row');
    amountRow.append(el('span', 'neo-inv-amount-label', x('Amount')));
    const amount = el('input', 'neo-inv-amount-input');
    amount.type = 'text';
    amount.inputMode = 'numeric';
    amount.autocomplete = 'off';
    amount.placeholder = x('+200 or -50');
    amount.value = modal.amount;
    amountRow.appendChild(amount);
    card.appendChild(amountRow);

    const actions = el('div', 'neo-inv-actions');
    const cancel = el('button', 'neo-inv-cancel', x('Cancel'));
    cancel.type = 'button';
    cancel.addEventListener('click', closeModal);
    const save = el('button', 'neo-inv-save', x('Save'));
    save.type = 'button';
    save.addEventListener('click', saveModal);
    actions.append(cancel, save);
    card.appendChild(actions);

    errorNode = null;
    errorAnchor = actions;
    if (modal.error) {
      errorNode = el('p', 'neo-inv-error', modal.error);
      errorNode.setAttribute('role', 'alert');
      card.insertBefore(errorNode, actions);
    }
    amount.addEventListener('input', () => {
      const caret = amount.selectionStart;
      const clean = model.parseAmountInput(amount.value);
      if (!clean.ok) {
        amount.value = modal.amount;
        try { amount.setSelectionRange(caret, caret); } catch { /* field moved */ }
        showError(clean.reason === 'sign' ? x('A number has one sign, at the start.') : x('Use whole numbers only.'));
        return;
      }
      if (amount.value !== clean.value) amount.value = clean.value;
      modal.amount = clean.value;
      clearError();
    });

    card.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const focusable = [...card.querySelectorAll('button, input')].filter((node) => !node.disabled && node.tabIndex !== -1);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    modalHost.appendChild(card);
    list.scrollTop = modal.scrollTop || 0;
    const focusSelector = modal.focusSelector;
    modal.focusSelector = '';
    if (focusSelector) setTimeout(() => card.querySelector(focusSelector)?.focus({ preventScroll: true }), 0);
    else if (modal.focusSearch) {
      modal.focusSearch = false;
      setTimeout(() => search.focus({ preventScroll: true }), 0);
    }
  }

  function saveModal() {
    const modal = state.modal;
    if (!modal) return;
    if (!state.loaded || state.readOnly) {
      failModal(x('Inventory could not be read. The ledger has been left untouched.'));
      return;
    }
    if (state.book !== openBookId()) {
      failModal(x('The book changed. Nothing was saved.'));
      return;
    }
    const chapter = modal.anchor && modal.anchor.chapterId ? modal.anchor.chapterId : chapterId();
    if (!chapter || !order().includes(chapter)) {
      failModal(x('That chapter is no longer in the book. Nothing was saved.'));
      return;
    }
    const parsed = model.parseAmount(modal.amount);
    if (!parsed.ok) {
      failModal(parsed.reason === 'blank' ? x('Enter an amount.')
        : parsed.reason === 'range' ? x('That amount is too large.')
          : x('Enter a number for the amount.'), '.neo-inv-amount-input');
      return;
    }
    const amount = parsed.amount;
    const next = JSON.parse(JSON.stringify(state.store));
    let itemId = modal.itemId;
    if (!itemId && !modal.newItem) {
      modal.newItem = true;
      failModal(x('Pick an item or name a new one.'), '.neo-inv-name-input');
      return;
    }
    if (!itemId) {
      const created = model.addItem(next, modal.name, modal.category, Date.now());
      if (!created.ok) { failModal(x('An item needs a name.'), '.neo-inv-name-input'); return; }
      itemId = created.item.id;
    }
    const added = model.addTransaction(next, {
      itemId,
      chapterId: chapter,
      sectionId: modal.anchor ? modal.anchor.sectionId : '',
      paragraph: modal.anchor ? modal.anchor.paragraph : 0,
      quote: modal.phrase,
      hash: modal.anchor ? modal.anchor.hash : '',
      amount
    }, Date.now());
    if (!added.ok) { failModal(x('That transaction could not be saved.')); return; }
    state.store = next;
    state.item = itemId;
    markChanged();
    closeModal();
    render();
  }

    return { openFromSelection, closeModal, failModal, showError, clearError, renderModal, saveModal };
  }

  return { create };
});
