import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DOUBLE_TAP_MILLISECONDS, DOUBLE_TAP_SLOP_PIXELS, TAP_MAX_MILLISECONDS, TAP_SLOP_PIXELS, TouchGestures,
} from '../src/input/touch-gestures.js';

function rig() {
  const element = new EventTarget();
  const clock = { time: 0 };
  const gestures = new TouchGestures(element);
  const seen = { drags: [], pinches: [], taps: [], doubleTaps: [] };
  gestures.onDrag = (drag) => seen.drags.push(drag);
  gestures.onPinch = (ratio) => seen.pinches.push(ratio);
  gestures.onTap = (point) => seen.taps.push(point);
  gestures.onDoubleTap = (point) => seen.doubleTaps.push(point);
  const fire = (type, pointerId, x, y, pointerType = 'touch') => {
    const event = Object.assign(new Event(type), { pointerId, clientX: x, clientY: y, pointerType });
    Object.defineProperty(event, 'timeStamp', { value: clock.time });
    element.dispatchEvent(event);
  };
  return { seen, clock, fire };
}

test('a short press without movement is a tap', () => {
  const { seen, clock, fire } = rig();
  fire('pointerdown', 1, 100, 200);
  clock.time = 120;
  fire('pointerup', 1, 100, 200);
  assert.deepEqual(seen.taps.map(({ x, y }) => [x, y]), [[100, 200]]);
  assert.equal(seen.drags.length, 0);
});

test('moving past the slop makes a drag, not a tap', () => {
  const { seen, fire } = rig();
  fire('pointerdown', 1, 100, 200);
  fire('pointermove', 1, 100 + TAP_SLOP_PIXELS / 2, 200);
  assert.equal(seen.drags.length, 0, 'jitter inside the slop is not a drag');
  fire('pointermove', 1, 100 + TAP_SLOP_PIXELS * 2, 200);
  fire('pointerup', 1, 100 + TAP_SLOP_PIXELS * 2, 200);
  assert.equal(seen.drags.length, 1);
  assert.equal(seen.taps.length, 0);
});

test('a long press is not a tap', () => {
  const { seen, clock, fire } = rig();
  fire('pointerdown', 1, 10, 10);
  clock.time = TAP_MAX_MILLISECONDS + 1;
  fire('pointerup', 1, 10, 10);
  assert.equal(seen.taps.length, 0);
});

test('two taps close in time and place make a double tap, not two taps', () => {
  const { seen, clock, fire } = rig();
  fire('pointerdown', 1, 50, 50); fire('pointerup', 1, 50, 50);
  clock.time = DOUBLE_TAP_MILLISECONDS - 50;
  fire('pointerdown', 2, 50 + DOUBLE_TAP_SLOP_PIXELS / 2, 50); fire('pointerup', 2, 50 + DOUBLE_TAP_SLOP_PIXELS / 2, 50);
  assert.equal(seen.taps.length, 1);
  assert.equal(seen.doubleTaps.length, 1);
});

test('taps too far apart or too slow stay single taps', () => {
  const { seen, clock, fire } = rig();
  fire('pointerdown', 1, 50, 50); fire('pointerup', 1, 50, 50);
  clock.time = 100;
  fire('pointerdown', 2, 50 + DOUBLE_TAP_SLOP_PIXELS * 3, 50); fire('pointerup', 2, 50 + DOUBLE_TAP_SLOP_PIXELS * 3, 50);
  clock.time = 100 + DOUBLE_TAP_MILLISECONDS + 10;
  fire('pointerdown', 3, 50 + DOUBLE_TAP_SLOP_PIXELS * 3, 50); fire('pointerup', 3, 50 + DOUBLE_TAP_SLOP_PIXELS * 3, 50);
  assert.equal(seen.taps.length, 3);
  assert.equal(seen.doubleTaps.length, 0);
});

test('two fingers pinch with the ratio of their spread, and never tap or drag', () => {
  const { seen, fire } = rig();
  fire('pointerdown', 1, 100, 100);
  fire('pointerdown', 2, 200, 100);
  fire('pointermove', 2, 300, 100);
  assert.deepEqual(seen.pinches, [2]);
  fire('pointerup', 2, 300, 100);
  fire('pointerup', 1, 100, 100);
  assert.equal(seen.drags.length, 0);
  assert.equal(seen.taps.length, 0);
});

test('mouse and pen pointers are ignored', () => {
  const { seen, fire } = rig();
  for (const pointerType of ['mouse', 'pen']) {
    fire('pointerdown', 9, 5, 5, pointerType);
    fire('pointermove', 9, 90, 90, pointerType);
    fire('pointerup', 9, 90, 90, pointerType);
  }
  assert.deepEqual(seen, { drags: [], pinches: [], taps: [], doubleTaps: [] });
});

test('a cancelled touch is never a tap', () => {
  const { seen, fire } = rig();
  fire('pointerdown', 1, 5, 5);
  fire('pointercancel', 1, 5, 5);
  assert.equal(seen.taps.length, 0);
});
