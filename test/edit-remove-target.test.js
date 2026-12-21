import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const MIN_TARGET_PX = 44;
const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');

// Rules outside any @media block, so they apply on every viewport and pointer type.
function unconditionalRules() {
  const rules = [];
  let depth = 0;
  let header = '';
  let body = '';
  for (const char of css.replace(/\/\*[\s\S]*?\*\//g, '')) {
    if (char === '{') {
      depth += 1;
      if (depth === 1) body = '';
    } else if (char === '}') {
      if (depth === 1 && !header.trim().startsWith('@')) rules.push({ selector: header.trim(), body });
      depth -= 1;
      header = '';
    } else if (depth === 0) {
      header += char;
    } else if (depth === 1) {
      body += char;
    }
  }
  return rules;
}

function minSize(body, property) {
  const match = body.match(new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*(\\d+(?:\\.\\d+)?)px`));
  return match ? Number(match[1]) : 0;
}

test('the edit queue Remove button is at least 44 px wide and tall on every viewport', () => {
  const removeRules = unconditionalRules().filter((rule) =>
    rule.selector.split(',').some((part) => part.trim() === '.edit-remove'),
  );
  assert.ok(removeRules.length > 0, 'no unconditional rule targets .edit-remove');
  const width = Math.max(...removeRules.map((rule) => minSize(rule.body, 'min-inline-size')));
  const height = Math.max(...removeRules.map((rule) => minSize(rule.body, 'min-block-size')));
  assert.ok(width >= MIN_TARGET_PX, `Remove button min width is ${width} px, below ${MIN_TARGET_PX} px`);
  assert.ok(height >= MIN_TARGET_PX, `Remove button min height is ${height} px, below ${MIN_TARGET_PX} px`);
});
