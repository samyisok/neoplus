// NEO fork — the records pane's focus helpers (adr-026)
//
// Owns where the caret goes after a row is created, a detail toggles, or a
// profile changes. The row markup itself stays in records-list.js.

'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NeoRecordsView = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function escapeId(id) {
    const text = String(id);
    if (typeof CSS !== 'undefined' && CSS && typeof CSS.escape === 'function') return CSS.escape(text);
    return text.replace(/["\\]/g, '\\$&');
  }

  function create({ listEl, profileBar }) {
    function recordRowById(id) {
      return listEl.querySelector(`.neo-record[data-id="${escapeId(id)}"]`);
    }

    function focusDescription(id) {
      setTimeout(() => {
        const text = recordRowById(id)?.querySelector('.neo-record-text');
        if (text) text.focus();
      }, 0);
    }

    function focusDetails(id) {
      setTimeout(() => {
        const button = recordRowById(id)?.querySelector('.neo-record-details');
        if (button) button.focus({ preventScroll: true });
      }, 0);
    }

    function focusProfile(profileId) {
      setTimeout(() => {
        const selector = profileId
          ? `.neo-profile-select[data-profile="${escapeId(profileId)}"]`
          : '.neo-profile-select';
        const chip = profileBar.querySelector(selector);
        if (chip) chip.focus({ preventScroll: true });
      }, 0);
    }

    function focusProfileInput() {
      setTimeout(() => {
        const input = profileBar.querySelector('.neo-profile-input');
        if (input) { input.focus({ preventScroll: true }); input.select(); }
      }, 0);
    }

    return { recordRowById, focusDescription, focusDetails, focusProfile, focusProfileInput, escapeId };
  }

  return { create };
});
