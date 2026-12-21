import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const ruleOf = (selector) => css.match(new RegExp(`^${selector.replace('.', '\\.')} \\{([^}]*)\\}`, 'm'))?.[1] ?? '';

test('the panel key hints are at least 14 px and wrap instead of being cut off', () => {
  const rule = ruleOf('.lcars-hint');
  assert.ok(Number(rule.match(/font-size: (\d+)px/)?.[1]) >= 14, rule);
  assert.doesNotMatch(rule, /nowrap|ellipsis/);
});
