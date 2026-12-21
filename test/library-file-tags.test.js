import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildLibraryFile } from '../src/library/library-file.js';
import { LIBRARY_FILE_VERSION } from '../src/library/library-format.js';
import { vocabulary, rules, keywords, subjectMap } from './tags/helpers.js';

const csv = readFileSync(new URL('./fixtures/books-sample.csv', import.meta.url), 'utf8');
const tagContext = { vocabulary, rules, keywords, subjectMap, evidenceFor: () => undefined };
const library = buildLibraryFile(csv, { booksCsv: 'fixture' }, tagContext);

test('the library file is version 7, which carries tags, candidates and edits but no radial layout', () => {
  assert.equal(LIBRARY_FILE_VERSION, 7);
  assert.equal(library.version, 7);
  assert.equal(library.candidateCount, 0, 'no recommendations file, no pool');
});

test('live candidates join after the log books and are tagged by the same pipeline, reason included', () => {
  const recommendations = [
    'recommended_on,title,author,series,series_no,format,plus_included,url,why,verdict,verdict_on,notes',
    '2026-12-01,Zed Unknown,Nobody Known,,,audible,yes,https://www.audible.com/pd/Zed-Audiobook/B0ZZZZZZZ1,"A true time loop.",offered,,',
  ].join('\n');
  const pooled = buildLibraryFile(csv, { booksCsv: 'fixture' }, tagContext, { recommendationsCsv: recommendations });
  assert.equal(pooled.candidateCount, 1);
  assert.equal(pooled.books.length, library.books.length + 1);
  const candidate = pooled.books.at(-1);
  assert.equal(candidate.status, 'candidate');
  assert.equal(candidate.id, library.books.length);
  assert.ok(candidate.tagging.tags.some((tag) => tag.slug === 'time-loop' && tag.source === 'keyword'));
  assert.deepEqual(pooled.statusCounts, library.statusCounts, 'status counts stay his own');
});

test('the browser lays out every layout itself, so the file holds no shelf positions', () => {
  for (const key of ['camp', 'regions', 'bays']) assert.equal(key in library, false, key);
  for (const book of library.books) {
    for (const key of ['bayId', 'position', 'rotationY']) assert.equal(key in book, false, `${book.title} ${key}`);
  }
});

test('every book carries a tagging and a placement, so every book can be placed', () => {
  assert.equal(library.books.length, 8);
  for (const book of library.books) {
    assert.ok(Array.isArray(book.tagging.tags), book.title);
    assert.ok(['tagged', 'off-topic'].includes(book.tagging.placement), book.title);
  }
});

test('the raw books.csv tags stay on the book beside the baked tagging', () => {
  assert.ok(library.books.every((book) => Array.isArray(book.tags)));
});

test('the file names every tag once, with no per-book data', () => {
  assert.equal(library.tagVocabulary.length, 66);
  assert.deepEqual(Object.keys(library.tagVocabulary[0]).sort(), ['group', 'name', 'slug']);
});

test('avoid and penalty tags carry their signal, so the toggles can dim them', () => {
  const signalOf = (slug) => library.tagVocabulary.find((tag) => tag.slug === slug).signal;
  assert.equal(signalOf('grimdark'), 'penalty');
  assert.equal(signalOf('frenetic'), 'avoid');
});

test('the file names each tag group, genre families first', () => {
  assert.deepEqual(library.tagGroups[0], { id: 'family', name: 'Genre families' });
  assert.equal(library.tagGroups.length, 7);
});

test('a fixture series rule reaches the baked book', () => {
  const loop = library.books.find((book) => book.series === 'Looping');
  assert.ok(loop);
  const slugs = library.books.flatMap((book) => book.tagging.tags.map((tag) => tag.slug));
  assert.ok(slugs.includes('standalone'));
});

test('tagging summary counts are in the file for the bake report', () => {
  const { tagged, offTopic } = library.tagCounts;
  assert.equal(tagged + offTopic, library.books.length);
});

test('John\'s tag overrides win in the baked tags, and his status events, under any old id, become the book\'s history', () => {
  const [first] = library.books;
  const workId = 'made up|work|';
  const withId = csv.replace(/\n/, ',work_id\n').split('\n').map((line, index) => (index === 1 ? `${line},${workId}` : index > 1 && line ? `${line},` : line)).join('\n');
  const edited = buildLibraryFile(withId, { booksCsv: 'fixture' }, tagContext, {
    tagOverridesCsv: `work_id,tag,action,date,source,note\n${workId},cozy,add,2026-12-13,logopticon,\n`,
    statusEventsCsv: `work_id,status,date,source,note\n${workId},reading,2026-12-13,logopticon,again\nOld Title|Work|,want,2026-12-01,logopticon,\n`,
    workIdAliasesCsv: `old_work_id,new_work_id\nold title|work|,${workId}\n`,
  });
  const book = edited.books[0];
  assert.equal(book.title, first.title);
  assert.equal(book.workId, workId);
  assert.ok(book.tagging.tags.some((tag) => tag.slug === 'cozy' && tag.source === 'override'));
  assert.deepEqual(book.statusHistory.map((event) => event.date), ['2026-12-01', '2026-12-13']);
  assert.equal('statusHistory' in edited.books[1], false);
});
