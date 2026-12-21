import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coverageOf, reportTagCoverage } from '../../src/tags/report-tag-coverage.js';

const tag = (slug, source) => ({ slug, source, confidence: 'high' });
const book = (placement, score, ...tags) => ({ tagging: { placement, score, tags, catalogIds: {} } });
const withCatalogIds = (entry, catalogIds) => ({ tagging: { ...entry.tagging, catalogIds } });
const library = {
  tagVocabulary: [
    { slug: 'fantasy', name: 'Fantasy', group: 'family' },
    { slug: 'time-loop', name: 'Time Loop', group: 'trope' },
    { slug: 'audiobook', name: 'Audiobook', group: 'format' },
  ],
  books: [
    book('tagged', 2, tag('fantasy', 'rule-series'), tag('time-loop', 'rule-series'), tag('audiobook', 'derived')),
    withCatalogIds(book('tagged', 1, tag('fantasy', 'openlibrary')), { openlibrary: '/works/OL1W', wikidata: 'Q1' }),
    book('tagged', 1, tag('fantasy', 'keyword'), tag('audiobook', 'derived')),
    withCatalogIds(book('off-topic', 0, tag('audiobook', 'derived')), { openlibrary: '/works/OL2W' }),
  ],
};

test('each tagged book is counted once, under its most trusted source', () => {
  assert.deepEqual(coverageOf(library).byBestSource, { 'rule-series': 1, openlibrary: 1, keyword: 1 });
});

test('off-topic books are counted and the shares add up to the whole library', () => {
  const coverage = coverageOf(library);
  assert.equal(coverage.offTopic, 1);
  assert.equal(coverage.total, 4);
});

test('top tags leave out derived format tags and list counts, largest first', () => {
  assert.deepEqual(coverageOf(library).topTags, [{ slug: 'fantasy', count: 3 }, { slug: 'time-loop', count: 1 }]);
});

test('the score distribution counts books per score', () => {
  assert.deepEqual(coverageOf(library).scoreCounts, { 0: 1, 1: 2, 2: 1 });
});

test('the printed report holds counts only, never titles', () => {
  const text = reportTagCoverage({ ...library, books: library.books.map((b) => ({ ...b, title: 'Secret Title' })) });
  assert.doesNotMatch(text, /Secret Title/);
  assert.match(text, /Off topic: 1/);
});

test('catalog matches count recorded IDs, even for a book the catalog could not tag', () => {
  assert.deepEqual(coverageOf(library).catalogMatches, { openlibrary: 2, wikidata: 1 });
});

test('works with a catalog-sourced tag are counted once each', () => {
  assert.equal(coverageOf(library).withCatalogTag, 1);
  assert.match(reportTagCoverage(library), /catalog-sourced tag: 1 \(25\.0%\)/);
});
