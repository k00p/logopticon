import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DISTRICT_TINTS, NEAR_TINT, OFF_TOPIC_TINT } from '../src/palette.js';
import { fillOpacityOf } from '../src/scene/district-scenery.js';
import { DISTRICT_KINDS } from '../src/layout/living-layout.js';

const channel = (hex, shift) => (hex >> shift) & 255;
const colorDistance = (a, b) => Math.hypot(channel(a, 16) - channel(b, 16), channel(a, 8) - channel(b, 8), channel(a, 0) - channel(b, 0));
const brightness = (hex) => 0.299 * channel(hex, 16) + 0.587 * channel(hex, 8) + 0.114 * channel(hex, 0);

test('the Near district ice tint is the brightest tint on the floor', () => {
  for (const tint of [...DISTRICT_TINTS, OFF_TOPIC_TINT]) {
    assert.ok(brightness(NEAR_TINT) > brightness(tint) + 20, tint.toString(16));
  }
});

test('the Near district floor wash is much thicker than a tag district wash', () => {
  const near = fillOpacityOf({ kind: DISTRICT_KINDS.near });
  const tag = fillOpacityOf({ kind: DISTRICT_KINDS.tag });
  assert.ok(near >= 2 * tag, `${near} vs ${tag}`);
  assert.equal(fillOpacityOf({ kind: DISTRICT_KINDS.offTopic }), tag);
});

test('the ice tint is not a near neighbour of the cyan tag tint', () => {
  assert.ok(colorDistance(NEAR_TINT, DISTRICT_TINTS[0]) > 150);
});
