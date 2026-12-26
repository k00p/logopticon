// LOG-DISC-005: a later series or author anchor must not reuse an earlier
// Near district name when both anchors hold the same books.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LayoutSwitcher, standBooksAt } from '../src/interaction/layout-switcher.js';
import { arrange, LAYOUTS } from '../src/layout/layouts.js';
import { NEAR_DISTRICT } from '../src/layout/living-layout.js';

function fakeWorld() {
  return {
    showScenery() {},
    riseScenery() {},
    showGlyphs() {},
    bookMeshes: { refresh() {} },
  };
}

const books = Array.from({ length: 12 }, (_, id) => ({
  id,
  title: `Work ${id}`,
  author: id < 9 ? 'Hugo Hallam' : 'Ada Abbot',
  series: id < 9 ? 'Quartz Cycle' : '',
  seriesNumber: id < 9 ? String(id + 1) : '',
  status: 'read',
  tagging: { tags: [{ slug: 'fantasy' }], placement: 'tagged' },
}));

const memberIds = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const nearIds = [9, 10];

function seriesNear() {
  return {
    anchorId: memberIds[0],
    anchorIds: memberIds,
    bookIds: nearIds,
    name: 'Near series Quartz Cycle',
  };
}

function authorNear() {
  return {
    anchorId: memberIds[0],
    anchorIds: memberIds,
    bookIds: nearIds,
    name: 'Near author Hugo Hallam',
  };
}

function setup() {
  standBooksAt(books, arrange(LAYOUTS.tower, { books, activeTags: [] }));
  return new LayoutSwitcher({
    books,
    world: fakeWorld(),
    arrange,
    startingView: { layout: LAYOUTS.tower, activeTags: [] },
    isMotionReduced: () => true,
  });
}

function nearName(layouts) {
  return layouts.arrangement.districts.find((district) => district.id === NEAR_DISTRICT)?.name;
}

test('after a series anchor is dropped, an author with the same books gets the author floor label', () => {
  const layouts = setup();
  layouts.setAnchor(seriesNear());
  assert.equal(nearName(layouts), 'Near series Quartz Cycle');
  layouts.dropAnchor();
  layouts.setAnchor(authorNear());
  assert.equal(nearName(layouts), 'Near author Hugo Hallam');
});

test('after an author anchor is dropped, a series with the same books gets the series floor label', () => {
  const layouts = setup();
  layouts.setAnchor(authorNear());
  assert.equal(nearName(layouts), 'Near author Hugo Hallam');
  layouts.dropAnchor();
  layouts.setAnchor(seriesNear());
  assert.equal(nearName(layouts), 'Near series Quartz Cycle');
});
