import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tagBooks } from '../../src/tags/tag-books.js';
import { vocabulary, rules, keywords, subjectMap, makeBook } from './helpers.js';

const context = { vocabulary, rules, keywords, subjectMap, evidenceFor: () => undefined };

const library = [
  makeBook({ title: 'Loop One', author: 'Ada Prolific', series: 'Looping Realm', series_no: '1', format: 'audible' }, 0),
  makeBook({ title: 'Quiet Gardens', author: 'Eve Unknown', format: 'print' }, 1),
  makeBook({ title: 'Odd Ones', author: 'Cy Singular', status: 'want' }, 2),
  makeBook({ title: 'Diary Days', author: 'Dee Diary', status: 'owned-unread' }, 3),
];

test('every book gets a tagging, in book order, so every book can be placed', () => {
  const taggings = tagBooks(library, context);
  assert.equal(taggings.length, library.length);
  assert.ok(taggings.every((tagging) => ['tagged', 'off-topic'].includes(tagging.placement)));
});

test('an unrecognized book is placed under Off topic with only its format tags', () => {
  const tagging = tagBooks(library, context)[1];
  assert.equal(tagging.placement, 'off-topic');
  assert.deepEqual(tagging.tags.map((tag) => tag.slug).sort(), ['print', 'standalone']);
});

test('a time-loop favorite scores on family, subgenre and trope', () => {
  const tagging = tagBooks(library, context)[0];
  assert.deepEqual(tagging.kinds, ['family', 'subgenre', 'trope']);
  assert.equal(tagging.score, 3);
});

test('a tone tag from the log lifts the score of a time-loop book to four', () => {
  const favorite = makeBook({ title: 'Loop Two', author: 'Ada Prolific', series: 'Looping Realm', series_no: '2', tags: 'slow-burn' });
  assert.equal(tagBooks([favorite], context)[0].score, 4);
});

test('catalog IDs from evidence are kept on the tagging', () => {
  const evidenceFor = () => ({ openlibrary: { id: '/works/OL9W', subjects: [] } });
  const [tagging] = tagBooks([library[1]], { ...context, evidenceFor });
  assert.deepEqual(tagging.catalogIds, { openlibrary: '/works/OL9W' });
});

test('tagging works with no rules, keywords or catalog data at all', () => {
  const bare = { vocabulary, evidenceFor: () => undefined };
  const taggings = tagBooks(library, bare);
  assert.ok(taggings.every((tagging) => tagging.placement === 'off-topic'));
});
