import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  districtIdOf, districtsOf, LENSES, lensLabel, OTHER_NARRATORS_DISTRICT, TOP_NARRATOR_COUNT,
} from '../src/layout/lenses.js';

function book(id, fields) {
  return {
    id,
    title: `Work ${id}`,
    author: 'Ann Ames',
    series: '',
    seriesNumber: '',
    formats: ['kindle'],
    status: 'read',
    rating: 4,
    dateFinished: '2024-06-01',
    narrator: 'Ada Reader',
    tagging: { tags: [{ slug: 'fantasy' }], placement: 'tagged' },
    ...fields,
  };
}

test('lens labels are plain English', () => {
  assert.equal(lensLabel(LENSES.tags), 'Tags');
  assert.equal(lensLabel(LENSES.rating), 'Rating');
  assert.equal(lensLabel(LENSES.year), 'Year');
  assert.equal(lensLabel(LENSES.narrator), 'Narrator');
  assert.equal(lensLabel(LENSES.format), 'Format');
  assert.equal(lensLabel(LENSES.status), 'Status');
});

test('the rating lens runs from 5 stars to 1 star and keeps Unrated honest', () => {
  const books = [
    book(0, { rating: 5 }),
    book(1, { rating: 3 }),
    book(2, { rating: 0 }),
    book(3, { rating: 1 }),
  ];
  assert.deepEqual(districtsOf(LENSES.rating, books).map((d) => d.name), ['5 stars', '3 stars', '1 star', 'Unrated']);
  assert.equal(districtIdOf(LENSES.rating, books[2], books), 'unrated');
  assert.equal(districtIdOf(LENSES.rating, books[0], books), 'rating-5');
});

test('the year lens groups by finish year, newest first, and keeps Undated honest', () => {
  const books = [
    book(0, { dateFinished: '2025-02-15' }),
    book(1, { dateFinished: '2023-11-01' }),
    book(2, { dateFinished: '' }),
    book(3, { dateFinished: '2025-08-01' }),
  ];
  assert.deepEqual(districtsOf(LENSES.year, books).map((d) => d.name), ['2025', '2023', 'Undated']);
  assert.equal(districtIdOf(LENSES.year, books[2], books), 'undated');
  assert.equal(districtIdOf(LENSES.year, books[0], books), 'year-2025');
});

test('the narrator lens keeps top narrators and an honest No narrator district', () => {
  const books = [
    book(0, { narrator: 'Ada Reader' }),
    book(1, { narrator: 'Ada Reader' }),
    book(2, { narrator: 'Bo Voice' }),
    book(3, { narrator: '' }),
  ];
  assert.deepEqual(districtsOf(LENSES.narrator, books).map((d) => d.name), ['Ada Reader', 'Bo Voice', 'No narrator']);
  assert.equal(districtIdOf(LENSES.narrator, books[3], books), 'no-narrator');
});

test('narrator names that share a slug still get distinct district ids', () => {
  const books = [
    book(0, { narrator: 'Ada Reader' }),
    book(1, { narrator: 'Ada-Reader' }),
  ];
  const ids = districtsOf(LENSES.narrator, books).map((d) => d.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.notEqual(districtIdOf(LENSES.narrator, books[0], books), districtIdOf(LENSES.narrator, books[1], books));
});

test('many narrators fold the long tail into Other narrators', () => {
  const books = Array.from({ length: TOP_NARRATOR_COUNT + 2 }, (_, id) => (
    book(id, { narrator: `Narrator ${String(id).padStart(2, '0')}` })
  ));
  const names = districtsOf(LENSES.narrator, books).map((d) => d.name);
  assert.equal(names.at(-1), 'Other narrators');
  assert.equal(names.length, TOP_NARRATOR_COUNT + 1);
  const tail = books[TOP_NARRATOR_COUNT];
  assert.equal(districtIdOf(LENSES.narrator, tail, books), OTHER_NARRATORS_DISTRICT);
});

test('the format lens puts multi-format works in Multi and missing formats in No format', () => {
  const books = [
    book(0, { formats: ['audible'] }),
    book(1, { formats: ['kindle'] }),
    book(2, { formats: ['print'] }),
    book(3, { formats: ['audible', 'kindle'] }),
    book(4, { formats: [] }),
  ];
  assert.deepEqual(
    districtsOf(LENSES.format, books).map((d) => d.name),
    ['Audiobook', 'Kindle', 'Print', 'Multi', 'No format'],
  );
  assert.equal(districtIdOf(LENSES.format, books[3], books), 'multi');
  assert.equal(districtIdOf(LENSES.format, books[4], books), 'no-format');
});

test('the status lens uses plain English labels', () => {
  const books = [
    book(0, { status: 'read' }),
    book(1, { status: 'reading' }),
    book(2, { status: 'want' }),
    book(3, { status: 'owned-unread' }),
    book(4, { status: 'dnf' }),
  ];
  assert.deepEqual(
    districtsOf(LENSES.status, books).map((d) => d.name),
    ['Read', 'Reading', 'Want', 'Owned unread', 'Did not finish'],
  );
});
