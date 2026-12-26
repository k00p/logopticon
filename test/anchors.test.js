// LOG-DISC-005: series and author membership, catalog, and the union tag profile.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  anchorCatalogOf, authorsOf, matchingAnchors, membersOfAuthor, membersOfSeries, profileOf,
} from '../src/discovery/anchors.js';
import { rankByNearness } from '../src/discovery/nearness.js';

const tag = (slug, confidence = 'high') => ({ slug, confidence, source: 'rule-series' });
const book = (id, { author, series = '', seriesNumber = '', title = `Work ${id}`, tags = [] }) => ({
  id, title, author, series, seriesNumber, tagging: { tags },
});

const books = [
  book(0, { author: 'Ada Abbot', series: 'Lantern Cycle', seriesNumber: '2', tags: [tag('fantasy'), tag('time-loop', 'low')] }),
  book(1, { author: 'Ada Abbot', series: 'Lantern Cycle', seriesNumber: '1', tags: [tag('fantasy'), tag('time-loop')] }),
  book(2, { author: 'Ada Abbot, Bram Barlow', series: '', tags: [tag('fantasy')] }),
  book(3, { author: 'Cleo Castell', series: 'Harbor Tales', seriesNumber: '1', tags: [tag('cyberpunk')] }),
];

test('a series lists its books in series order', () => {
  assert.deepEqual(membersOfSeries(books, 'Lantern Cycle').map((entry) => entry.id), [1, 0]);
  assert.deepEqual(membersOfSeries(books, ''), []);
});

test('an author includes a book that lists that name among comma-separated authors', () => {
  assert.deepEqual(authorsOf(books[2]), ['Ada Abbot', 'Bram Barlow']);
  assert.deepEqual(membersOfAuthor(books, 'Ada Abbot').map((entry) => entry.id).sort(), [0, 1, 2]);
  assert.deepEqual(membersOfAuthor(books, 'Bram Barlow').map((entry) => entry.id), [2]);
});

test('the catalog lists unique series and author names, and a query filters them', () => {
  const catalog = anchorCatalogOf(books);
  assert.deepEqual(catalog.series, ['Harbor Tales', 'Lantern Cycle']);
  assert.deepEqual(catalog.authors, ['Ada Abbot', 'Bram Barlow', 'Cleo Castell']);
  assert.deepEqual(matchingAnchors(catalog, 'lant'), { series: ['Lantern Cycle'], authors: [] });
  assert.deepEqual(matchingAnchors(catalog, 'CLEO').authors, ['Cleo Castell']);
});

test('the series profile keeps the strongest copy of each tag', () => {
  const profile = profileOf(membersOfSeries(books, 'Lantern Cycle'));
  const loop = profile.tagging.tags.find((entry) => entry.slug === 'time-loop');
  assert.equal(loop.confidence, 'high');
});

test('ranking against a series leaves the series books out of the near list', () => {
  const members = membersOfSeries(books, 'Lantern Cycle');
  const ranked = rankByNearness(profileOf(members), books, [
    { slug: 'fantasy', group: 'family' },
    { slug: 'time-loop', group: 'trope' },
    { slug: 'cyberpunk', group: 'subgenre' },
  ], new Set(members.map((entry) => entry.id)));
  assert.ok(!ranked.some((entry) => entry.bookId === 0 || entry.bookId === 1));
  assert.ok(ranked.some((entry) => entry.bookId === 2));
});
