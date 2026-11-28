// NEO fork — the draft record row (adr-026)
//
// One editable title, saved on Enter or blur. Rendering only.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoRecordsDraft = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function create({ el, tx }) {
    function draftRow(draft, folderId, actions) {
      const row = el('div', 'neo-record neo-record-draft');
      const input = el('input', 'neo-record-title-input');
      input.type = 'text';
      input.value = draft.title || '';
      input.placeholder = tx('Record title');
      input.setAttribute('aria-label', tx('Record title'));
      let finished = false;
      const done = (save, byEnter = false) => {
        if (finished) return;
        finished = true;
        if (save && input.value.trim()) actions.commitDraft(input.value, folderId, byEnter);
        else actions.cancelDraft();
      };
      input.addEventListener('keydown', (e) => {
        if (e.isComposing || e.keyCode === 229) return;
        if (e.key === 'Enter') { e.preventDefault(); done(true, true); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); }
      });
      input.addEventListener('blur', () => { if (!finished) done(true, false); });
      row.appendChild(input);
      queueMicrotask(() => input.focus());
      return row;
    }


    return { draftRow };
  }

  return { create };
});
