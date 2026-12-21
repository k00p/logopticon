import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openLibrarySearchUrl, parseOpenLibrarySearch } from '../../../src/tags/catalog/open-library.js';
import { wikidataQueryUrl, parseWikidataGenres } from '../../../src/tags/catalog/wikidata.js';
import { lookupTitle } from '../../../src/tags/catalog/lookup-title.js';
import { makeBook } from '../helpers.js';

test('the lookup title drops a subtitle, a bracketed note and a series suffix', () => {
  assert.equal(lookupTitle('Loop One: A Time Loop Story'), 'Loop One');
  assert.equal(lookupTitle('Loop One (Looping Realm Book 1)'), 'Loop One');
  assert.equal(lookupTitle('Loop One [Digital Edition]'), 'Loop One');
  assert.equal(lookupTitle('Plain'), 'Plain');
});

test('the Open Library URL asks for the fields we use and the first author only', () => {
  const url = new URL(openLibrarySearchUrl(makeBook({ title: 'Loop One: Sub', author: 'Ada Prolific, Zed Other' })));
  assert.equal(url.hostname, 'openlibrary.org');
  assert.equal(url.pathname, '/search.json');
  assert.equal(url.searchParams.get('title'), 'Loop One');
  assert.equal(url.searchParams.get('author'), 'Ada Prolific');
  assert.equal(url.searchParams.get('fields'), 'key,title,author_name,subject');
});

const doc = (overrides) => ({ key: '/works/OL1W', title: 'Loop One', author_name: ['Ada Prolific'], subject: ['Time travel', 'Fantasy'], ...overrides });

test('the first search result with the same title and an overlapping author is the match', () => {
  const book = makeBook({ title: 'Loop One', author: 'Ada Prolific' });
  const json = { docs: [doc({ key: '/works/OL9W', title: 'Another Book' }), doc()] };
  assert.deepEqual(parseOpenLibrarySearch(json, book), { id: '/works/OL1W', subjects: ['time travel', 'fantasy'] });
});

test('title and author comparison ignores case and punctuation', () => {
  const book = makeBook({ title: 'LOOP, ONE!', author: 'ada  prolific' });
  assert.equal(parseOpenLibrarySearch({ docs: [doc()] }, book).id, '/works/OL1W');
});

test('a result by a different author is not a match', () => {
  const book = makeBook({ title: 'Loop One', author: 'Ada Prolific' });
  assert.equal(parseOpenLibrarySearch({ docs: [doc({ author_name: ['Someone Else'] })] }, book), null);
});

test('subjects are lowercased, deduplicated and capped', () => {
  const subject = ['Fantasy', 'fantasy', ...Array.from({ length: 200 }, (_, i) => `Topic ${i}`)];
  const parsed = parseOpenLibrarySearch({ docs: [doc({ subject })] }, makeBook({ title: 'Loop One', author: 'Ada Prolific' }));
  assert.equal(parsed.subjects.length, 100);
  assert.equal(parsed.subjects.filter((s) => s === 'fantasy').length, 1);
});

test('a result with no subjects still gives its ID so the lookup is remembered', () => {
  const parsed = parseOpenLibrarySearch({ docs: [doc({ subject: undefined })] }, makeBook({ title: 'Loop One', author: 'Ada Prolific' }));
  assert.deepEqual(parsed, { id: '/works/OL1W', subjects: [] });
});

test('the Wikidata query matches the English title and author labels exactly', () => {
  const url = new URL(wikidataQueryUrl(makeBook({ title: 'Loop "One"', author: 'Ada Prolific' })));
  assert.equal(url.hostname, 'query.wikidata.org');
  assert.equal(url.searchParams.get('format'), 'json');
  const query = url.searchParams.get('query');
  assert.match(query, /rdfs:label "Loop \\"One\\""@en/);
  assert.match(query, /rdfs:label "Ada Prolific"@en/);
  assert.match(query, /wdt:P136/);
});

test('Wikidata genres come back lowercased with the item ID', () => {
  const json = { results: { bindings: [
    { item: { value: 'http://www.wikidata.org/entity/Q42' }, genreLabel: { value: 'Science Fiction' } },
    { item: { value: 'http://www.wikidata.org/entity/Q42' }, genreLabel: { value: 'Cyberpunk' } },
  ] } };
  assert.deepEqual(parseWikidataGenres(json), { id: 'Q42', genres: ['science fiction', 'cyberpunk'] });
});

test('no Wikidata rows means no match', () => {
  assert.equal(parseWikidataGenres({ results: { bindings: [] } }), null);
});
