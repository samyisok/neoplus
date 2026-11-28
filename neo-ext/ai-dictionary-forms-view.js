// NEO fork — the Forms section under an AI Dictionary entry (adr-027)
//
// Rendering and its per-window state: the cache of answered candidates, the
// section on screen, and the retry. The window owns the request and the
// stale-answer guard; this module never talks to the bridge.

'use strict';

(function () {
  function create({ x, h }) {
    let cache = new Map();
    let host = null;
    let held = null;
    let onScreen = '';
    let focusables = [];
    let ask = null;
    let retryNode = null;
    let describe = null;

    function key(word, pos) {
      const list = [...new Set((Array.isArray(pos) ? pos : []).filter(Boolean)
        .map((item) => String(item).toLowerCase()))].sort();
      return String(word || '').toLowerCase() + '|' + list.join(',');
    }

    function positions(candidate) {
      const seen = new Set();
      const out = [];
      for (const sense of Array.isArray(candidate.senses) ? candidate.senses : []) {
        if (!sense || !sense.pos || seen.has(sense.pos)) continue;
        seen.add(sense.pos);
        out.push(sense.pos);
      }
      return out;
    }

    function baseLabel(pos) {
      if (pos.length > 1) return 'base';
      if (pos[0] === 'noun') return 'singular';
      if (pos[0] === 'adjective' || pos[0] === 'adverb') return 'positive';
      return 'base';
    }

    function payload(candidate, pos) {
      const sense = Array.isArray(candidate.senses) ? candidate.senses[0] : null;
      return {
        word: candidate.word,
        pos,
        definition: sense && typeof sense.definition === 'string' ? sense.definition : '',
        key: key(candidate.word, pos)
      };
    }

    function row(form) {
      const line = h('div', 'neo-ext-aidict-form');
      line.appendChild(h('span', 'neo-ext-aidict-form-word', form.word));
      if (form.label) line.appendChild(h('span', 'neo-ext-aidict-form-label', x(form.label)));
      if (typeof form.example === 'string' && form.example.trim()) {
        line.appendChild(h('p', 'neo-ext-aidict-form-ex', `“${form.example}”`));
      }
      return line;
    }

    // A repaint detaches the old retry from the page; it must leave the Tab
    // ring too, or Tab lands on a node that cannot take focus.
    function dropRetry() {
      if (!retryNode) return;
      const at = focusables.indexOf(retryNode);
      if (at >= 0) focusables.splice(at, 1);
      retryNode = null;
    }

    function paint() {
      if (!host || !held) return;
      const id = key(held.candidate.word, held.pos);
      dropRetry();
      host.textContent = '';
      host.appendChild(h('h4', 'neo-ext-aidict-forms-title', x('Forms')));
      const value = cache.get(id);
      if (!value) {
        host.appendChild(h('p', 'neo-ext-aidict-forms-status', x('Looking up the forms…')));
        return;
      }
      if (!value.ok) {
        const message = typeof describe === 'function' ? describe(value.reason) : '';
        host.appendChild(h('p', 'neo-ext-aidict-forms-status is-error', message || x('The forms could not be loaded.')));
        const retry = h('button', 'neo-ext-aidict-forms-retry', x('Try again'));
        retry.type = 'button';
        retry.addEventListener('click', () => {
          if (!host || !held) return;
          cache.delete(id);
          paint();
          if (typeof ask === 'function') ask(payload(held.candidate, held.pos));
        });
        host.appendChild(retry);
        if (!focusables.includes(retry)) focusables.push(retry);
        retryNode = retry;
        return;
      }
      const spelling = String(held.candidate.word || '').toLowerCase();
      const mine = value.forms.find((form) => String(form.word || '').toLowerCase() === spelling) || null;
      const base = { word: held.candidate.word, label: baseLabel(held.pos) };
      if (mine && mine.example) base.example = mine.example;
      host.appendChild(row(base));
      const others = value.forms.filter((form) => String(form.word || '').toLowerCase() !== spelling);
      for (const form of others) host.appendChild(row(form));
      if (!others.length) {
        host.appendChild(h('p', 'neo-ext-aidict-forms-status', x('No other forms were found.')));
      }
    }

    // Shows the section for a fresh candidate and asks once when its forms are
    // not cached. A cached candidate paints without a request.
    function start({ host: target, candidate, pos, focusables: ring, onAsk, describe: explain }) {
      host = target;
      held = { candidate, pos };
      focusables = Array.isArray(ring) ? ring : [];
      ask = typeof onAsk === 'function' ? onAsk : null;
      describe = typeof explain === 'function' ? explain : null;
      onScreen = key(candidate.word, pos);
      paint();
      if (cache.has(onScreen) || !ask) return false;
      ask(payload(candidate, pos));
      return true;
    }

    function set(id, value) {
      cache.set(id, value);
      if (id === onScreen) paint();
    }

    // A fresh window, not a trip back to the candidate list: the cache goes.
    function reset() {
      cache = new Map();
      clear();
    }

    // Leaves the section but keeps answers for candidates already read.
    function clear() {
      dropRetry();
      host = null;
      held = null;
      onScreen = '';
      focusables = [];
      ask = null;
      describe = null;
    }

    return { key, positions, payload, start, set, reset, clear };
  }

  window.NeoAiDictionaryForms = { create };
})();
