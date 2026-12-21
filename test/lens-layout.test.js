import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrange, LAYOUTS } from '../src/layout/layouts.js';
import { LENSES } from '../src/layout/lenses.js';
import { OFF_TOPIC_DISTRICT } from '../src/layout/living-layout.js';

const books = [
  {
    id: 0, title: 'Work 0', author: 'Ann Ames', series: '', seriesNumber: '', status: 'read',
    rating: 5, dateFinished: '2025-01-02', narrator: 'Ada Reader', formats: ['audible'],
    tagging: { tags: [{ slug: 'fantasy' }], placement: 'tagged' },
  },
  {
    id: 1, title: 'Work 1', author: 'Bo Brook', series: '', seriesNumber: '', status: 'reading',
    rating: 0, dateFinished: '', narrator: '', formats: ['kindle'],
    tagging: { tags: [{ slug: 'science-fiction' }], placement: 'tagged' },
  },
  {
    id: 2, title: 'Work 2', author: 'Cy Cole', series: '', seriesNumber: '', status: 'want',
    rating: 0, dateFinished: '', narrator: '', formats: ['audible', 'kindle'],
    tagging: { tags: [{ slug: 'fantasy' }], placement: 'tagged' },
  },
  {
    id: 3, title: 'Work 3', author: 'Dee Dunn', series: '', seriesNumber: '', status: 'dnf',
    rating: 1, dateFinished: '2024-05-05', narrator: 'Bo Voice', formats: [],
    tagging: { tags: [], placement: 'off-topic' },
  },
  {
    id: 4, title: 'Work 4', author: 'Eve East', series: '', seriesNumber: '', status: 'owned-unread',
    rating: 0, dateFinished: '', narrator: 'Ada Reader', formats: ['print'],
    tagging: { tags: [{ slug: 'fantasy' }], placement: 'tagged' },
  },
];

function districtOf(arrangement, book) {
  return arrangement.bays[arrangement.slots[book.id].bayId].districtId;
}

function assertEveryBookHasASlot(arrangement) {
  assert.equal(arrangement.slots.length, books.length);
  arrangement.slots.forEach((slot, index) => assert.equal(slot?.bookId, index));
  const places = arrangement.slots.map((slot) => slot.position.map((value) => value.toFixed(3)).join(','));
  assert.equal(new Set(places).size, places.length);
}

test('each v1 lens gives every book one slot on the tower', () => {
  for (const lens of [LENSES.rating, LENSES.year, LENSES.narrator, LENSES.format, LENSES.status]) {
    const arrangement = arrange(LAYOUTS.tower, { books, lens });
    assertEveryBookHasASlot(arrangement);
    assert.ok(arrangement.districts.length > 0, lens);
  }
});

test('rating, year, narrator and format keep honest missing-data districts', () => {
  const rating = arrange(LAYOUTS.tower, { books, lens: LENSES.rating });
  assert.equal(districtOf(rating, books[1]), 'unrated');
  assert.equal(rating.districts.find((d) => d.id === 'unrated').name, 'Unrated');

  const year = arrange(LAYOUTS.tower, { books, lens: LENSES.year });
  assert.equal(districtOf(year, books[1]), 'undated');
  assert.equal(year.districts.find((d) => d.id === 'undated').name, 'Undated');

  const narrator = arrange(LAYOUTS.tower, { books, lens: LENSES.narrator });
  assert.equal(districtOf(narrator, books[1]), 'no-narrator');
  assert.equal(narrator.districts.find((d) => d.id === 'no-narrator').name, 'No narrator');

  const format = arrange(LAYOUTS.tower, { books, lens: LENSES.format });
  assert.equal(districtOf(format, books[2]), 'multi');
  assert.equal(districtOf(format, books[3]), 'no-format');
});

test('status districts use plain English names', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, lens: LENSES.status });
  assert.equal(arrangement.districts.find((d) => d.id === 'status-dnf').name, 'Did not finish');
  assert.equal(districtOf(arrangement, books[3]), 'status-dnf');
});

test('toggled tags limit who stands in a lens district; the rest go to Off topic', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, lens: LENSES.rating, activeTags: ['fantasy'] });
  assert.equal(districtOf(arrangement, books[0]), 'rating-5');
  assert.equal(districtOf(arrangement, books[2]), 'unrated');
  assert.equal(districtOf(arrangement, books[1]), OFF_TOPIC_DISTRICT);
  assert.equal(districtOf(arrangement, books[3]), OFF_TOPIC_DISTRICT);
  assert.ok(arrangement.districts.some((d) => d.id === OFF_TOPIC_DISTRICT));
});

test('the Tags lens still keeps unmatched tagged books on the tower', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, lens: LENSES.tags, activeTags: ['fantasy'] });
  assert.equal(districtOf(arrangement, books[0]), 'fantasy');
  assert.equal(districtOf(arrangement, books[1]), undefined);
  assert.equal(districtOf(arrangement, books[3]), OFF_TOPIC_DISTRICT);
});

test('Radial regroups by a v1 lens and keeps floor sector names', () => {
  const arrangement = arrange(LAYOUTS.radial, { books, lens: LENSES.year });
  assertEveryBookHasASlot(arrangement);
  const names = arrangement.regions.filter((region) => region.kind === 'section').map((region) => region.name);
  assert.ok(names.includes('2025'));
  assert.ok(names.includes('Undated'));
  assert.equal(arrangement.regions.find((region) => region.kind === 'genre').name, 'Year');
});

test('Radial with the Tags lens stays the A to Z floor', () => {
  const tags = arrange(LAYOUTS.radial, { books, lens: LENSES.tags });
  const plain = arrange(LAYOUTS.radial, { books });
  assert.deepEqual(tags.slots, plain.slots);
  assert.equal(tags.districts.length, 0);
});

test('Radial with a lens still honours the tag filter', () => {
  const arrangement = arrange(LAYOUTS.radial, { books, lens: LENSES.status, activeTags: ['fantasy'] });
  assert.equal(districtOf(arrangement, books[1]), OFF_TOPIC_DISTRICT);
  assert.equal(districtOf(arrangement, books[0]), 'status-read');
});

test('a v1 lens leaves glyphs empty even when a book carries two toggled tags', () => {
  const overlapping = books.map((book, id) => (
    id === 0
      ? { ...book, tagging: { tags: [{ slug: 'fantasy' }, { slug: 'science-fiction' }], placement: 'tagged' } }
      : book
  ));
  const arrangement = arrange(LAYOUTS.tower, {
    books: overlapping, lens: LENSES.rating, activeTags: ['fantasy', 'science-fiction'],
  });
  assert.equal(arrangement.glyphs.size, 0);
  assert.equal(districtOf(arrangement, overlapping[0]), 'rating-5');
});
