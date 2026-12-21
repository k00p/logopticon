import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toBook, seriesOrderOf, shelvingSurnameOf, UNRATED } from '../src/library/book.js';

const row = (fields) => ({ title: 'T', author: 'A', status: 'read', ...fields });

test('splits semicolon lists and trims fields', () => {
  const book = toBook(row({ format: 'audible; kindle', sources: 'audible;goodreads' }), 0);
  assert.deepEqual(book.formats, ['audible', 'kindle']);
  assert.deepEqual(book.sources, ['audible', 'goodreads']);
});

test('an empty or out-of-range rating is unrated', () => {
  assert.equal(toBook(row({ rating: '' }), 0).rating, UNRATED);
  assert.equal(toBook(row({ rating: '9' }), 0).rating, UNRATED);
  assert.equal(toBook(row({ rating: '4' }), 0).rating, 4);
});

test('an unknown status fails with the row and title', () => {
  assert.throws(() => toBook(row({ title: 'Odd', status: 'maybe' }), 3), /row 5 \("Odd"\).*"maybe"/);
});

test('series order uses the first number and sorts unnumbered last', () => {
  assert.equal(seriesOrderOf(toBook(row({ series_no: '1-3' }), 0)), 1);
  assert.equal(seriesOrderOf(toBook(row({ series_no: '2.5' }), 0)), 2.5);
  assert.equal(seriesOrderOf(toBook(row({ series_no: '' }), 0)), Number.POSITIVE_INFINITY);
});

test('shelving surname is the last word of the first author', () => {
  assert.equal(shelvingSurnameOf(toBook(row({ author: 'A.K. Mocikat, Anna Mocikat' }), 0)), 'Mocikat');
});
