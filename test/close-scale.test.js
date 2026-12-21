import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MIN_CLOSE_SCALE, closeScale } from '../src/layout/label-plan.js';

test('a sign is full size from its distance outward', () => {
  assert.equal(closeScale(6, 6), 1);
  assert.equal(closeScale(40, 6), 1);
});

test('closer in, a sign shrinks so its size on screen stops growing', () => {
  const fullSizeFrom = 6;
  const onScreen = (distance) => closeScale(distance, fullSizeFrom) / distance;
  for (const distance of [5, 3, 2, 1]) {
    assert.ok(Math.abs(onScreen(distance) - 1 / fullSizeFrom) < 1e-9, String(distance));
  }
});

test('a sign never shrinks to nothing, even at the camera', () => {
  assert.equal(closeScale(0, 6), MIN_CLOSE_SCALE);
  assert.equal(closeScale(0.1, 14), MIN_CLOSE_SCALE);
});
