// LOG-SCENE-005: one 8 second turn, a cluster pulses when the beam crosses it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  beamCrosses, layoutAngleOf, pulseAmountAt, sweepAngleAt, SWEEP_SECONDS, SWEEP_START_ANGLE,
} from '../src/scene/scan-sweep.js';

test('the layout angle matches the radial floor, with the sun at -pi/2', () => {
  assert.equal(layoutAngleOf([0, 0, -10]), -Math.PI / 2);
  assert.equal(layoutAngleOf([10, 0, 0]), 0);
});

test('one sweep is a full turn in 8 seconds from the sun', () => {
  assert.equal(SWEEP_SECONDS, 8);
  assert.equal(sweepAngleAt(0), SWEEP_START_ANGLE);
  assert.equal(sweepAngleAt(SWEEP_SECONDS), SWEEP_START_ANGLE + 2 * Math.PI);
});

test('the beam crosses a cluster between the previous and current angle', () => {
  assert.equal(beamCrosses(0, 0.4, 0.2), true);
  assert.equal(beamCrosses(0, 0.4, 0.5), false);
  assert.equal(beamCrosses(6.1, 0.2, 0.1), true);
  assert.equal(beamCrosses(6.1, 0.2, 3), false);
});

test('a cluster pulses once, then rests', () => {
  assert.equal(pulseAmountAt(0), 0);
  assert.ok(pulseAmountAt(0.45) > 0.9);
  assert.equal(pulseAmountAt(0.9), 0);
  assert.equal(pulseAmountAt(1.2), 0);
});
