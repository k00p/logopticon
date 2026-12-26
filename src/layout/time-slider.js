// Time slider rules (LOG-UI-007). The slider covers only the years that have
// dated finishes. A book with no finish year stays undated. No year is invented.

import { BOOK } from './dimensions.js';
import { finishYearOf } from './lenses.js';

export const PARKED_BAY_ID = -1;
export const PARKED_Y = -BOOK.height;

export function datedYearsOf(books) {
  return [...new Set(books.map(finishYearOf).filter((year) => year !== undefined))].sort((a, b) => a - b);
}

export function datedYearRangeOf(books) {
  const years = datedYearsOf(books);
  if (years.length === 0) return undefined;
  return { min: years[0], max: years.at(-1) };
}

export function latestDatedYearOf(books) {
  return datedYearRangeOf(books)?.max;
}

export function clampTimeYear(year, books) {
  const range = datedYearRangeOf(books);
  if (!range) return undefined;
  const value = Number(year);
  if (!Number.isInteger(value)) return range.max;
  return Math.min(range.max, Math.max(range.min, value));
}

export function isUndated(book) {
  return finishYearOf(book) === undefined;
}

export function undatedCountOf(books) {
  return books.filter(isUndated).length;
}

export function isWaitingYear(book, timeYear) {
  const year = finishYearOf(book);
  return year !== undefined && timeYear !== undefined && year > timeYear;
}

export function isParkedBook(book) {
  return book?.bayId === PARKED_BAY_ID;
}

export function compareByFinishOrder(a, b) {
  return (
    String(a.dateFinished ?? '').localeCompare(String(b.dateFinished ?? ''))
    || String(a.title ?? '').localeCompare(String(b.title ?? ''))
    || a.id - b.id
  );
}

export function parkSlots(books) {
  const pitch = BOOK.thickness + BOOK.gap;
  return books.map((book, index) => ({
    bookId: book.id,
    bayId: PARKED_BAY_ID,
    position: [index * pitch, PARKED_Y, 0],
    rotationY: 0,
  }));
}

export function timeSliderReadout({ year, undatedCount }) {
  const yearText = year === undefined ? 'No dated finishes' : String(year);
  const noun = undatedCount === 1 ? 'read' : 'reads';
  return `${yearText} · Undated ${undatedCount} ${noun}`;
}
