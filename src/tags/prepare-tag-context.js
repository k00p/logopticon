// Gets everything the bake needs to tag a library: the data files, plus catalog
// evidence from the cache. Online lookups only run when asked for; a cache that
// is missing or a catalog that is down never stops the bake.

import { csvParse } from 'd3-dsv';
import { toBook } from '../library/book.js';
import { loadTagData } from './load-tag-data.js';
import { booksNeedingLookup } from './books-needing-lookup.js';
import { loadEvidenceCache, saveEvidenceCache } from './catalog/evidence-cache.js';
import { fillEvidenceCache } from './catalog/fill-evidence-cache.js';

// options: { csvText, extraBooks?, dataDir, cacheDir, lookupSources?: [...], log }
// extraBooks (pool candidates) are looked up with the books.csv works.
// Pass lookupSources (see catalog/lookup-sources.js) to look up books the cache has not seen.
export async function prepareTagContext({ csvText, extraBooks = [], dataDir, cacheDir, lookupSources, log = () => {} }) {
  const data = await loadTagData(dataDir);
  const cache = await loadEvidenceCache(cacheDir);
  if (lookupSources) await lookUpInStages({ csvText, extraBooks, data, cache, cacheDir, lookupSources, log });
  return { ...data, evidenceFor: (book) => cache.evidenceFor(book) };
}

// Sources run one after another, so a later source only asks about books the
// earlier ones left without a confident genre family.
async function lookUpInStages({ csvText, extraBooks, data, cache, cacheDir, lookupSources, log }) {
  const books = [...csvParse(csvText).map(toBook), ...extraBooks];
  for (const source of lookupSources) {
    const wanted = booksNeedingLookup(books, { ...data, evidenceFor: (book) => cache.evidenceFor(book) });
    log(`${source.name}: ${wanted.length} works have no confident genre family yet.`);
    const stats = await fillEvidenceCache(wanted, {
      cache,
      sources: [source],
      onCheckpoint: () => saveEvidenceCache(cacheDir, cache),
      onProgress: (name, progress) => {
        if (progress.lookedUp % 50 === 0) log(`  ${name}: ${progress.lookedUp} looked up, ${progress.matched} matched, ${progress.failed} failed`);
      },
    });
    await saveEvidenceCache(cacheDir, cache);
    log(`${source.name} done: ${stats.lookedUp} asked, ${stats.matched} matched, ${stats.failed} failed${stats.stoppedEarly ? ', stopped early (service looked down)' : ''}.`);
  }
}
