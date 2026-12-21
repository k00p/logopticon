// The two catalog sources, wired to a polite client each.

import { createPoliteClient } from './polite-client.js';
import { openLibrarySearchUrl, parseOpenLibrarySearch } from './open-library.js';
import { wikidataQueryUrl, parseWikidataGenres } from './wikidata.js';

const OPEN_LIBRARY_INTERVAL_MS = 500; // identified clients may use 3 requests a second; we use 2
const WIKIDATA_INTERVAL_MS = 5000; // each query costs seconds of server time; the limit is 60 s per minute

export function createLookupSources({ userAgent, fetch: fetchFn = globalThis.fetch, sleep, now = Date.now }) {
  const pause = sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const clientWith = (minIntervalMs) => createPoliteClient({ fetch: fetchFn, sleep: pause, now, userAgent, minIntervalMs });
  return [
    {
      name: 'openlibrary',
      client: clientWith(OPEN_LIBRARY_INTERVAL_MS),
      urlFor: openLibrarySearchUrl,
      parse: parseOpenLibrarySearch,
    },
    {
      name: 'wikidata',
      client: clientWith(WIKIDATA_INTERVAL_MS),
      urlFor: wikidataQueryUrl,
      parse: (json) => parseWikidataGenres(json),
    },
  ];
}
