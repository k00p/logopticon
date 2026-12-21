// Turns one books.csv row into a plain Book object. books.csv comes from
// your reading log and is read-only here; this module never writes it.

import { workIdOf } from './work-id.js';

export const STATUSES = Object.freeze(['read', 'reading', 'dnf', 'want', 'owned-unread']);
export const UNRATED = 0;

const LIST_SEPARATOR = ';';

export function toBook(row, id) {
  const status = row.status?.trim();
  if (!STATUSES.includes(status)) {
    throw new Error(`books.csv row ${id + 2} ("${row.title}") has unknown status "${row.status}"`);
  }
  return {
    id,
    title: clean(row.title),
    author: clean(row.author),
    series: clean(row.series),
    seriesNumber: clean(row.series_no),
    formats: splitList(row.format),
    sources: splitList(row.sources),
    status,
    rating: parseRating(row.rating),
    dateStarted: clean(row.date_started),
    dateFinished: clean(row.date_finished),
    narrator: clean(row.narrator),
    tags: splitList(row.tags),
    notes: clean(row.notes),
    audibleStatus: clean(row.audible_status),
    kindleStatus: clean(row.kindle_status),
    // The reading log's id for edits. A books.csv older
    // than that column has none, so the id is worked out from the row by the same rule.
    workId: clean(row.work_id) || workIdOf(row),
  };
}

function clean(value) {
  return (value ?? '').trim();
}

function splitList(value) {
  return clean(value).split(LIST_SEPARATOR).map((part) => part.trim()).filter(Boolean);
}

function parseRating(value) {
  const rating = Number.parseInt(clean(value), 10);
  return Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : UNRATED;
}

// First number in a series_no such as "3", "2.5" or "1-3"; Infinity sorts last.
export function seriesOrderOf(book) {
  const match = book.seriesNumber.match(/\d+(\.\d+)?/);
  return match ? Number.parseFloat(match[0]) : Number.POSITIVE_INFINITY;
}

// Surname of the first listed author, used for library-style shelving.
export function shelvingSurnameOf(book) {
  const firstAuthor = book.author.split(',')[0].trim();
  const words = firstAuthor.split(/\s+/).filter(Boolean);
  return words.length ? words[words.length - 1] : '';
}
