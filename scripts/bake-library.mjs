#!/usr/bin/env node
// Bakes public/library.json from a books.csv reading log (read-only).
// Usage: npm run bake [-- --books path/to/books.csv] [--recommendations path] [--lookup] [--cache-dir dir]
// Default input: --books, else $BOOKS_CSV, else test/fixtures/play/books.csv.
// Other optional files sit beside books.csv and are read-only:
// recommendations.csv (candidate pool), status_events.csv and tag_overrides.csv (your edits).
//
// Tags come from data/ (rules, keywords, subject map) and from the lookup cache.
// Catalog lookups (Open Library, Wikidata) only run with --lookup or
// LOGOPTICON_LOOKUP=1, so CI and plain bakes work offline. The cache lives
// outside the repo: --cache-dir, $LOGOPTICON_CACHE_DIR, else ../logopticon-cache.
// Set LOGOPTICON_CONTACT to a URL or address for the lookup User-Agent.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { csvParse } from 'd3-dsv';
import { buildLibraryFile } from '../src/library/library-file.js';
import { toBook } from '../src/library/book.js';
import { joinPool } from '../src/library/candidate-pool.js';
import { prepareTagContext } from '../src/tags/prepare-tag-context.js';
import { createLookupSources } from '../src/tags/catalog/lookup-sources.js';
import { reportTagCoverage } from '../src/tags/report-tag-coverage.js';

const OUTPUT_PATH = path.resolve('public/library.json');
const DATA_DIR = path.resolve('data');
const DEFAULT_BOOKS = 'test/fixtures/play/books.csv';
const DEFAULT_CONTACT = 'https://github.com/k00p/logopticon';

const { values } = parseArgs({
  options: {
    books: { type: 'string' },
    recommendations: { type: 'string' },
    lookup: { type: 'boolean', default: false },
    'cache-dir': { type: 'string' },
  },
});
const booksInput = values.books ?? process.env.BOOKS_CSV ?? DEFAULT_BOOKS;
const booksPath = path.resolve(booksInput);
const recommendationsPath = path.resolve(values.recommendations ?? path.join(path.dirname(booksPath), 'recommendations.csv'));
const cacheDir = path.resolve(values['cache-dir'] ?? process.env.LOGOPTICON_CACHE_DIR ?? '../logopticon-cache');
const wantsLookup = values.lookup || process.env.LOGOPTICON_LOOKUP === '1';

let csvText;
try {
  csvText = await readFile(booksPath, 'utf8');
} catch (error) {
  console.error(`Could not read books.csv at ${booksPath}: ${error.message}`);
  console.error('Pass --books <path>, set BOOKS_CSV, or use the default test/fixtures/play/books.csv fixture.');
  process.exit(1);
}

const readOptional = (filePath) => readFile(filePath, 'utf8').catch(() => undefined);
const recommendationsCsv = await readOptional(recommendationsPath);
const statusEventsCsv = await readOptional(path.join(path.dirname(booksPath), 'status_events.csv'));
const tagOverridesCsv = await readOptional(path.join(path.dirname(booksPath), 'tag_overrides.csv'));
const workIdAliasesCsv = await readOptional(path.join(path.dirname(booksPath), 'work_id_aliases.csv'));
const found = (text) => (text ? 'found' : 'absent');
console.log(`Edit files: status_events.csv ${found(statusEventsCsv)}, tag_overrides.csv ${found(tagOverridesCsv)}, work_id_aliases.csv ${found(workIdAliasesCsv)}.`);
if (!recommendationsCsv) console.warn(`No recommendations.csv at ${recommendationsPath}: baking without a candidate pool.`);
const pool = joinPool(csvParse(csvText).map(toBook), recommendationsCsv);
console.log(describePool(pool.report));

const userAgent = `Logopticon/0.1 (reading history visualizer; contact: ${process.env.LOGOPTICON_CONTACT ?? DEFAULT_CONTACT})`;
const lookupSources = wantsLookup ? createLookupSources({ userAgent }) : undefined;
const extraBooks = pool.books.filter((book) => book.sources.includes('pool'));
const tagContext = await prepareTagContext({ csvText, extraBooks, dataDir: DATA_DIR, cacheDir, lookupSources, log: console.log });

const source = {
  booksCsv: publicPath(booksPath),
  recommendationsCsv: recommendationsCsv ? publicPath(recommendationsPath) : null,
  bakedAt: new Date().toISOString(),
};
const library = buildLibraryFile(csvText, source, tagContext, { recommendationsCsv, statusEventsCsv, tagOverridesCsv, workIdAliasesCsv });
await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
await writeFile(OUTPUT_PATH, JSON.stringify(library));
console.log(`Baked ${library.books.length} works -> ${OUTPUT_PATH}`);
console.log(reportTagCoverage(library));

// Store a repo-relative path, or the basename when the input sits outside the tree.
function publicPath(filePath) {
  const relative = path.relative(process.cwd(), filePath);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) return path.basename(filePath);
  return relative.split(path.sep).join('/');
}

// Counts only, plus titles of rows that did not match cleanly.
function describePool(report) {
  const lines = [`Candidate pool: ${report.live} live candidates, ${report.history} resolved rows matched to works, ${report.duplicates} duplicate urls dropped.`];
  if (report.alreadyInLog.length) lines.push(`  Offered but already in books.csv: ${report.alreadyInLog.join('; ')}`);
  if (report.titleOnlyMatches.length) lines.push(`  Title matches a work but the author does not: ${report.titleOnlyMatches.join('; ')}`);
  if (report.currentReadsAdded.length) lines.push(`  In progress but not in books.csv, added as current reads: ${report.currentReadsAdded.join('; ')}`);
  return lines.join('\n');
}
