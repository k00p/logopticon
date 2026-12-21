// The candidate pool (vision phase D2). The reading log repository owns
// data/recommendations.csv; it is read-only here. The contract:
// - A row is a live candidate when its verdict is `offered` and no work in
//   books.csv has the same normalized title and author.
// - Any other verdict, including free-text ones, is resolved. `in-progress`
//   rows are current reads; `dnf` and `pretty-good` rows are history.
// - Rows dedupe on url, and the newest recommended_on wins.
// - `plus_included` is a snapshot as of recommended_on, never a live price.
// Candidates join after his own books, so every one of his books keeps its id.

import { csvParse } from 'd3-dsv';
import { workKey, normalizeName } from '../tags/normalize.js';

export const CANDIDATE_STATUS = 'candidate';
export const VERDICTS = Object.freeze({ offered: 'offered', inProgress: 'in-progress', dnf: 'dnf' });
const CURRENT_READ_STATUS = 'reading';
const SOURCE_NAME = 'Pool';
const POOL_SOURCE = 'pool';
const ASIN_PATTERN = /\/([A-Z0-9]{10})(?:[/?#]|$)/;

// Returns { books, report }: his books (with any matching recommendation
// attached), then live candidates, then in-progress rows not yet in his log.
export function joinPool(books, recommendationsCsvText) {
  const report = { live: 0, duplicates: 0, alreadyInLog: [], titleOnlyMatches: [], currentReadsAdded: [], history: 0 };
  if (!recommendationsCsvText) return { books, report };
  const { rows, duplicates } = dedupeOnUrl(csvParse(recommendationsCsvText).map(toRecommendation));
  report.duplicates = duplicates;
  const workByKey = new Map(books.map((book) => [workKey(book.title, book.author), book]));
  const titles = new Set(books.map((book) => normalizeName(book.title)));
  const attached = new Map();
  const candidates = [];
  const currentReads = [];
  for (const recommendation of rows) {
    const work = workByKey.get(workKey(recommendation.title, recommendation.author));
    const isOffered = recommendation.verdict === VERDICTS.offered;
    if (work) {
      attached.set(work.id, recommendation);
      if (isOffered) report.alreadyInLog.push(recommendation.title);
      else report.history += 1;
      continue;
    }
    if (titles.has(normalizeName(recommendation.title))) report.titleOnlyMatches.push(recommendation.title);
    if (isOffered) candidates.push(recommendation);
    else if (recommendation.verdict === VERDICTS.inProgress) currentReads.push(recommendation);
  }
  report.live = candidates.length;
  report.currentReadsAdded = currentReads.map((recommendation) => recommendation.title);
  const own = books.map((book) => (attached.has(book.id) ? { ...book, recommendation: attached.get(book.id) } : book));
  const joined = [
    ...candidates.map((recommendation) => ({ recommendation, status: CANDIDATE_STATUS })),
    ...currentReads.map((recommendation) => ({ recommendation, status: CURRENT_READ_STATUS })),
  ].map(({ recommendation, status }, index) => bookOf(recommendation, books.length + index, status));
  return { books: [...own, ...joined], report };
}

function toRecommendation(row) {
  const round = clean(row.recommended_on);
  const url = clean(row.url);
  return {
    round,
    source: `${SOURCE_NAME}, round ${round}`,
    title: clean(row.title),
    author: clean(row.author),
    series: clean(row.series),
    seriesNumber: clean(row.series_no),
    format: clean(row.format),
    plusIncluded: clean(row.plus_included).toLowerCase(),
    url,
    asin: url.match(ASIN_PATTERN)?.[1] ?? '',
    why: clean(row.why),
    verdict: clean(row.verdict).toLowerCase(),
    verdictOn: clean(row.verdict_on),
    notes: clean(row.notes),
  };
}

// ISO dates sort as text, so the newest round wins; a later row wins a tie.
function dedupeOnUrl(rows) {
  const byUrl = new Map();
  for (const row of rows) {
    const key = row.url || workKey(row.title, row.author);
    const kept = byUrl.get(key);
    if (!kept || row.round >= kept.round) byUrl.set(key, row);
  }
  return { rows: [...byUrl.values()], duplicates: rows.length - byUrl.size };
}

// The same Book shape as books.csv rows (library/book.js), so tagging and
// layout treat a candidate like any other book.
function bookOf(recommendation, id, status) {
  const { title, author, series, seriesNumber, format } = recommendation;
  return {
    id, title, author, series, seriesNumber,
    formats: format ? [format] : [], sources: [POOL_SOURCE], status, rating: 0,
    dateStarted: '', dateFinished: '', narrator: '', tags: [], notes: recommendation.notes,
    audibleStatus: '', kindleStatus: '', recommendation,
  };
}

function clean(value) {
  return (value ?? '').trim();
}
