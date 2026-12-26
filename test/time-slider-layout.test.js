// LOG-UI-007: as the slider advances, dated finishes rise into year shelves.
// Future years stay empty. Undated reads stay in Undated.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrange, LAYOUTS } from '../src/layout/layouts.js';
import { LENSES } from '../src/layout/lenses.js';
import { PARKED_BAY_ID, PARKED_Y } from '../src/layout/time-slider.js';
import { OFF_TOPIC_DISTRICT } from '../src/layout/living-layout.js';

const books = [
  {
    id: 0, title: 'Work 0', author: 'Ann Ames', series: '', seriesNumber: '', status: 'read',
    rating: 5, dateFinished: '2023-03-01', narrator: 'Ada Reader', formats: ['kindle'],
    tagging: { tags: [{ slug: 'fantasy' }], placement: 'tagged' },
  },
  {
    id: 1, title: 'Work 1', author: 'Bo Brook', series: '', seriesNumber: '', status: 'read',
    rating: 4, dateFinished: '2024-08-01', narrator: '', formats: ['kindle'],
    tagging: { tags: [{ slug: 'fantasy' }], placement: 'tagged' },
  },
  {
    id: 2, title: 'Work 2', author: 'Cy Cole', series: '', seriesNumber: '', status: 'read',
    rating: 3, dateFinished: '2025-01-02', narrator: '', formats: ['print'],
    tagging: { tags: [{ slug: 'science-fiction' }], placement: 'tagged' },
  },
  {
    id: 3, title: 'Work 3', author: 'Dee Dunn', series: '', seriesNumber: '', status: 'want',
    rating: 0, dateFinished: '', narrator: '', formats: ['kindle'],
    tagging: { tags: [{ slug: 'fantasy' }], placement: 'tagged' },
  },
  {
    id: 4, title: 'Work 4', author: 'Eve East', series: '', seriesNumber: '', status: 'read',
    rating: 5, dateFinished: '2024-01-10', narrator: '', formats: ['audible'],
    tagging: { tags: [{ slug: 'fantasy' }], placement: 'tagged' },
  },
];

function districtOf(arrangement, book) {
  const slot = arrangement.slots[book.id];
  if (slot.bayId === PARKED_BAY_ID) return 'parked';
  return arrangement.bays[slot.bayId].districtId;
}

function yearDistricts(arrangement) {
  return arrangement.districts.filter((district) => district.id.startsWith('year-')).map((district) => district.id);
}

function assertEveryBookHasASlot(arrangement) {
  assert.equal(arrangement.slots.length, books.length);
  arrangement.slots.forEach((slot, index) => assert.equal(slot?.bookId, index));
  const places = arrangement.slots.map((slot) => slot.position.map((value) => value.toFixed(3)).join(','));
  assert.equal(new Set(places).size, places.length);
}

test('at the latest year every dated finish stands in its year and undated stays in Undated', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, lens: LENSES.year, timeYear: 2025 });
  assertEveryBookHasASlot(arrangement);
  assert.deepEqual(yearDistricts(arrangement), ['year-2025', 'year-2024', 'year-2023']);
  assert.equal(districtOf(arrangement, books[0]), 'year-2023');
  assert.equal(districtOf(arrangement, books[2]), 'year-2025');
  assert.equal(districtOf(arrangement, books[3]), 'undated');
  assert.equal(arrangement.districts.find((district) => district.id === 'undated').workCount, 1);
});

test('an earlier year leaves later years empty and parks those dated books under the grid', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, lens: LENSES.year, timeYear: 2023 });
  assertEveryBookHasASlot(arrangement);
  assert.deepEqual(yearDistricts(arrangement), ['year-2023']);
  assert.equal(districtOf(arrangement, books[0]), 'year-2023');
  assert.equal(districtOf(arrangement, books[1]), 'parked');
  assert.equal(districtOf(arrangement, books[2]), 'parked');
  assert.equal(districtOf(arrangement, books[4]), 'parked');
  assert.equal(arrangement.slots[1].position[1], PARKED_Y);
  assert.equal(districtOf(arrangement, books[3]), 'undated');
});

