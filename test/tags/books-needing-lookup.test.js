import { test } from 'node:test';
import assert from 'node:assert/strict';
import { booksNeedingLookup } from '../../src/tags/books-needing-lookup.js';
import { vocabulary, rules, keywords, subjectMap, makeBook } from './helpers.js';

const context = { vocabulary, rules, keywords, subjectMap };

test('only books without a genre family after rules and log tags are looked up', () => {
  const ruled = makeBook({ title: 'Loop One', author: 'Zed Other', series: 'Looping Realm' }, 0);
  const logged = makeBook({ title: 'Logged', tags: 'sci-fi' }, 1);
  const bare = makeBook({ title: 'Quiet Gardens', author: 'Eve Unknown' }, 2);
  const keywordOnly = makeBook({ title: 'Space Opera Nights' }, 3);
  const wanted = booksNeedingLookup([ruled, logged, bare, keywordOnly], context);
  assert.deepEqual(wanted.map((book) => book.title), ['Quiet Gardens', 'Space Opera Nights']);
});
