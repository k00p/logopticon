import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeTags } from '../../src/tags/summarize-tags.js';
import { vocabulary } from './helpers.js';

const tags = (...slugs) => slugs.map((slug) => ({ slug, source: 'rule-series', confidence: 'high' }));
const summarize = (...slugs) => summarizeTags(tags(...slugs), vocabulary);

test('the score counts each distinct kind once: family, subgenre, trope, tone', () => {
  const result = summarize('fantasy', 'litrpg-progression', 'time-loop', 'slow-burn');
  assert.equal(result.score, 4);
  assert.deepEqual(result.kinds, ['family', 'subgenre', 'trope', 'tone']);
});

test('several tags of one kind still count once', () => {
  assert.equal(summarize('fantasy', 'litrpg-progression', 'cultivation').score, 2);
});

test('settings, topics and format tags never raise the score', () => {
  assert.equal(summarize('fantasy', 'academy', 'audiobook', 'standalone').score, 1);
  assert.equal(summarize('nonfiction', 'physics-cosmology').score, 1);
});

test('the family list holds every genre family on the book', () => {
  assert.deepEqual(summarize('science-fiction', 'fantasy').families, ['science-fiction', 'fantasy']);
});

test('a book with any authored tag is placed as tagged, and counts its tags', () => {
  const result = summarize('fantasy', 'time-loop', 'audiobook');
  assert.equal(result.placement, 'tagged');
  assert.equal(result.authoredCount, 2);
  assert.equal(result.multiTag, true);
});

test('a single authored tag is not a multi-tag book', () => {
  assert.equal(summarize('fantasy', 'audiobook').multiTag, false);
});

test('a book with no authored tag is placed under Off topic, even with format tags', () => {
  const result = summarize('audiobook', 'standalone');
  assert.equal(result.placement, 'off-topic');
  assert.equal(result.score, 0);
  assert.deepEqual(result.families, []);
});
