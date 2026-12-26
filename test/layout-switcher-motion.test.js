// LOG-LAYOUT-009: a layout change is one step when motion is reduced, including mid-move.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LayoutSwitcher, standBooksAt } from '../src/interaction/layout-switcher.js';
import { LAYOUTS } from '../src/layout/layouts.js';
import { LENSES } from '../src/layout/lenses.js';

function fakeWorld() {
  const rises = [];
  return {
    rises,
    showScenery() {},
    riseScenery(progress) {
      rises.push(progress);
    },
    showGlyphs() {},
    bookMeshes: { refresh() {} },
  };
}

function slotAt(x) {
  return { position: [x, 0, 0], rotationY: 0, bayId: `bay-${x}` };
}

function setup({ reduced = false } = {}) {
  const books = [{ id: 0, position: [0, 0, 0], rotationY: 0, bayId: 'bay-0' }];
  const world = fakeWorld();
  let motionReduced = reduced;
  const arrange = (layout, { lens } = {}) => ({
    layout,
    lens,
    slots: [slotAt(lens === LENSES.rating ? 4 : layout === LAYOUTS.radial ? 8 : 0)],
    camp: {},
    focus: {},
  });
  standBooksAt(books, arrange(LAYOUTS.tower, { lens: LENSES.tags }));
  const layouts = new LayoutSwitcher({
    books,
    world,
    arrange,
    startingView: { layout: LAYOUTS.tower, activeTags: [], lens: LENSES.tags },
    isMotionReduced: () => motionReduced,
  });
  return {
    books,
    world,
    layouts,
    setReduced(next) {
      motionReduced = next;
    },
  };
}

test('with motion allowed a layout change starts a swarm', () => {
  const { layouts, books } = setup();
  layouts.switchTo(LAYOUTS.radial);
  assert.equal(layouts.isMoving, true);
  layouts.update(0.2);
  assert.equal(layouts.isMoving, true);
  assert.notDeepEqual(books[0].position, [8, 0, 0]);
});

test('with reduced motion a layout change lands in one step', () => {
  const { layouts, books } = setup({ reduced: true });
  layouts.switchTo(LAYOUTS.radial);
  assert.equal(layouts.isMoving, false);
  assert.deepEqual(books[0].position, [8, 0, 0]);
});

test('turning reduced motion on mid-swarm finishes the move in one step', () => {
  const { layouts, books, setReduced } = setup();
  layouts.switchTo(LAYOUTS.radial);
  layouts.update(0.4);
  assert.equal(layouts.isMoving, true);
  setReduced(true);
  layouts.update(0.016);
  assert.equal(layouts.isMoving, false);
  assert.deepEqual(books[0].position, [8, 0, 0]);
});

test('with motion allowed a lens change starts a swarm', () => {
  const { layouts, books } = setup();
  layouts.switchLens(LENSES.rating);
  assert.equal(layouts.isMoving, true);
  layouts.update(0.2);
  assert.equal(layouts.isMoving, true);
  assert.notDeepEqual(books[0].position, [4, 0, 0]);
});

test('with reduced motion a lens change lands in one step', () => {
  const { layouts, books } = setup({ reduced: true });
  layouts.switchLens(LENSES.rating);
  assert.equal(layouts.isMoving, false);
  assert.deepEqual(books[0].position, [4, 0, 0]);
});

test('with reduced motion a time slider year change lands in one step', () => {
  const books = [
    { id: 0, position: [0, 0, 0], rotationY: 0, bayId: 'bay-0', dateFinished: '2023-01-01' },
    { id: 1, position: [0, 0, 0], rotationY: 0, bayId: 'bay-1', dateFinished: '2024-01-01' },
  ];
  const world = fakeWorld();
  const arrange = (layout, { lens, timeYear } = {}) => ({
    layout,
    lens,
    slots: books.map((book) => ({
      position: [timeYear === 2023 ? 3 : 6, 0, 0], rotationY: 0, bayId: `bay-${book.id}`,
    })),
    camp: {},
    focus: {},
  });
  standBooksAt(books, arrange(LAYOUTS.tower, { lens: LENSES.tags }));
  const layouts = new LayoutSwitcher({
    books,
    world,
    arrange,
    startingView: { layout: LAYOUTS.tower, activeTags: [], lens: LENSES.tags },
    isMotionReduced: () => true,
  });
  layouts.switchLens(LENSES.year);
  assert.equal(layouts.view.timeYear, 2024);
  layouts.setTimeYear(2023);
  assert.equal(layouts.isMoving, false);
  assert.deepEqual(books[0].position, [3, 0, 0]);
});

test('onSettled fires when a swarm finishes and when reduced motion lands in one step', () => {
  const moving = setup();
  let movingSettled = 0;
  moving.layouts.onSettled = () => {
    movingSettled += 1;
  };
  moving.layouts.switchTo(LAYOUTS.radial);
  assert.equal(movingSettled, 0);
  moving.layouts.update(10);
  assert.equal(moving.layouts.isMoving, false);
  assert.equal(movingSettled, 1);

  const reduced = setup({ reduced: true });
  let reducedSettled = 0;
  reduced.layouts.onSettled = () => {
    reducedSettled += 1;
  };
  reduced.layouts.switchTo(LAYOUTS.radial);
  assert.equal(reducedSettled, 1);
  reduced.layouts.switchTo(LAYOUTS.radial);
  assert.equal(reducedSettled, 1);
});
