import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assignTags } from '../../src/tags/assign-tags.js';
import { vocabulary, rules, keywords, subjectMap, makeBook, slugsOf, tagOf } from './helpers.js';

const context = { vocabulary, rules, keywords, subjectMap };
const tag = (book, extra = {}) => assignTags(book, { ...context, ...extra });

test('a series rule tags every volume of the series and records its source', () => {
  const result = tag(makeBook({ title: 'Loop One', author: 'Zed Other', series: 'Looping Realm', series_no: '1' }));
  assert.deepEqual(slugsOf(result), ['fantasy', 'litrpg-progression', 'time-loop']);
  assert.deepEqual(tagOf(result, 'time-loop'), { slug: 'time-loop', source: 'rule-series', confidence: 'high' });
});

test('an author rule tags a book that has no series rule, with its own confidence', () => {
  const result = tag(makeBook({ title: 'Standalone', author: 'Ada Prolific' }));
  assert.deepEqual(slugsOf(result), ['fantasy']);
  assert.deepEqual(tagOf(result, 'fantasy'), { slug: 'fantasy', source: 'rule-author', confidence: 'medium' });
});

test('rule matching ignores case, accents and punctuation', () => {
  const result = tag(makeBook({ title: 'X', author: 'ADA  prolific!' }));
  assert.deepEqual(slugsOf(result), ['fantasy']);
});

test('a rule matches any author of a multi-author book', () => {
  const result = tag(makeBook({ author: 'Zed Other, Ada Prolific' }));
  assert.deepEqual(slugsOf(result), ['fantasy']);
});

test('authors separated by semicolons are matched one by one too', () => {
  assert.deepEqual(slugsOf(tag(makeBook({ author: 'Zed Other; Ada Prolific' }))), ['fantasy']);
});

test('a work rule needs both the title and the author', () => {
  assert.deepEqual(slugsOf(tag(makeBook({ title: 'Odd Ones', author: 'Cy Singular' }))), ['thriller-suspense']);
  assert.deepEqual(slugsOf(tag(makeBook({ title: 'Odd Ones', author: 'Someone Else' }))), []);
});

test('a more specific rule shadows a less specific one for the same group', () => {
  // The series rule gives a family and a subgenre; the author rule must not add a second family.
  const result = tag(makeBook({ title: 'Cargo', author: 'Ada Prolific', series: 'Star Freighters', series_no: '1' }));
  assert.deepEqual(slugsOf(result), ['science-fiction', 'space-opera', 'space-trade']);
});

test('a parent tag is implied by its child and says so', () => {
  const result = tag(makeBook({ title: 'Far Ship', author: 'Zed Other' }), {
    evidence: { openlibrary: { id: '/works/OL1W', subjects: ['Space opera'] } },
  });
  assert.deepEqual(tagOf(result, 'space-opera'), { slug: 'space-opera', source: 'openlibrary', confidence: 'medium' });
  assert.deepEqual(tagOf(result, 'science-fiction'), { slug: 'science-fiction', source: 'implied', confidence: 'medium', via: 'space-opera' });
});

test('the hand-written books.csv tags column maps through vocabulary aliases', () => {
  const result = tag(makeBook({ tags: 'progression; sci-fi; favorite; work' }));
  assert.deepEqual(slugsOf(result), ['litrpg-progression', 'science-fiction']);
  assert.equal(tagOf(result, 'litrpg-progression').source, 'books-csv');
});

test('when several sources assert the same tag, the most trusted one is recorded', () => {
  const evidence = {
    wikidata: { id: 'Q1', genres: ['science fiction'] },
    openlibrary: { id: '/works/OL2W', subjects: ['Science fiction'] },
  };
  const book = makeBook({ title: 'A Time Machine Tale', author: 'Zed Other', tags: 'sci-fi' });
  assert.equal(tagOf(tag(book, { evidence }), 'science-fiction').source, 'books-csv');
  assert.equal(tagOf(tag({ ...book, tags: [] }, { evidence }), 'science-fiction').source, 'wikidata');
  assert.equal(tagOf(tag({ ...book, tags: [] }, { evidence: { openlibrary: evidence.openlibrary } }), 'science-fiction').source, 'openlibrary');
  const withRule = makeBook({ author: 'Bo Brief', tags: 'sci-fi' });
  assert.equal(tagOf(tag(withRule, { evidence }), 'science-fiction').source, 'rule-author');
});

test('a second genre family from a lower source is not added', () => {
  const evidence = { openlibrary: { id: '/works/OL3W', subjects: ['Science fiction'] } };
  const result = tag(makeBook({ title: 'Odd Ones', author: 'Cy Singular' }), { evidence });
  assert.deepEqual(slugsOf(result), ['thriller-suspense']);
});

test('keywords only fill groups that no other source touched', () => {
  const result = tag(makeBook({ title: 'Cargo: A Time Travel Story', author: 'Zed Other', series: 'Star Freighters' }));
  assert.deepEqual(slugsOf(result), ['science-fiction', 'space-opera', 'space-trade']);
  assert.deepEqual(slugsOf(tag(makeBook({ title: 'Old Machines: A Time Travel Story' }))), ['time-travel']);
});

test('a catalog source adds tags for groups the rules left empty', () => {
  const evidence = { openlibrary: { id: '/works/OL4W', subjects: ['Time travel'] } };
  const result = tag(makeBook({ title: 'Cargo', author: 'Zed Other', series: 'Star Freighters' }), { evidence });
  assert.deepEqual(slugsOf(result), ['science-fiction', 'space-opera', 'space-trade', 'time-travel']);
  assert.equal(tagOf(result, 'time-travel').source, 'openlibrary');
});

test('a catalog tag is medium confidence and a keyword tag is low confidence', () => {
  const evidence = { openlibrary: { id: '/works/OL5W', subjects: ['Fantasy fiction'] } };
  assert.equal(tagOf(tag(makeBook(), { evidence }), 'fantasy').confidence, 'medium');
  assert.equal(tagOf(tag(makeBook({ title: 'Space Opera Nights' })), 'space-opera').confidence, 'low');
});

test('a book nothing recognizes stays untagged', () => {
  assert.deepEqual(tag(makeBook({ title: 'Quiet Gardens', author: 'Eve Unknown' })).tags, []);
});

test('time loop wins over time travel when a title says time loop', () => {
  const result = tag(makeBook({ title: 'Again and Again: A Time Loop Time Travel Story' }));
  assert.deepEqual(slugsOf(result), ['time-loop']);
});

test('a time-loop series rule drops time travel from catalog subjects and keywords', () => {
  const evidence = { openlibrary: { id: '/works/OL6W', subjects: ['Time travel'] } };
  const result = tag(makeBook({ title: 'Loop One', series: 'Looping Realm' }), { evidence });
  assert.equal(tagOf(result, 'time-travel'), undefined);
  assert.equal(tagOf(result, 'time-loop').source, 'rule-series');
});

test('a time-travel rule still applies when no loop is present', () => {
  const result = tag(makeBook({ title: 'Old Machines: A Time Travel Story' }));
  assert.deepEqual(slugsOf(result), ['time-travel']);
});
