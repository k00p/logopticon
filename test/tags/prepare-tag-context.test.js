import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { prepareTagContext } from '../../src/tags/prepare-tag-context.js';
import { createEvidenceCache, saveEvidenceCache } from '../../src/tags/catalog/evidence-cache.js';
import { tagBooks } from '../../src/tags/tag-books.js';
import { makeBook } from './helpers.js';

const csv = 'title,author,series,series_no,status,format\nQuiet Gardens,Eve Unknown,,,read,print\nLoop One,Ada Prolific,Looping Realm,1,read,audible\n';
const quiet = makeBook({ title: 'Quiet Gardens', author: 'Eve Unknown' });

async function dataDirectory() {
  const dir = await mkdtemp(path.join(tmpdir(), 'logopticon-data-'));
  await cp(new URL('../../data/tag-vocabulary.json', import.meta.url), path.join(dir, 'tag-vocabulary.json'));
  await cp(new URL('../fixtures/tags/rules.csv', import.meta.url), path.join(dir, 'tag-overrides.csv'));
  await cp(new URL('../fixtures/tags/keywords.csv', import.meta.url), path.join(dir, 'tag-keywords.csv'));
  await cp(new URL('../fixtures/tags/subject-map.csv', import.meta.url), path.join(dir, 'tag-subject-map.csv'));
  return dir;
}

test('with no cache and no lookups, the bake still tags from rules and keywords', async () => {
  const context = await prepareTagContext({ csvText: csv, dataDir: await dataDirectory(), cacheDir: '/nonexistent/cache' });
  assert.equal(context.evidenceFor(quiet), undefined);
  const [first, second] = tagBooks([quiet, makeBook({ title: 'Loop One', author: 'Ada Prolific', series: 'Looping Realm' }, 1)], context);
  assert.equal(first.placement, 'off-topic');
  assert.ok(second.tags.some((tag) => tag.slug === 'time-loop'));
});

test('a cache that is present is used offline, with no lookups', async () => {
  const cacheDir = await mkdtemp(path.join(tmpdir(), 'logopticon-cache-'));
  const cache = createEvidenceCache();
  cache.remember('openlibrary', quiet, { id: '/works/OL1W', subjects: ['science fiction'] });
  await saveEvidenceCache(cacheDir, cache);
  const context = await prepareTagContext({ csvText: csv, dataDir: await dataDirectory(), cacheDir });
  const [tagging] = tagBooks([quiet], context);
  assert.ok(tagging.tags.some((tag) => tag.slug === 'science-fiction' && tag.source === 'openlibrary'));
  assert.deepEqual(tagging.catalogIds, { openlibrary: '/works/OL1W' });
});

test('lookups run only for books without a family, and the answers are saved to the cache', async () => {
  const cacheDir = await mkdtemp(path.join(tmpdir(), 'logopticon-cache-'));
  const asked = [];
  const lookupSources = [{
    name: 'openlibrary',
    client: { isOpen: () => false, getJson: async (url) => { asked.push(url); return { outcome: 'ok', json: { hit: true } }; } },
    urlFor: (book) => book.title,
    parse: () => ({ id: '/works/OL7W', subjects: ['fantasy fiction'] }),
  }];
  const lines = [];
  const context = await prepareTagContext({ csvText: csv, dataDir: await dataDirectory(), cacheDir, lookupSources, log: (line) => lines.push(line) });
  assert.deepEqual(asked, ['Quiet Gardens']);
  assert.ok(context.evidenceFor(quiet).openlibrary);
  const again = await prepareTagContext({ csvText: csv, dataDir: await dataDirectory(), cacheDir });
  assert.ok(again.evidenceFor(quiet).openlibrary, 'saved to the cache file');
  assert.match(lines.join('\n'), /openlibrary: 1 works have no confident genre family/);
});

test('a catalog that fails every time leaves the bake working without evidence', async () => {
  const cacheDir = await mkdtemp(path.join(tmpdir(), 'logopticon-cache-'));
  const lookupSources = [{
    name: 'openlibrary',
    client: { isOpen: () => false, getJson: async () => ({ outcome: 'failed' }) },
    urlFor: (book) => book.title,
    parse: () => null,
  }];
  const context = await prepareTagContext({ csvText: csv, dataDir: await dataDirectory(), cacheDir, lookupSources });
  assert.equal(context.evidenceFor(quiet), undefined);
});

test('a later source is only asked about books the earlier source left without a family', async () => {
  const cacheDir = await mkdtemp(path.join(tmpdir(), 'logopticon-cache-'));
  const asked = { first: [], second: [] };
  const sourceNamed = (name, key, subjects) => ({
    name,
    client: { isOpen: () => false, getJson: async (url) => { asked[key].push(url); return { outcome: 'ok', json: {} }; } },
    urlFor: (book) => book.title,
    parse: () => subjects && { id: `${name}-1`, ...subjects },
  });
  const twoBooks = `${csv}Dusk Harbor,Fay Nobody,,,read,print\n`;
  const first = sourceNamed('openlibrary', 'first', { subjects: ['science fiction'] });
  first.parse = (json, book) => (book.title === 'Quiet Gardens' ? { id: '/works/OL1W', subjects: ['science fiction'] } : null);
  const second = sourceNamed('wikidata', 'second', null);
  await prepareTagContext({ csvText: twoBooks, dataDir: await dataDirectory(), cacheDir, lookupSources: [first, second] });
  assert.deepEqual(asked.first.sort(), ['Dusk Harbor', 'Quiet Gardens']);
  assert.deepEqual(asked.second, ['Dusk Harbor']);
});
