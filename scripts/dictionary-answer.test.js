// NEO fork — AI Dictionary answer parser (adr-020)
//
// Pure: one JSON object per sense, grouped into candidates in the model's order.
// Everything the window will render passes through these caps first.

'use strict';

const test = require('node:test');
const assert = require('node:assert');

const answer = require('../neo-ext/lib/dictionary-answer.js');

const line = (value) => JSON.stringify(value);

test('dictionary-answer: lines for one word become one candidate with both senses', () => {
  const out = answer.parse([
    line({ word: 'lead', pos: 'noun', definition: 'A clue.', synonyms: ['clue'] }),
    line({ word: 'lead', pos: 'verb', definition: 'To guide.', synonyms: [] })
  ].join('\n'));
  assert.equal(out.ok, true);
  assert.equal(out.none, false);
  assert.equal(out.candidates.length, 1);
  assert.equal(out.candidates[0].word, 'lead');
  assert.deepEqual(out.candidates[0].senses.map((sense) => sense.pos), ['noun', 'verb']);
});

test('dictionary-answer: candidates keep the first line order and group by case', () => {
  const out = answer.parse([
    line({ word: 'Receive', pos: 'verb', definition: 'To take.' }),
    line({ word: 'relieve', pos: 'verb', definition: 'To ease.' }),
    line({ word: 'receive', pos: 'verb', definition: 'To welcome.' })
  ].join('\n'));
  assert.equal(out.ok, true);
  assert.deepEqual(out.candidates.map((candidate) => candidate.word), ['Receive', 'relieve']);
  assert.equal(out.candidates[0].senses.length, 2);
});

test('dictionary-answer: a prototype key is not a part of speech', () => {
  const out = answer.parse([
    line({ word: 'bad', pos: 'constructor', definition: 'A function.' }),
    line({ word: 'good', pos: 'noun', definition: 'A real entry.' })
  ].join('\n'));
  assert.deepEqual(out.candidates.map((candidate) => candidate.word), ['good']);
});

test('dictionary-answer: adj and adv become their full parts of speech', () => {
  const out = answer.parse([
    line({ word: 'quick', pos: 'adj', definition: 'Fast.' }),
    line({ word: 'quickly', pos: 'adv', definition: 'In a fast way.' })
  ].join('\n'));
  assert.deepEqual(out.candidates.map((candidate) => candidate.senses[0].pos), ['adjective', 'adverb']);
});

test('dictionary-answer: five candidates and four senses each survive', () => {
  const many = [];
  for (let i = 0; i < 6; i += 1) many.push(line({ word: 'word' + i, pos: 'noun', definition: 'Definition ' + i }));
  const out = answer.parse(many.join('\n'));
  assert.equal(out.candidates.length, answer.MAX_CANDIDATES);
  const one = [];
  for (let i = 0; i < 6; i += 1) one.push(line({ word: 'lead', pos: 'noun', definition: 'Sense ' + i }));
  const senses = answer.parse(one.join('\n'));
  assert.equal(senses.candidates[0].senses.length, answer.MAX_SENSES);
});

test('dictionary-answer: unusable lines are dropped, not fatal', () => {
  const out = answer.parse([
    line({ word: '', pos: 'noun', definition: 'No word.' }),
    line({ word: 'good', pos: 'noun', definition: '' }),
    line({ word: 'good', pos: 'preposition', definition: 'Wrong part.' }),
    line({ word: 'a'.repeat(answer.MAX_WORD + 1), pos: 'noun', definition: 'Long.' }),
    line({ word: 'four words in a row', pos: 'noun', definition: 'Phrase.' }),
    line({ word: 'keep', pos: 'noun', definition: 'Kept.' })
  ].join('\n'));
  assert.equal(out.ok, true);
  assert.deepEqual(out.candidates.map((candidate) => candidate.word), ['keep']);
});

test('dictionary-answer: duplicate senses collapse and extra synonyms are capped', () => {
  const same = line({ word: 'lead', pos: 'noun', definition: 'A clue.' });
  const duplicate = line({ word: 'lead', pos: 'noun', definition: 'A clue.', synonyms: ['hint'] });
  const out = answer.parse([same, duplicate].join('\n'));
  assert.equal(out.candidates[0].senses.length, 1);
  assert.deepEqual(out.candidates[0].senses[0].synonyms, []);

  const syns = answer.parse(line({
    word: 'lead', pos: 'noun', definition: 'A hint.',
    synonyms: ['clue', 'hint', 'sign', 'trace', 'mark', 'scent', 7]
  }));
  assert.equal(syns.candidates[0].senses[0].synonyms.length, answer.MAX_SYNONYMS);
  assert.equal(syns.candidates[0].senses[0].synonyms.every((word) => typeof word === 'string'), true);
});

test('dictionary-answer: an object inside a code fence is read', () => {
  const out = answer.parse('```json\n'
    + line({ word: 'receive', pos: 'verb', definition: 'To take.' })
    + '\n```');
  assert.equal(out.ok, true);
  assert.equal(out.candidates[0].word, 'receive');
});

test('dictionary-answer: NONE is a valid answer with no candidate', () => {
  assert.deepEqual(answer.parse('NONE'), { ok: true, none: true, candidates: [] });
  assert.deepEqual(answer.parse('  none \n'), { ok: true, none: true, candidates: [] });
});

test('dictionary-answer: prose and empty answers are unreadable', () => {
  assert.deepEqual(answer.parse('No errors found.'), { ok: false, reason: 'unreadable' });
  assert.deepEqual(answer.parse('   '), { ok: false, reason: 'unreadable' });
  assert.deepEqual(answer.parse('{"word": "x"'), { ok: false, reason: 'unreadable' });
});

test('dictionary-answer: a malformed line does not lose a valid one', () => {
  const out = answer.parse('this is prose\n'
    + '{"word":"broken"\n'
    + line({ word: 'receive', pos: 'verb', definition: 'To take.' }));
  assert.equal(out.ok, true);
  assert.equal(out.candidates[0].word, 'receive');
});

test('dictionary-answer: an optional example is kept and capped', () => {
  const out = answer.parse(line({
    word: 'receive', pos: 'verb', definition: 'To take.',
    example: 'e'.repeat(answer.MAX_EXAMPLE + 10)
  }));
  assert.equal(out.candidates[0].senses[0].example.length, answer.MAX_EXAMPLE);
});
