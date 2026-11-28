// NEO fork — AI Dictionary's styles (adr-020)
//
// The dialog follows the fork's layer and grows its text with Interface text,
// never its box or the page around it.

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '..', 'neo-ext', 'neo-ext.css'), 'utf8');

test('ai-dictionary-css: the dialog sits on the fork layer', () => {
  assert.match(css, /\.neo-ext-aidict-backdrop\s*\{[^}]*z-index:\s*9500/);
  assert.match(css, /\.neo-ext-aidict\s*\{/);
  assert.match(css, /\.neo-ext-aidict-title\s*\{/);
});

test('ai-dictionary-css: its text follows Interface text', () => {
  for (const cls of ['neo-ext-aidict-title', 'neo-ext-aidict-loading', 'neo-ext-aidict-failure',
    'neo-ext-aidict-candidate-word', 'neo-ext-aidict-candidate-def', 'neo-ext-aidict-def',
    'neo-ext-aidict-syns', 'neo-ext-aidict-ex',
    'neo-ext-aidict-forms-title', 'neo-ext-aidict-forms-status',
    'neo-ext-aidict-form-word', 'neo-ext-aidict-form-label',
    'neo-ext-aidict-form-ex', 'neo-ext-aidict-forms-retry']) {
    const at = css.indexOf('.' + cls);
    assert.ok(at >= 0, `${cls} has a rule`);
    const block = css.slice(at, css.indexOf('}', at));
    assert.match(block, /var\(--ui-text/, `${cls} text grows with Interface text`);
  }
});

test('ai-dictionary-css: the body scrolls, not the page', () => {
  assert.match(css, /\.neo-ext-aidict-body\s*\{[^}]*overflow:\s*auto/);
});
