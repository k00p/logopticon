import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createEvidenceCache, loadEvidenceCache, saveEvidenceCache } from '../../../src/tags/catalog/evidence-cache.js';
import { fillEvidenceCache } from '../../../src/tags/catalog/fill-evidence-cache.js';
import { makeBook } from '../helpers.js';

const book = makeBook({ title: 'Loop One', author: 'Ada Prolific' });
const other = makeBook({ title: 'Quiet Gardens', author: 'Eve Unknown' }, 1);

test('an unseen book is unknown; a remembered miss is a known none', () => {
  const cache = createEvidenceCache();
  assert.equal(cache.hasLookedUp('openlibrary', book), false);
  cache.remember('openlibrary', book, null);
  assert.equal(cache.hasLookedUp('openlibrary', book), true);
  assert.equal(cache.evidenceFor(book), undefined);
});

test('records are keyed by catalog ID and shared by every book that points at them', () => {
  const cache = createEvidenceCache();
  cache.remember('openlibrary', book, { id: '/works/OL1W', subjects: ['fantasy'] });
  cache.remember('wikidata', book, { id: 'Q42', genres: ['cyberpunk'] });
  assert.deepEqual(cache.evidenceFor(book), {
    openlibrary: { id: '/works/OL1W', subjects: ['fantasy'] },
    wikidata: { id: 'Q42', genres: ['cyberpunk'] },
  });
  assert.deepEqual(Object.keys(cache.toJSON().records).sort(), ['openlibrary:/works/OL1W', 'wikidata:Q42']);
});

test('the cache round-trips through a file outside the repo', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'logopticon-cache-'));
  const cache = createEvidenceCache();
  cache.remember('openlibrary', book, { id: '/works/OL1W', subjects: ['fantasy'] });
  await saveEvidenceCache(dir, cache);
  const loaded = await loadEvidenceCache(dir);
  assert.deepEqual(loaded.evidenceFor(book).openlibrary.subjects, ['fantasy']);
});

test('a missing cache directory gives an empty cache', async () => {
  const cache = await loadEvidenceCache('/nonexistent/logopticon-cache');
  assert.equal(cache.hasLookedUp('openlibrary', book), false);
});

test('a damaged or old-version cache file is ignored, not fatal', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'logopticon-cache-'));
  await writeFile(path.join(dir, 'evidence-cache.json'), '{not json');
  assert.equal((await loadEvidenceCache(dir)).hasLookedUp('openlibrary', book), false);
  await writeFile(path.join(dir, 'evidence-cache.json'), JSON.stringify({ version: 0, matches: { x: 1 } }));
  assert.equal((await loadEvidenceCache(dir)).hasLookedUp('openlibrary', book), false);
});

test('saving leaves a complete file and no temp file behind', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'logopticon-cache-'));
  await saveEvidenceCache(dir, createEvidenceCache());
  JSON.parse(await readFile(path.join(dir, 'evidence-cache.json'), 'utf8'));
  const { readdir } = await import('node:fs/promises');
  assert.deepEqual(await readdir(dir), ['evidence-cache.json']);
});

function fakeSource(name, replies) {
  const asked = [];
  return {
    name,
    asked,
    client: {
      isOpen: () => false,
      getJson: async (url) => { asked.push(url); return replies.shift() ?? { outcome: 'failed' }; },
    },
    urlFor: (b) => `https://${name}.test/${b.title}`,
    parse: (json) => (json.found ? { id: `${name}-id`, ...json.record } : null),
  };
}

test('only books the cache has not seen are looked up', async () => {
  const cache = createEvidenceCache();
  cache.remember('openlibrary', book, null);
  const source = fakeSource('openlibrary', [{ outcome: 'ok', json: { found: true, record: { subjects: ['x'] } } }]);
  const stats = await fillEvidenceCache([book, other], { cache, sources: [source] });
  assert.deepEqual(source.asked, ['https://openlibrary.test/Quiet Gardens']);
  assert.equal(stats.lookedUp, 1);
  assert.equal(stats.matched, 1);
});

test('a missing answer is remembered, a failed one is not', async () => {
  const cache = createEvidenceCache();
  const source = fakeSource('openlibrary', [{ outcome: 'missing' }, { outcome: 'failed' }]);
  const stats = await fillEvidenceCache([book, other], { cache, sources: [source] });
  assert.equal(cache.hasLookedUp('openlibrary', book), true);
  assert.equal(cache.hasLookedUp('openlibrary', other), false);
  assert.equal(stats.failed, 1);
});

test('an answer with no match is remembered as none', async () => {
  const cache = createEvidenceCache();
  const source = fakeSource('wikidata', [{ outcome: 'ok', json: { found: false } }]);
  await fillEvidenceCache([book], { cache, sources: [source] });
  assert.equal(cache.hasLookedUp('wikidata', book), true);
  assert.equal(cache.evidenceFor(book), undefined);
});

test('an open circuit stops the run for that source', async () => {
  const cache = createEvidenceCache();
  const source = fakeSource('openlibrary', []);
  source.client.isOpen = () => true;
  const stats = await fillEvidenceCache([book, other], { cache, sources: [source] });
  assert.equal(source.asked.length, 0);
  assert.equal(stats.stoppedEarly, true);
});

test('the checkpoint callback runs every few lookups so a long run can be resumed', async () => {
  const cache = createEvidenceCache();
  const source = fakeSource('openlibrary', Array.from({ length: 5 }, () => ({ outcome: 'missing' })));
  const books = Array.from({ length: 5 }, (_, i) => makeBook({ title: `T${i}`, author: 'A' }, i));
  let checkpoints = 0;
  await fillEvidenceCache(books, { cache, sources: [source], checkpointEvery: 2, onCheckpoint: async () => { checkpoints += 1; } });
  assert.equal(checkpoints, 2);
});
