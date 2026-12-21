import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeMissingFields, missingPhysicalFields } from '../src/edits/physical-entry.js';

test('a physical book needs a title and an author, and blank space does not count', () => {
  assert.deepEqual(missingPhysicalFields({ title: '  ', author: '', series: 'Any' }), ['title', 'author']);
  assert.deepEqual(missingPhysicalFields({ title: 'A Title', author: '' }), ['author']);
  assert.deepEqual(missingPhysicalFields({ title: 'A Title', author: 'An Author' }), []);
});

test('the missing-field message names the blank fields in form order, in one plain sentence', () => {
  assert.equal(describeMissingFields(['author', 'title']), 'Fill in the title and author to queue this book.');
  assert.equal(describeMissingFields(['author']), 'Fill in the author to queue this book.');
  assert.equal(describeMissingFields([]), '');
});
