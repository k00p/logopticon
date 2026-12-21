// The lookup cache. Records are keyed by catalog ID (an Open Library work or a
// Wikidata item), and a separate table remembers which ID a book matched, or
// that it matched nothing. It lives outside the repo and the build folders, and
// it is never committed.

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { workKey } from '../normalize.js';

const CACHE_VERSION = 1;
const CACHE_FILE = 'evidence-cache.json';
const SOURCES = Object.freeze(['openlibrary', 'wikidata']);
const LABELS_FIELD = Object.freeze({ openlibrary: 'subjects', wikidata: 'genres' });

export function createEvidenceCache(saved = { matches: {}, records: {} }) {
  const matches = { ...saved.matches };
  const records = { ...saved.records };
  const matchKey = (source, book) => `${source}|${workKey(book.title, book.author)}`;
  const recordKey = (source, id) => `${source}:${id}`;

  return {
    hasLookedUp: (source, book) => matchKey(source, book) in matches,

    // result: { id, subjects | genres } or null when the catalog had no match.
    remember(source, book, result) {
      if (!result) {
        matches[matchKey(source, book)] = null;
        return;
      }
      const { id, ...record } = result;
      records[recordKey(source, id)] = record;
      matches[matchKey(source, book)] = id;
    },

    evidenceFor(book) {
      const evidence = {};
      for (const source of SOURCES) {
        const id = matches[matchKey(source, book)];
        const record = id ? records[recordKey(source, id)] : undefined;
        if (record) evidence[source] = { id, [LABELS_FIELD[source]]: record[LABELS_FIELD[source]] };
      }
      return Object.keys(evidence).length > 0 ? evidence : undefined;
    },

    toJSON: () => ({ version: CACHE_VERSION, matches, records }),
  };
}

export async function loadEvidenceCache(directory) {
  try {
    const saved = JSON.parse(await readFile(path.join(directory, CACHE_FILE), 'utf8'));
    return saved.version === CACHE_VERSION ? createEvidenceCache(saved) : createEvidenceCache();
  } catch {
    return createEvidenceCache();
  }
}

export async function saveEvidenceCache(directory, cache) {
  await mkdir(directory, { recursive: true });
  const target = path.join(directory, CACHE_FILE);
  const temporary = `${target}.${process.pid}.tmp`;
  await writeFile(temporary, JSON.stringify(cache.toJSON()));
  await rename(temporary, target);
}
