import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankByNearness, nearAtLeast } from '../src/discovery/nearness.js';

const tagVocabulary = [
  { slug: 'fantasy', group: 'family' },
  { slug: 'science-fiction', group: 'family' },
  { slug: 'time-loop', group: 'trope' },
  { slug: 'academy', group: 'setting' },
  { slug: 'cyberpunk', group: 'subgenre' },
  { slug: 'grimdark', group: 'tone', signal: 'penalty' },
  { slug: 'audiobook', group: 'format' },
];
const tag = (slug, confidence = 'high', source = 'rule-series') => ({ slug, confidence, source });
const book = (id, tags) => ({ id, title: `Work ${id}`, tagging: { tags } });

const anchor = book(0, [tag('fantasy'), tag('time-loop'), tag('academy'), tag('audiobook', 'high', 'derived')]);
const sibling = book(1, [tag('fantasy'), tag('time-loop'), tag('academy')]);
const sureLoop = book(2, [tag('fantasy'), tag('time-loop')]);
const unsureLoop = book(3, [tag('fantasy'), tag('time-loop', 'low', 'keyword')]);
const grimLoop = book(4, [tag('fantasy'), tag('time-loop'), tag('grimdark')]);
const familyOnly = book(5, [tag('fantasy'), tag('cyberpunk')]);
const formatOnly = book(6, [tag('audiobook', 'high', 'derived')]);
const untagged = book(7, []);
const books = [anchor, sibling, sureLoop, unsureLoop, grimLoop, familyOnly, formatOnly, untagged];
const ranked = rankByNearness(anchor, books, tagVocabulary);
const scoreOf = (id) => ranked.find((entry) => entry.bookId === id)?.score ?? 0;

test('a book with the same authored tags is as near as it gets, and the anchor itself is left out', () => {
  assert.equal(scoreOf(1), 1);
  assert.equal(ranked[0].bookId, 1);
  assert.ok(!ranked.some((entry) => entry.bookId === 0));
});

test('nearness is sorted nearest first and stays between 0 and 1', () => {
  ranked.forEach((entry, index) => {
    assert.ok(entry.score > 0 && entry.score <= 1);
    if (index > 0) assert.ok(entry.score <= ranked[index - 1].score);
  });
});

test('a shared trope counts for more than a shared genre family', () => {
  assert.ok(scoreOf(2) > scoreOf(5));
});

test('a low-confidence tag counts for less than a sure one', () => {
  assert.ok(scoreOf(2) > scoreOf(3));
});

test('a penalty tag the anchor does not carry ranks a book lower', () => {
  assert.ok(scoreOf(2) > scoreOf(4));
  const grimTwin = book(8, grimLoop.tagging.tags);
  const fromGrim = rankByNearness(grimLoop, [...books, grimTwin], tagVocabulary);
  assert.equal(fromGrim.find((entry) => entry.bookId === 8).score, 1, 'no penalty when the anchor shares the tag');
});

test('format tags and untagged books never make a book near', () => {
  assert.equal(scoreOf(6), 0);
  assert.equal(scoreOf(7), 0);
});

test('the slider keeps only books at least that near, nearest first', () => {
  const kept = nearAtLeast(ranked, scoreOf(3));
  assert.deepEqual(kept, ranked.filter((entry) => entry.score >= scoreOf(3)).map((entry) => entry.bookId));
  assert.ok(kept.includes(3));
  assert.ok(!kept.includes(5));
  assert.deepEqual(nearAtLeast(ranked, 1.01), []);
});

test('among equally near books, the ones not yet finished come first', () => {
  const read = { ...book(10, sibling.tagging.tags), status: 'read' };
  const unread = { ...book(11, sibling.tagging.tags), status: 'owned-unread' };
  const order = rankByNearness(anchor, [anchor, read, unread], tagVocabulary).map((entry) => entry.bookId);
  assert.deepEqual(order, [11, 10]);
});

test('a candidate very near a previously offered book that was not finished ranks lower, and says which', () => {
  const dropped = { ...book(20, [tag('fantasy'), tag('time-loop'), tag('academy')]), status: 'dnf', recommendation: { verdict: 'dnf' } };
  const own = { ...book(21, [tag('fantasy'), tag('time-loop'), tag('academy')]), status: 'want' };
  const candidate = { ...book(22, own.tagging.tags), status: 'candidate' };
  const entries = rankByNearness(sureLoop, [sureLoop, dropped, own, candidate], tagVocabulary);
  const entry = (id) => entries.find((e) => e.bookId === id);
  assert.ok(entry(22).score < entry(21).score);
  assert.equal(entry(22).dnfEcho.bookId, 20);
  assert.equal(entry(21).dnfEcho, undefined, 'only candidates carry the echo');
});

test('a candidate that only shares a genre with a book he did not finish keeps its score', () => {
  const dropped = { ...book(30, [tag('fantasy'), tag('cyberpunk')]), status: 'dnf', recommendation: { verdict: 'dnf' } };
  const candidate = { ...book(31, sureLoop.tagging.tags), status: 'candidate' };
  const [entry] = rankByNearness(anchor, [anchor, dropped, candidate], tagVocabulary).filter((e) => e.bookId === 31);
  assert.equal(entry.dnfEcho, undefined);
  assert.equal(entry.score, scoreOf(2));
});
