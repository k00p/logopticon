import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const TOUCH_TARGET_PX = 44;

test('on a touch screen the tag group headers are at least 44 px tall', () => {
  const coarse = [...css.matchAll(/@media \(pointer: coarse\) \{([^@]*?)\n\}/g)].map((match) => match[1]).join('\n');
  const rule = coarse.match(/\.tag-group summary \{([^}]*)\}/)?.[1] ?? '';
  const height = Number(rule.match(/min-block-size: (\d+)px/)?.[1]);
  assert.ok(height >= TOUCH_TARGET_PX, rule || 'no coarse-pointer rule for .tag-group summary');
});
