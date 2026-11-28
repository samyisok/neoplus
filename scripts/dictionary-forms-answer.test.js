// NEO fork — the forms answer parser (adr-027)

'use strict';

const test = require('node:test');
const assert = require('node:assert');

const answer = require('../neo-ext/lib/dictionary-forms-answer.js');

const line = (word, label, pos = 'verb', example) => JSON.stringify({ word, label, pos, ...(example ? { example } : {}) });

test('dictionary-forms-answer: JSONL becomes forms in answer order', () => {
  const parsed = answer.parse([line('fall', 'base'), line('fell', 'past'), line('fallen', 'past participle')].join('\n'), { pos: ['verb'] });
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.forms.map((form) => form.word), ['fall', 'fell', 'fallen']);
  assert.equal(parsed.forms[1].label, 'past');
});

test('dictionary-forms-answer: a code fence and a one-line array are read', () => {
  const fenced = '```json\n' + line('fell', 'past') + '\n```';
  assert.equal(answer.parse(fenced, { pos: ['verb'] }).forms.length, 1);
  const array = JSON.stringify([{ word: 'fell', label: 'past', pos: 'verb' }]);
  assert.equal(answer.parse(array, { pos: ['verb'] }).forms.length, 1);
});

test('dictionary-forms-answer: NONE means no further forms', () => {
  assert.deepEqual(answer.parse('NONE', { pos: ['verb'] }), { ok: true, none: true, forms: [] });
});

test('dictionary-forms-answer: prose and an empty answer are unreadable', () => {
  assert.deepEqual(answer.parse('The forms are fall and fell.', { pos: ['verb'] }), { ok: false, reason: 'unreadable' });
  assert.deepEqual(answer.parse('   ', { pos: ['verb'] }), { ok: false, reason: 'unreadable' });
});

test('dictionary-forms-answer: a line missing word, label, or pos is dropped', () => {
  const source = [
    JSON.stringify({ label: 'past', pos: 'verb' }),
    JSON.stringify({ word: 'fell', pos: 'verb' }),
    JSON.stringify({ word: 'fell', label: 'past' }),
    line('fallen', 'past participle')
  ].join('\n');
  const parsed = answer.parse(source, { pos: ['verb'] });
  assert.deepEqual(parsed.forms.map((form) => form.word), ['fallen']);
});

test('dictionary-forms-answer: adj and adv map, and an unknown pos is dropped', () => {
  const source = [line('higher', 'comparative', 'adj'), line('fastest', 'superlative', 'adv'), line('x', 'thing', 'pronoun')].join('\n');
  const parsed = answer.parse(source, { pos: ['adjective', 'adverb'] });
  assert.deepEqual(parsed.forms.map((form) => form.pos), ['adjective', 'adverb']);
});

test('dictionary-forms-answer: a form for another part of speech is dropped', () => {
  const source = [line('leads', 'plural', 'noun'), line('led', 'past', 'verb')].join('\n');
  const parsed = answer.parse(source, { pos: ['verb'] });
  assert.deepEqual(parsed.forms.map((form) => form.word), ['led']);
});

test('dictionary-forms-answer: one word only, hyphens allowed', () => {
  const source = [line('mothers-in-law', 'plural', 'noun'), line('will fall', 'future', 'verb'), line('x'.repeat(41), 'past', 'verb')].join('\n');
  const parsed = answer.parse(source, { pos: ['noun', 'verb'] });
  assert.deepEqual(parsed.forms.map((form) => form.word), ['mothers-in-law']);
});

test('dictionary-forms-answer: labels and examples are capped', () => {
  const source = [line('fell', 'l'.repeat(41)), line('fallen', 'past participle', 'verb', 'e'.repeat(301))].join('\n');
  const parsed = answer.parse(source, { pos: ['verb'] });
  assert.deepEqual(parsed.forms.map((form) => form.word), ['fallen']);
  assert.equal(parsed.forms[0].example.length, 300);
});

test('dictionary-forms-answer: the same word and label collapse to the first', () => {
  const source = [line('fell', 'past', 'verb', 'First.'), line('fell', 'past', 'verb', 'Second.')].join('\n');
  const parsed = answer.parse(source, { pos: ['verb'] });
  assert.equal(parsed.forms.length, 1);
  assert.equal(parsed.forms[0].example, 'First.');
});

test('dictionary-forms-answer: at most twelve forms survive in order', () => {
  const source = Array.from({ length: 15 }, (_, i) => line('form' + i, 'label' + i)).join('\n');
  const parsed = answer.parse(source, { pos: ['verb'] });
  assert.equal(parsed.forms.length, 12);
  assert.equal(parsed.forms[11].word, 'form11');
});

test('dictionary-forms-answer: an unreadable answer never returns a partial list', () => {
  const parsed = answer.parse('not json at all', { pos: ['verb'] });
  assert.deepEqual(parsed, { ok: false, reason: 'unreadable' });
});

test('dictionary-forms-answer: a NONE word is a no-forms answer, not a form', () => {
  const source = [line('species', 'base', 'noun'), JSON.stringify({ word: 'NONE', label: 'NONE', pos: 'noun' })].join('\n');
  const parsed = answer.parse(source, { pos: ['noun'] });
  assert.deepEqual(parsed.forms.map((form) => form.word), ['species']);
  assert.deepEqual(answer.parse(JSON.stringify({ word: 'NONE', label: 'NONE', pos: 'verb' }), { pos: ['verb'] }),
    { ok: true, none: true, forms: [] });
});

test('dictionary-forms-answer: NONE with a full stop still means no forms', () => {
  assert.deepEqual(answer.parse('NONE.', { pos: ['verb'] }), { ok: true, none: true, forms: [] });
  assert.deepEqual(answer.parse('none!', { pos: ['verb'] }), { ok: true, none: true, forms: [] });
});

test('dictionary-forms-answer: a long example is cut at a word boundary', () => {
  const long = ('word '.repeat(80)).trim();
  const parsed = answer.parse(line('fell', 'past', 'verb', long), { pos: ['verb'] });
  assert.ok(parsed.forms[0].example.length <= 300);
  assert.equal(/\w$/.test(parsed.forms[0].example), true);
});
