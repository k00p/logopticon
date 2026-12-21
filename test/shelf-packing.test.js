import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packBand } from '../src/layout/shelf-packing.js';
import { BAY, BOOK, BOOTH_RADIUS, SLOTS_PER_BAY } from '../src/layout/dimensions.js';

const roomyWedge = { angle0: 0, angle1: Math.PI / 3, innerRadius: 12 };
const book = (id, author, series = '') => ({ id, author, series, title: `Book ${id}` });
const slotPitch = BOOK.thickness + BOOK.gap;
const distance = (a, b) => Math.hypot(a.position[0] - b.position[0], a.position[1] - b.position[1], a.position[2] - b.position[2]);
const slotGaps = (placements) => placements.slice(1).map((p, i) => Math.round(distance(p, placements[i]) / slotPitch));
const bay = (placements) => placements[0].bayIndex;

test('standalone books by different authors pack tight', () => {
  const { placements } = packBand({ books: [book(0, 'A'), book(1, 'B'), book(2, 'C')], ...roomyWedge });
  assert.deepEqual(slotGaps(placements), [1, 1]);
});

test('a blank slot sets a series apart from its neighbours', () => {
  const books = [book(0, 'A'), book(1, 'B', 'Saga'), book(2, 'B', 'Saga'), book(3, 'C')];
  assert.deepEqual(slotGaps(packBand({ books, ...roomyWedge }).placements), [2, 1, 2]);
});

test('every bay faces the booth', () => {
  const books = Array.from({ length: SLOTS_PER_BAY * 4 }, (_, id) => book(id, 'A'));
  const { bays } = packBand({ books, ...roomyWedge });
  assert.equal(bays.length, 4);
  for (const { x, z, rotationY } of bays) {
    const front = [Math.sin(rotationY), Math.cos(rotationY)];
    const towardBooth = [-x / Math.hypot(x, z), -z / Math.hypot(x, z)];
    assert.ok(front[0] * towardBooth[0] + front[1] * towardBooth[1] > 0.9999);
  }
});

test('bays stay inside their wedge and band, one aisle apart', () => {
  const books = Array.from({ length: SLOTS_PER_BAY * 6 }, (_, id) => book(id, 'A'));
  const { bays, outerRadius } = packBand({ books, ...roomyWedge });
  for (const { x, z } of bays) {
    const angle = Math.atan2(z, x);
    assert.ok(angle > roomyWedge.angle0 && angle < roomyWedge.angle1);
    const radius = Math.hypot(x, z);
    assert.ok(radius - BAY.depth / 2 >= roomyWedge.innerRadius + 1.8 - 1e-9);
    assert.ok(radius + BAY.depth / 2 <= outerRadius + 1e-9);
  }
  const radii = [...new Set(bays.map(({ x, z }) => Math.hypot(x, z).toFixed(3)))].map(Number).sort((a, b) => a - b);
  radii.slice(1).forEach((radius, i) => assert.ok(radius - radii[i] >= BAY.depth + 1.8 - 1e-9));
});

test('books read clockwise from the booth, as seen from the booth', () => {
  const books = [book(0, 'A'), book(1, 'B'), book(2, 'C')];
  const { placements, bays } = packBand({ books, ...roomyWedge });
  const { x, z } = bays[bay(placements)];
  const clockwiseFromBooth = [-z, x]; // increasing angle, the viewer's right
  const along = placements.map((p) => p.position[0] * clockwiseFromBooth[0] + p.position[2] * clockwiseFromBooth[1]);
  assert.deepEqual([...along].sort((a, b) => a - b), along);
});

test('a thin wedge reaches outward until it is wide enough for a bay', () => {
  const thin = { angle0: 0, angle1: 0.12, innerRadius: 8 };
  const { bays, outerRadius } = packBand({ books: [book(0, 'A')], ...thin });
  assert.equal(bays.length, 1);
  assert.ok(Math.hypot(bays[0].x, bays[0].z) > thin.innerRadius + 1.8 + BAY.depth);
  assert.ok(outerRadius > thin.innerRadius + 1.8 + BAY.depth);
});

test('a wedge too narrow to ever fit a bay fails with its size', () => {
  assert.throws(
    () => packBand({ books: [book(0, 'A')], angle0: 0, angle1: 0.001, innerRadius: BOOTH_RADIUS }),
    /too narrow for 1 bays/,
  );
});

test('single-bay rows in the same wedge take distinct headings', () => {
  const wedge = { angle0: 0, angle1: 0.54, innerRadius: 8.2 };
  const books = [book(0, 'A')];
  const angleOf = (stagger) => {
    const [bay] = packBand({ books, ...wedge, stagger }).bays;
    return Math.atan2(bay.z, bay.x);
  };
  const headings = [0, 1, 2, 3, 4, 5].map(angleOf);
  headings.forEach((angle, i) => {
    assert.ok(angle > wedge.angle0 && angle < wedge.angle1, `bay ${i} leaves the wedge`);
    headings.slice(i + 1).forEach((other, j) => {
      assert.ok(Math.abs(angle - other) > 1e-3, `bays ${i} and ${i + 1 + j} share a heading`);
    });
  });
});

test('successive rows in a band are brick-shifted', () => {
  const wedge = { angle0: 0, angle1: 0.54, innerRadius: 8.2 };
  const books = Array.from({ length: SLOTS_PER_BAY * 6 }, (_, id) => book(id, 'A'));
  const { bays } = packBand({ books, ...wedge });
  const rows = Map.groupBy(bays, ({ x, z }) => Math.hypot(x, z).toFixed(3));
  assert.ok(rows.size >= 2);
  const [first, second] = [...rows.values()];
  const mid = (row) => row.reduce((sum, bay) => sum + Math.atan2(bay.z, bay.x), 0) / row.length;
  assert.ok(Math.abs(mid(first) - mid(second)) > 0.02);
});
