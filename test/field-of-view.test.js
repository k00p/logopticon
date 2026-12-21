import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  baseFieldOfViewFor, MAX_FIELD_OF_VIEW, MIN_FIELD_OF_VIEW, PORTRAIT_FIELD_OF_VIEW, zoomedFieldOfView,
} from '../src/camera/field-of-view.js';
import { FIELD_OF_VIEW } from '../src/camera/view-constants.js';

test('desktop and landscape keep the design lens', () => {
  assert.equal(baseFieldOfViewFor(16 / 9), FIELD_OF_VIEW);
  assert.equal(baseFieldOfViewFor(1), FIELD_OF_VIEW);
});

test('a tall phone screen widens the lens, up to the portrait limit', () => {
  assert.ok(baseFieldOfViewFor(0.75) > FIELD_OF_VIEW);
  assert.ok(baseFieldOfViewFor(390 / 844) > baseFieldOfViewFor(0.75));
  assert.equal(baseFieldOfViewFor(0.3), PORTRAIT_FIELD_OF_VIEW);
});

test('pinch zoom narrows the lens within limits', () => {
  assert.ok(zoomedFieldOfView(16 / 9, 2) < FIELD_OF_VIEW);
  assert.equal(zoomedFieldOfView(16 / 9, 100), MIN_FIELD_OF_VIEW);
  assert.ok(zoomedFieldOfView(0.3, 0.1) <= MAX_FIELD_OF_VIEW);
  assert.equal(zoomedFieldOfView(16 / 9, 1), FIELD_OF_VIEW);
});