test('advancing one year raises that year and leaves later years empty', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, lens: LENSES.year, timeYear: 2024 });
  assert.deepEqual(yearDistricts(arrangement), ['year-2024', 'year-2023']);
  assert.equal(districtOf(arrangement, books[1]), 'year-2024');
  assert.equal(districtOf(arrangement, books[4]), 'year-2024');
  assert.equal(districtOf(arrangement, books[2]), 'parked');
});

test('year shelves keep finish order', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, lens: LENSES.year, timeYear: 2025 });
  const year2024 = books.filter((book) => districtOf(arrangement, book) === 'year-2024');
  const slots = year2024.map((book) => arrangement.slots[book.id]);
  const ordered = [...year2024].sort((a, b) => a.dateFinished.localeCompare(b.dateFinished));
  assert.deepEqual(ordered.map((book) => book.id), [4, 1]);
  assert.ok(slots[0].bayId <= slots[1].bayId);
});

test('the radial Year floor follows the same slider rule', () => {
  const arrangement = arrange(LAYOUTS.radial, { books, lens: LENSES.year, timeYear: 2023 });
  assertEveryBookHasASlot(arrangement);
  const names = arrangement.regions.filter((region) => region.kind === 'section').map((region) => region.name);
  assert.ok(names.includes('2023'));
  assert.ok(names.includes('Undated'));
  assert.equal(names.includes('2024'), false);
  assert.equal(names.includes('2025'), false);
  assert.equal(districtOf(arrangement, books[3]), 'undated');
});

test('a tag filter still sends misses to Off topic while the slider is set', () => {
  const arrangement = arrange(LAYOUTS.tower, {
    books, lens: LENSES.year, timeYear: 2025, activeTags: ['fantasy'],
  });
  assert.equal(districtOf(arrangement, books[0]), 'year-2023');
  assert.equal(districtOf(arrangement, books[2]), OFF_TOPIC_DISTRICT);
  assert.equal(districtOf(arrangement, books[3]), 'undated');
});

test('an early slider year parks later-year books even when a tag filter sends them to Off topic', () => {
  const arrangement = arrange(LAYOUTS.tower, {
    books, lens: LENSES.year, timeYear: 2023, activeTags: ['fantasy'],
  });
  assertEveryBookHasASlot(arrangement);
  assert.equal(districtOf(arrangement, books[0]), 'year-2023');
  assert.equal(districtOf(arrangement, books[2]), 'parked');
  assert.equal(districtOf(arrangement, books[1]), 'parked');
  assert.equal(arrangement.districts.some((district) => district.id === OFF_TOPIC_DISTRICT), false);
});

test('an early slider year parks later-year books even when a query filter sends them to Off topic', () => {
  const arrangement = arrange(LAYOUTS.tower, {
    books, lens: LENSES.year, timeYear: 2023, queryIds: new Set([0, 3]),
  });
  assertEveryBookHasASlot(arrangement);
  assert.equal(districtOf(arrangement, books[0]), 'year-2023');
  assert.equal(districtOf(arrangement, books[1]), 'parked');
  assert.equal(districtOf(arrangement, books[2]), 'parked');
  assert.equal(districtOf(arrangement, books[4]), 'parked');
  assert.equal(arrangement.slots[2].bayId, PARKED_BAY_ID);
});

test('the Near district still keeps a later-year book on the plane', () => {
  const arrangement = arrange(LAYOUTS.tower, {
    books, lens: LENSES.year, timeYear: 2023,
    near: { anchorId: 1, bookIds: [1] },
  });
  assert.equal(districtOf(arrangement, books[1]), 'near');
  assert.equal(districtOf(arrangement, books[2]), 'parked');
});

test('the Year lens without a slider year still shows every dated year', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, lens: LENSES.year });
  assert.deepEqual(yearDistricts(arrangement), ['year-2025', 'year-2024', 'year-2023']);
  assert.equal(districtOf(arrangement, books[2]), 'year-2025');
});
