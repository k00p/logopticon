// LOG-UI-006: explainable matcher, unknown terms, negation, and no silent drops.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createQueryCatalog, parseQuery, understandQuery, QUERY_KINDS,
} from '../src/query/query-matcher.js';
import { createQuerySession, queryKeyAction } from '../src/query/query-session.js';

const TAGS = [
  { slug: 'fantasy', name: 'Fantasy', group: 'family' },
  { slug: 'humorous', name: 'Humorous', group: 'tone' },
  { slug: 'cozy', name: 'Cozy', group: 'tone' },
];

const books = [
  {
    id: 0, title: 'Lantern Road', author: 'Ada Abbot', series: 'Lantern Cycle', narrator: 'Nia North',
    tagging: { tags: [{ slug: 'fantasy' }, { slug: 'humorous' }] },
  },
  {
    id: 1, title: 'Quiet Harbor', author: 'Bram Barlow', series: '', narrator: '',
    tagging: { tags: [{ slug: 'cozy' }] },
  },
  {
    id: 2, title: 'Iron Field', author: 'Cleo Castell', series: 'Field Notes', narrator: 'Nia North',
    tagging: { tags: [{ slug: 'fantasy' }] },
  },
];

const catalog = createQueryCatalog(books, TAGS);

function understood(text) {
  return understandQuery(text, catalog);
}

test('a tag term is understood and matches books that carry it', () => {
  const query = understood('fantasy');
  assert.equal(query.terms.length, 1);
  assert.equal(query.terms[0].kind, QUERY_KINDS.tag);
  assert.equal(query.terms[0].understood, true);
  assert.deepEqual([...query.matchingIds].sort(), [0, 2]);
  assert.match(query.readout, /Understood "fantasy" as tag Fantasy/);
});

test('a tone word is understood as tone, not as a plain tag', () => {
  const query = understood('humorous');
  assert.equal(query.terms[0].kind, QUERY_KINDS.tone);
  assert.deepEqual([...query.matchingIds], [0]);
  assert.match(query.readout, /Understood "humorous" as tone word Humorous/);
});

test('author, series, narrator and title text each match', () => {
  assert.equal(understood('Abbot').terms[0].kind, QUERY_KINDS.author);
  assert.deepEqual([...understood('Abbot').matchingIds], [0]);
  assert.equal(understood('Lantern Cycle').terms[0].kind, QUERY_KINDS.series);
  assert.equal(understood('"Lantern Cycle"').terms[0].quoted, true);
  assert.deepEqual([...understood('"Lantern Cycle"').matchingIds], [0]);
  assert.equal(understood('Nia').terms[0].kind, QUERY_KINDS.narrator);
  assert.deepEqual([...understood('Nia').matchingIds].sort(), [0, 2]);
  assert.equal(understood('Harbor').terms[0].kind, QUERY_KINDS.title);
  assert.deepEqual([...understood('Harbor').matchingIds], [1]);
});

test('an unknown term is listed and matches no book', () => {
  const query = understood('xyzzy');
  assert.equal(query.terms[0].understood, false);
  assert.equal(query.terms[0].kind, QUERY_KINDS.unknown);
  assert.equal(query.matchingIds.size, 0);
  assert.match(query.readout, /Did not understand "xyzzy"/);
});

test('not and nothing negate the next term', () => {
  const notFantasy = understood('not fantasy');
  assert.equal(notFantasy.terms[0].negated, true);
  assert.deepEqual([...notFantasy.matchingIds], [1]);
  assert.match(notFantasy.readout, /Understood not "fantasy" as tag Fantasy/);

  const nothingCozy = understood('nothing cozy');
  assert.equal(nothingCozy.terms[0].negated, true);
  assert.deepEqual([...nothingCozy.matchingIds].sort(), [0, 2]);
});

test('every typed term appears in the readout, including unknown ones', () => {
  const text = 'fantasy xyzzy not Harbor leftover';
  const parsed = parseQuery(text);
  const query = understood(text);
  assert.equal(parsed.terms.length, 4);
  assert.equal(query.terms.length, parsed.terms.length);
  for (const term of parsed.terms) {
    assert.match(query.readout, new RegExp(term.raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
  assert.match(query.readout, /Did not understand "xyzzy"/);
  assert.match(query.readout, /Did not understand "leftover"/);
});

test('a trailing not is kept as a term and is not dropped', () => {
  const parsed = parseQuery('fantasy not');
  const query = understood('fantasy not');
  assert.equal(parsed.terms.length, 2);
  assert.equal(query.terms.length, 2);
  assert.equal(query.terms[1].raw, 'not');
  assert.match(query.readout, /Did not understand "not"/);
});

test('Enter commits the draft and Esc clears it at the model level', () => {
  const session = createQuerySession();
  session.type('fantasy');
  assert.equal(session.draft, 'fantasy');
  assert.equal(session.committed, '');
  assert.equal(queryKeyAction('Enter'), 'commit');
  session.commit();
  assert.equal(session.committed, 'fantasy');
  session.type('cozy');
  assert.equal(session.committed, 'fantasy');
  assert.equal(queryKeyAction('Escape'), 'clear');
  session.clear();
  assert.equal(session.draft, '');
  assert.equal(session.committed, '');
});
