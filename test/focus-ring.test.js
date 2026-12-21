// LOG-UI-009: every focused control shows one visible focus ring.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const MIN_RING_PX = 3;

test('one global :focus-visible rule draws a ring at least 3 px wide', () => {
  const rules = [...css.matchAll(/^:focus-visible \{([^}]*)\}/gm)];
  assert.equal(rules.length, 1);
  const width = Number(rules[0][1].match(/outline: (\d+)px solid/)?.[1]);
  assert.ok(width >= MIN_RING_PX, rules[0][1]);
});

test('no control overrides the shared focus ring', () => {
  const overrides = [...css.matchAll(/([^\n{}]*:focus-visible[^\n{}]*)\{/g)].map((match) => match[1].trim());
  assert.deepEqual(overrides, [':focus-visible']);
});
