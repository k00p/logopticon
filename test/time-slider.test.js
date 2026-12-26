// LOG-UI-007: the time slider covers only years with dated finishes, never
// invents a year, and keeps an honest undated count.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  clampTimeYear, compareByFinishOrder, datedYearRangeOf, datedYearsOf, isParkedBook, isWaitingYear,
  latestDatedYearOf, parkSlots, PARKED_BAY_ID, PARKED_Y, timeSliderReadout, undatedCountOf,
} from '../src/layout/time-slider.js';
import { finishYearOf } from '../src/layout/lenses.js';

function book(id, fields) {
  return {
    id,
    title: `Work ${id}`,
    dateFinished: '',
    ...fields,
  };
}

const books = [
  book(0, { dateFinished: '2024-06-01' }),
  book(1, { dateFinished: '2022-01-15' }),
  book(2, { dateFinished: '' }),
  book(3, { dateFinished: '2024-02-01' }),
  book(4, { dateFinished: '2026-12-01' }),
];

test('the slider range is the first and last years that have dated finishes', () => {
  assert.deepEqual(datedYearsOf(books), [2022, 2024, 2026]);
  assert.deepEqual(datedYearRangeOf(books), { min: 2022, max: 2026 });
  assert.equal(latestDatedYearOf(books), 2026);
});

test('a library with no dated finishes has no slider range', () => {
  const undated = [book(0, { dateFinished: '' }), book(1, { dateFinished: 'soon' })];
  assert.deepEqual(datedYearsOf(undated), []);
  assert.equal(datedYearRangeOf(undated), undefined);
  assert.equal(latestDatedYearOf(undated), undefined);
  assert.equal(clampTimeYear(2024, undated), undefined);
});

test('clamp keeps the slider inside the dated range and never invents a year', () => {
  assert.equal(clampTimeYear(2020, books), 2022);
  assert.equal(clampTimeYear(2025, books), 2025);
  assert.equal(clampTimeYear(2030, books), 2026);
  assert.equal(clampTimeYear('nope', books), 2026);
});

test('undated books stay undated and are counted, never given a year', () => {
  assert.equal(finishYearOf(books[2]), undefined);
  assert.equal(undatedCountOf(books), 1);
  assert.equal(isWaitingYear(books[2], 2022), false);
});

test('a dated book waits while its year is after the slider', () => {
  assert.equal(isWaitingYear(books[0], 2022), true);
  assert.equal(isWaitingYear(books[0], 2024), false);
  assert.equal(isWaitingYear(books[4], 2026), false);
});

test('finish order is the finish date, then title, then id', () => {
  const ordered = [...books.filter((item) => item.dateFinished)].sort(compareByFinishOrder);
  assert.deepEqual(ordered.map((item) => item.id), [1, 3, 0, 4]);
});

test('a parked book is marked by bay id -1', () => {
  assert.equal(isParkedBook({ bayId: PARKED_BAY_ID }), true);
  assert.equal(isParkedBook({ bayId: 3 }), false);
  assert.equal(isParkedBook(undefined), false);
});

test('waiting books park under the grid in unique slots', () => {
  const slots = parkSlots([books[0], books[4]]);
  assert.equal(slots.length, 2);
  assert.equal(slots[0].bayId, PARKED_BAY_ID);
  assert.equal(slots[0].position[1], PARKED_Y);
  assert.ok(PARKED_Y < 0);
  assert.notDeepEqual(slots[0].position, slots[1].position);
});

test('the readout names the year and the undated count', () => {
  assert.equal(timeSliderReadout({ year: 2024, undatedCount: 1 }), '2024 · Undated 1 read');
  assert.equal(timeSliderReadout({ year: 2024, undatedCount: 12 }), '2024 · Undated 12 reads');
  assert.equal(timeSliderReadout({ year: undefined, undatedCount: 3 }), 'No dated finishes · Undated 3 reads');
});
