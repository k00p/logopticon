import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deriveFormatTags } from '../../src/tags/derive-format-tags.js';
import { makeBook } from './helpers.js';

const slugs = (tags) => tags.map((tag) => tag.slug).sort();

test('formats map to audiobook, kindle and print tags', () => {
  const books = [makeBook({ format: 'kindle; audible; print' })];
  assert.deepEqual(slugs(deriveFormatTags(books)[0]), ['audiobook', 'kindle', 'print', 'standalone']);
});

test('a book with a series is not standalone', () => {
  const books = [makeBook({ format: 'print', series: 'Little Run', series_no: '1' })];
  assert.deepEqual(slugs(deriveFormatTags(books)[0]), ['print']);
});

test('a series of eight or more entries marks every entry long-series', () => {
  const books = Array.from({ length: 8 }, (_, i) => makeBook({ title: `Vol ${i}`, series: 'Long Run', series_no: String(i + 1) }, i));
  books.push(makeBook({ title: 'Short', series: 'Short Run', series_no: '1' }, 8));
  const derived = deriveFormatTags(books);
  assert.ok(derived.slice(0, 8).every((tags) => slugs(tags).includes('long-series')));
  assert.ok(!slugs(derived[8]).includes('long-series'));
});

test('a range in the title or the series number marks an omnibus', () => {
  const byTitle = makeBook({ title: 'Cargo Run: Books 1-3', series: 'Cargo Run', series_no: '1' });
  const byNumber = makeBook({ title: 'Cargo Run Box', series: 'Cargo Run', series_no: '1-5' }, 1);
  const plain = makeBook({ title: 'Cargo Run 3', series: 'Cargo Run', series_no: '3' }, 2);
  const [a, b, c] = deriveFormatTags([byTitle, byNumber, plain]);
  assert.ok(slugs(a).includes('omnibus'));
  assert.ok(slugs(b).includes('omnibus'));
  assert.ok(!slugs(c).includes('omnibus'));
});

test('derived tags carry the derived source and high confidence', () => {
  const [tags] = deriveFormatTags([makeBook({ format: 'audible' })]);
  assert.deepEqual(tags[0], { slug: 'audiobook', source: 'derived', confidence: 'high' });
});
