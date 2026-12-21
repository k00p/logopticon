import { test } from 'node:test';
import assert from 'node:assert/strict';
import { knobOffsetFrom, STICK_RADIUS_PIXELS, stickVectorFrom } from '../src/ui/stick-vector.js';

test('a thumb at rest or inside the dead zone does not move you', () => {
  assert.deepEqual(stickVectorFrom(0, 0), { x: 0, y: 0 });
  assert.deepEqual(stickVectorFrom(2, -2), { x: 0, y: 0 });
});

test('pushing up walks forward and pushing right steps right, at full strength at the rim', () => {
  const up = stickVectorFrom(0, -STICK_RADIUS_PIXELS);
  assert.equal(up.x, 0);
  assert.ok(Math.abs(up.y - 1) < 1e-9);
  const right = stickVectorFrom(STICK_RADIUS_PIXELS, 0);
  assert.ok(Math.abs(right.x - 1) < 1e-9);
  assert.equal(right.y === 0, true);
});

test('past the rim the strength stays at one', () => {
  const far = stickVectorFrom(0, -STICK_RADIUS_PIXELS * 5);
  assert.ok(Math.abs(Math.hypot(far.x, far.y) - 1) < 1e-9);
});

test('strength grows smoothly from the dead zone edge to the rim', () => {
  const half = Math.hypot(...Object.values(stickVectorFrom(0, -STICK_RADIUS_PIXELS / 2)));
  assert.ok(half > 0.3 && half < 0.7);
});

test('the knob follows the thumb but stays inside the ring', () => {
  assert.deepEqual(knobOffsetFrom(10, 20), { x: 10, y: 20 });
  const clamped = knobOffsetFrom(STICK_RADIUS_PIXELS * 3, 0);
  assert.equal(clamped.x, STICK_RADIUS_PIXELS);
});
