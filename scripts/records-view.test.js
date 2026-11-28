// NEO fork — the records pane's focus helpers (adr-026)
//
// The view module knows row markup and where the caret goes. The controller
// keeps state and commands.

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const viewRules = require('../neo-ext/records-view.js');

function node(shape = {}) {
  const self = {
    className: shape.className || '',
    dataset: shape.dataset || {},
    children: [],
    focused: false,
    selected: false,
    focus() { this.focused = true; },
    select() { this.selected = true; },
    querySelector(selector) {
      if (selector === '.neo-record-text') return shape.text || null;
      if (selector === '.neo-record-details') return shape.details || null;
      if (selector.startsWith('.neo-profile-select')) {
        if (selector.includes('data-profile=')) {
          const id = selector.split('data-profile="')[1].split('"')[0];
          return (shape.profiles || []).find((p) => p.dataset.profile === id) || null;
        }
        return (shape.profiles || [])[0] || null;
      }
      if (selector === '.neo-profile-input') return shape.input || null;
      if (selector.startsWith('.neo-record[data-id=')) {
        const id = selector.split('data-id="')[1].split('"')[0];
        return (shape.rows || []).find((row) => row.dataset.id === id) || null;
      }
      return null;
    }
  };
  return self;
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

test('records-view: a row is found by id and focus lands in its text', async () => {
  const text = node();
  const row = node({ dataset: { id: 'r1' }, text });
  const listEl = node({ rows: [row] });
  const view = viewRules.create({ listEl, profileBar: node() });
  assert.equal(view.recordRowById('r1'), row);
  view.focusDescription('r1');
  await tick();
  assert.equal(text.focused, true);
});

test('records-view: details focus lands on the row button', async () => {
  const details = node();
  const row = node({ dataset: { id: 'r1' }, details });
  const view = viewRules.create({ listEl: node({ rows: [row] }), profileBar: node() });
  view.focusDetails('r1');
  await tick();
  assert.equal(details.focused, true);
});

test('records-view: profile focus picks one chip or the first', async () => {
  const one = node({ dataset: { profile: 'p1' } });
  const two = node({ dataset: { profile: 'p2' } });
  const view = viewRules.create({ listEl: node(), profileBar: node({ profiles: [one, two] }) });
  view.focusProfile('p2');
  await tick();
  assert.equal(two.focused, true);
  view.focusProfile(null);
  await tick();
  assert.equal(one.focused, true);
});

test('records-view: the profile input is focused and selected', async () => {
  const input = node();
  const view = viewRules.create({ listEl: node(), profileBar: node({ input }) });
  view.focusProfileInput();
  await tick();
  assert.equal(input.focused, true);
  assert.equal(input.selected, true);
});

test('records-view: a missing row is harmless', async () => {
  const view = viewRules.create({ listEl: node(), profileBar: node() });
  assert.equal(view.recordRowById('gone'), null);
  view.focusDescription('gone');
  view.focusDetails('gone');
  view.focusProfile('gone');
  await tick();
});

test('records.js: the focus helpers left the controller', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'neo-ext', 'records.js'), 'utf8');
  assert.equal(source.includes('function focusDescription('), false);
  assert.equal(source.includes('function recordRowById('), false);
  assert.equal(source.includes('viewFactory.create('), true);
});
