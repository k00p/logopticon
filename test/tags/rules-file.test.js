import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRules } from '../../src/tags/rules.js';
import { vocabulary } from './helpers.js';

const header = 'match_type,match,tags,confidence,source,checked_on\n';

test('a rules file missing a required column is rejected by name', () => {
  assert.throws(() => parseRules('match,tags\nx,fantasy\n', vocabulary), /missing the "match_type" column/);
});

test('an unknown tag is rejected with its row number', () => {
  assert.throws(() => parseRules(`${header}series,Looping Realm,not-a-tag,,,\n`, vocabulary), /row 2: unknown tag "not-a-tag"/);
});

test('an unknown match type or confidence is rejected', () => {
  assert.throws(() => parseRules(`${header}shelf,X,fantasy,,,\n`, vocabulary), /unknown match_type "shelf"/);
  assert.throws(() => parseRules(`${header}series,X,fantasy,certain,,\n`, vocabulary), /unknown confidence "certain"/);
});

test('a work rule without an author is rejected', () => {
  assert.throws(() => parseRules(`${header}work,Just A Title,fantasy,,,\n`, vocabulary), /needs "Title\|Author"/);
});

test('two rows for one series add their tags together', () => {
  const rules = parseRules(`${header}series,Looping Realm,fantasy,,,\nseries,Looping Realm,time-loop,,,\n`, vocabulary);
  assert.deepEqual(rules.series.get('looping realm').map((entry) => entry.slug), ['fantasy', 'time-loop']);
});
