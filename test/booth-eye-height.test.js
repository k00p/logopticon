import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOOTH } from '../src/scene/booth.js';
import { boothCamera } from '../src/layout/label-visibility.js';

const STANDING_EYE_HEIGHT_RANGE = Object.freeze({ min: 1.6, max: 1.7 });

test('the booth camera stands on the ground at a natural standing eye height', () => {
  const camera = boothCamera({ heading: 0, campRadius: 22.9 });
  assert.equal(camera.position.x, 0);
  assert.equal(camera.position.z, 0);
  assert.equal(camera.position.y, BOOTH.eyeHeight);
  assert.ok(BOOTH.eyeHeight >= STANDING_EYE_HEIGHT_RANGE.min);
  assert.ok(BOOTH.eyeHeight <= STANDING_EYE_HEIGHT_RANGE.max);
});
