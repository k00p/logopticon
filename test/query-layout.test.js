// LOG-UI-006 and LOG-LAYOUT-008: query misses go to Off topic, and a query
// change uses the same swarm path as a tag toggle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrange, LAYOUTS } from '../src/layout/layouts.js';
import { LENSES } from '../src/layout/lenses.js';
import { OFF_TOPIC_DISTRICT } from '../src/layout/living-layout.js';
import { LayoutSwitcher, standBooksAt } from '../src/interaction/layout-switcher.js';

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
    rating: 0, dateFinished: '', narrator: '', formats: ['print'],
    tagging: { tags: [], placement: 'off-topic' },
  },
];

function districtOf(arrangement, book) {
  return arrangement.bays[arrangement.slots[book.id].bayId].districtId;
}

test('on the Tags lens a query keeps matching books on the tower and sends the rest to Off topic', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, queryIds: new Set([0]) });
  assert.equal(districtOf(arrangement, books[0]), undefined);
  assert.equal(districtOf(arrangement, books[1]), OFF_TOPIC_DISTRICT);
  assert.equal(districtOf(arrangement, books[2]), OFF_TOPIC_DISTRICT);
  assert.equal(arrangement.slots.length, books.length);
});

test('a query combines with toggled tags: a book must pass both to stay in a tag district', () => {
  const arrangement = arrange(LAYOUTS.tower, {
    books, activeTags: ['fantasy'], queryIds: new Set([0, 1]),
  });
  assert.equal(districtOf(arrangement, books[0]), 'fantasy');
  assert.equal(districtOf(arrangement, books[1]), undefined);
  const missed = arrange(LAYOUTS.tower, {
    books, activeTags: ['fantasy'], queryIds: new Set([1]),
  });
  assert.equal(districtOf(missed, books[0]), OFF_TOPIC_DISTRICT);
});

test('on a v1 lens a query miss goes to Off topic and a match stays in its lens district', () => {
  const arrangement = arrange(LAYOUTS.tower, {
    books, lens: LENSES.rating, queryIds: new Set([0]),
  });
  assert.equal(districtOf(arrangement, books[0]), 'rating-5');
  assert.equal(districtOf(arrangement, books[1]), OFF_TOPIC_DISTRICT);
});

test('every book still has one slot when a query is committed', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, lens: LENSES.status, queryIds: new Set([1, 2]) });
  arrangement.slots.forEach((slot, index) => assert.equal(slot?.bookId, index));
});

function fakeWorld() {
  return {
    showScenery() {},
    riseScenery() {},
    showGlyphs() {},
    bookMeshes: { refresh() {} },
  };
}

function slotAt(x) {
  return { position: [x, 0, 0], rotationY: 0, bayId: `bay-${x}` };
}

test('with motion allowed a query change starts a swarm', () => {
  const movingBooks = [{ id: 0, position: [0, 0, 0], rotationY: 0, bayId: 'bay-0' }];
  const arrangeFn = (layout, { queryIds } = {}) => ({
    layout,
    slots: [slotAt(queryIds ? 5 : 0)],
    camp: {},
    focus: {},
  });
  standBooksAt(movingBooks, arrangeFn(LAYOUTS.tower));
  const layouts = new LayoutSwitcher({
    books: movingBooks,
    world: fakeWorld(),
    arrange: arrangeFn,
    startingView: { layout: LAYOUTS.tower, activeTags: [], lens: LENSES.tags },
    isMotionReduced: () => false,
  });
  layouts.commitQuery(new Set([0]));
  assert.equal(layouts.isMoving, true);
});

test('with reduced motion a query change lands in one step', () => {
  const movingBooks = [{ id: 0, position: [0, 0, 0], rotationY: 0, bayId: 'bay-0' }];
  const arrangeFn = (layout, { queryIds } = {}) => ({
    layout,
    slots: [slotAt(queryIds ? 5 : 0)],
    camp: {},
    focus: {},
  });
  standBooksAt(movingBooks, arrangeFn(LAYOUTS.tower));
  const layouts = new LayoutSwitcher({
    books: movingBooks,
    world: fakeWorld(),
    arrange: arrangeFn,
    startingView: { layout: LAYOUTS.tower, activeTags: [], lens: LENSES.tags },
    isMotionReduced: () => true,
  });
  layouts.commitQuery(new Set([0]));
  assert.equal(layouts.isMoving, false);
  assert.deepEqual(movingBooks[0].position, [5, 0, 0]);
});

test('committing a query on the Radial Tags floor brings the tower back', () => {
  const movingBooks = [{ id: 0, position: [0, 0, 0], rotationY: 0, bayId: 'bay-0' }];
  const arrangeFn = (layout) => ({
    layout,
    slots: [slotAt(layout === LAYOUTS.radial ? 8 : 0)],
    camp: {},
    focus: {},
  });
  standBooksAt(movingBooks, arrangeFn(LAYOUTS.radial));
  const layouts = new LayoutSwitcher({
    books: movingBooks,
    world: fakeWorld(),
    arrange: arrangeFn,
    startingView: { layout: LAYOUTS.radial, activeTags: [], lens: LENSES.tags },
    isMotionReduced: () => true,
  });
  layouts.commitQuery(new Set([0]));
  assert.equal(layouts.layout, LAYOUTS.tower);
});
