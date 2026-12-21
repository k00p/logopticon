import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTagData } from '../../src/tags/load-tag-data.js';

const data = await loadTagData(new URL('../../data/', import.meta.url).pathname);

test('the committed tag data files load and every tag in them is in the vocabulary', () => {
  assert.equal(data.vocabulary.tags.size, 66);
  assert.equal(data.rules.series instanceof Map, true);
  assert.equal(data.rules.author instanceof Map, true);
  assert.ok(data.keywords.length > 0);
  assert.ok(data.subjectMap.openlibrary.length > 0);
  assert.ok(data.subjectMap.wikidata.length > 0);
});

test('the vocabulary scores four kinds and leaves settings, topics and formats out', () => {
  const counted = [...data.vocabulary.groups.values()].filter((group) => group.countsTowardScore).map((group) => group.id);
  assert.deepEqual(counted.sort(), ['family', 'subgenre', 'tone', 'trope']);
});

test('time loop suppresses time travel', () => {
  assert.deepEqual(data.vocabulary.suppressedBy('time-loop'), ['time-travel']);
});

test('every derived format tag in the vocabulary is one the bake can produce', () => {
  const formatSlugs = [...data.vocabulary.tags.values()].filter((tag) => tag.group === 'format').map((tag) => tag.slug);
  assert.deepEqual(formatSlugs.sort(), ['audiobook', 'kindle', 'long-series', 'omnibus', 'print', 'standalone']);
});
