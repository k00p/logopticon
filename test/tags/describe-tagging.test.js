import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeTagging } from '../../src/tags/describe-tagging.js';

const names = new Map([
  ['fantasy', 'Fantasy'], ['time-loop', 'Time Loop'], ['academy', 'Academy'], ['audiobook', 'Audiobook'],
]);
const groups = new Map([['fantasy', 'family'], ['time-loop', 'trope'], ['academy', 'setting'], ['audiobook', 'format']]);
const vocabulary = { nameOf: (slug) => names.get(slug), groupOf: (slug) => groups.get(slug) };
const tag = (slug, confidence = 'high') => ({ slug, source: 'rule-series', confidence });

test('each authored tag is listed by name with its source, and format tags are left to the Format row', () => {
  const tagging = { tags: [tag('fantasy'), tag('time-loop'), tag('audiobook')], score: 2, kinds: ['family', 'trope'], placement: 'tagged' };
  assert.equal(describeTagging(tagging, vocabulary).tags, 'Fantasy (series rule), Time Loop (series rule)');
});

test('a catalog tag names its catalog, and a low-confidence tag is marked as unsure', () => {
  const tagging = {
    tags: [{ slug: 'academy', source: 'openlibrary', confidence: 'low' }, { slug: 'fantasy', source: 'wikidata', confidence: 'high' }],
    score: 2, kinds: ['family', 'setting'], placement: 'tagged',
  };
  assert.equal(describeTagging(tagging, vocabulary).tags, 'Academy (Open Library, unsure), Fantasy (Wikidata)');
});

test('an implied parent says it was implied', () => {
  const tagging = { tags: [{ slug: 'fantasy', source: 'implied', confidence: 'high' }], score: 1, kinds: ['family'], placement: 'tagged' };
  assert.equal(describeTagging(tagging, vocabulary).tags, 'Fantasy (implied by a narrower tag)');
});

test('the mix names how many of the four scored kinds are present', () => {
  const tagging = { tags: [tag('fantasy'), tag('time-loop')], score: 2, kinds: ['family', 'trope'], placement: 'tagged' };
  assert.equal(describeTagging(tagging, vocabulary).mix, '2 of 4: genre, trope');
});

test('a book with no authored tag reads Off topic, has no mix line, and still shows its catalog IDs', () => {
  const tagging = { tags: [tag('audiobook')], score: 0, kinds: [], placement: 'off-topic', catalogIds: { openlibrary: '/works/OL27054669W' } };
  assert.deepEqual(describeTagging(tagging, vocabulary), { tags: 'Off topic', mix: '', catalogIds: 'Open Library OL27054669W' });
});

test('catalog IDs name each catalog and drop the Open Library path prefix', () => {
  const tagging = { tags: [tag('fantasy')], score: 1, kinds: ['family'], placement: 'tagged', catalogIds: { openlibrary: '/works/OL1W', wikidata: 'Q42' } };
  assert.equal(describeTagging(tagging, vocabulary).catalogIds, 'Open Library OL1W, Wikidata Q42');
});

test('a book without catalog matches has an empty catalog IDs line', () => {
  const tagging = { tags: [tag('fantasy')], score: 1, kinds: ['family'], placement: 'tagged', catalogIds: {} };
  assert.equal(describeTagging(tagging, vocabulary).catalogIds, '');
});
