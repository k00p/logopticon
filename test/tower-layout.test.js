import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { csvParse } from 'd3-dsv';
import { toBook } from '../src/library/book.js';
import { arrangeTower, TOWER_CENTER } from '../src/layout/tower-layout.js';
import { arrange, LAYOUTS } from '../src/layout/layouts.js';
import { buildShelfTree } from '../src/layout/shelf-groups.js';

const books = csvParse(readFileSync(new URL('./fixtures/books-sample.csv', import.meta.url), 'utf8')).map(toBook);

test('every book gets exactly one slot on the tower', () => {
  const { slots } = arrangeTower(books);
  assert.equal(slots.length, books.length);
  assert.deepEqual(slots.map((slot) => slot.bookId).sort((a, b) => a - b), books.map((book) => book.id));
});

test('no two books share a place on the tower', () => {
  const keys = arrangeTower(books).slots.map((slot) => slot.position.map((v) => v.toFixed(3)).join(','));
  assert.equal(new Set(keys).size, keys.length);
});

test('each shelf group gets its own floor, in shelving order from the ground up', () => {
  const groups = buildShelfTree(books).children[0].children.flatMap((section) => section.children);
  const { floors } = arrangeTower(books);
  assert.deepEqual(floors.map((floor) => floor.name), groups.map((group) => group.name));
  floors.slice(1).forEach((floor, index) => assert.ok(floor.baseY > floors[index].baseY));
});

test('books stand inside their floor and on the tower footprint', () => {
  const { slots, floors, bays } = arrangeTower(books);
  for (const slot of slots) {
    const floor = floors[bays[slot.bayId].floorIndex];
    assert.ok(slot.position[1] > floor.baseY && slot.position[1] < floor.topY);
    assert.ok(Math.hypot(slot.position[0] - TOWER_CENTER.x, slot.position[2] - TOWER_CENTER.z) < 1.5);
  }
});

test('the layout registry returns the tower and the radial floor from books', () => {
  assert.equal(arrange(LAYOUTS.tower, { books }).slots.length, books.length);
  const radial = arrange(LAYOUTS.radial, { books });
  assert.equal(radial.slots.length, books.length);
  assert.ok(radial.bays.length > 0);
  assert.throws(() => arrange('spiral', { books }), /Unknown layout/);
});
