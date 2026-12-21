import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planSwarm, placeSwarmBook, swarmPlacementAt, SWARM_SECONDS } from '../src/layout/swarm.js';

// Ten books spread along one old shelf swim to one far shelf (bay 7); ten more
// on another shelf swim to bay 8; one book keeps its slot.
const spreadFrom = (row) => Array.from({ length: 10 }, (_, i) => ({ position: [i * 0.5, 1, row], rotationY: 0 }));
const packedTo = (x, bayId) => Array.from({ length: 10 }, (_, i) => ({ position: [x + i * 0.057, 0.5, -20], rotationY: Math.PI, bayId }));
const keeper = { position: [3, 1.2, 3], rotationY: 0.4, bayId: 9 };
const from = [...spreadFrom(0), ...spreadFrom(4), { position: [...keeper.position], rotationY: keeper.rotationY }];
const to = [...packedTo(-6, 7), ...packedTo(6, 8), keeper];
const plan = planSwarm(from, to);
const at = (elapsed) => from.map((_, index) => swarmPlacementAt(plan, index, elapsed));
const near = (a, b) => a.every((value, axis) => Math.abs(value - b[axis]) < 1e-9);

test('the swarm starts on the old slots and ends exactly on the new ones', () => {
  at(0).forEach((placement, index) => assert.ok(near(placement.position, from[index].position), `book ${index} start`));
  at(SWARM_SECONDS).forEach((placement, index) => {
    assert.deepEqual(placement.position, to[index].position);
    assert.equal(placement.rotationY, to[index].rotationY);
  });
  assert.equal(plan.seconds, SWARM_SECONDS);
});

test('a book that keeps its slot does not move', () => {
  for (const elapsed of [0.3, 1, 2, SWARM_SECONDS]) assert.ok(near(at(elapsed).at(-1).position, keeper.position));
});

test('books bound for the same shelf tighten into a school mid-swim', () => {
  const spread = (placements) => {
    const school = placements.slice(0, 10).map((p) => p.position);
    const center = [0, 1, 2].map((axis) => school.reduce((sum, p) => sum + p[axis], 0) / school.length);
    return school.reduce((sum, p) => sum + Math.hypot(p[0] - center[0], p[1] - center[1], p[2] - center[2]), 0) / school.length;
  };
  assert.ok(spread(at(SWARM_SECONDS / 2)) < spread(at(0)) * 0.8);
});

test('mid-swim the school arcs up off the straight line', () => {
  const mid = at(SWARM_SECONDS / 2).slice(0, 10);
  assert.ok(mid.every((p) => p.position[1] > 1.2));
});

test('a schooling book faces the way it swims, then turns to face its new aisle', () => {
  const mid = swarmPlacementAt(plan, 0, SWARM_SECONDS / 2);
  const later = swarmPlacementAt(plan, 0, SWARM_SECONDS / 2 + 0.05);
  const heading = Math.atan2(later.position[0] - mid.position[0], later.position[2] - mid.position[2]);
  const turn = Math.abs(Math.atan2(Math.sin(mid.rotationY - heading), Math.cos(mid.rotationY - heading)));
  assert.ok(turn < 0.6, `turned ${turn.toFixed(2)} rad away from its heading`);
});

test('schools set off at different moments, like fish rather than a drill team', () => {
  const firstMover = (school) => {
    for (let elapsed = 0; elapsed < SWARM_SECONDS; elapsed += 0.02) {
      if (at(elapsed).slice(school * 10, school * 10 + 10).some((p, i) => !near(p.position, from[school * 10 + i].position))) return elapsed;
    }
    return SWARM_SECONDS;
  };
  assert.notEqual(firstMover(0).toFixed(2), firstMover(1).toFixed(2));
});

test('the same move plays the same way every time', () => {
  const again = planSwarm(from, to);
  assert.deepEqual(swarmPlacementAt(again, 3, 1.1), swarmPlacementAt(plan, 3, 1.1));
});

test('placing a book in place writes into its own position array and matches the fresh placement', () => {
  const book = { position: [9, 9, 9], rotationY: 0 };
  const own = book.position;
  for (const elapsed of [0, 0.4, 1.3, 2.2, SWARM_SECONDS]) {
    placeSwarmBook(plan, 3, elapsed, book);
    const fresh = swarmPlacementAt(plan, 3, elapsed);
    assert.equal(book.position, own);
    assert.deepEqual(book.position, fresh.position);
    assert.equal(book.rotationY, fresh.rotationY);
  }
  assert.notEqual(book.position, to[3].position, 'never shares the slot array');
});
