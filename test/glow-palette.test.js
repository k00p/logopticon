import { test } from 'node:test';
import assert from 'node:assert/strict';
import { glowColorAt, GLOW_COLORS, SECONDS_PER_COLOR, STATIC_GLOW_COLOR } from '../src/interaction/glow-palette.js';

test('the glow lands on each palette color in turn', () => {
  GLOW_COLORS.forEach((expected, i) => {
    assert.ok(glowColorAt(i * SECONDS_PER_COLOR, false).equals(expected), `color ${i}`);
  });
});

test('the glow blends smoothly between neighbours and wraps around', () => {
  const half = glowColorAt(SECONDS_PER_COLOR / 2, false);
  const [from, to] = GLOW_COLORS;
  assert.ok(half.g > Math.min(from.g, to.g) && half.g < Math.max(from.g, to.g));
  assert.ok(!half.equals(GLOW_COLORS[0]) && !half.equals(GLOW_COLORS[1]));
  const cycle = GLOW_COLORS.length * SECONDS_PER_COLOR;
  assert.equal(glowColorAt(cycle + 0.3, false).getHexString(), glowColorAt(0.3, false).getHexString());
});

test('with reduced motion the glow is one static bright color', () => {
  for (const seconds of [0, 0.4, 3.7, 100]) assert.ok(glowColorAt(seconds, true).equals(STATIC_GLOW_COLOR));
});
