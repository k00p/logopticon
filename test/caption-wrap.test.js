import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelSpan, LABEL_KINDS, planLabels, wrapCaption } from '../src/layout/label-plan.js';
import { BAY } from '../src/layout/dimensions.js';

const LONG_CAPTION = 'Margaret Hamilton-Smythe … Alexandrina Vasilievskaya-Okonkwo';

test('a short caption stays on one line', () => {
  assert.equal(wrapCaption('Ada Abbot'), 'Ada Abbot');
});

test('a long caption wraps at spaces into lines no longer than the limit', () => {
  const lines = wrapCaption(LONG_CAPTION, 16, 4).split('\n');
  assert.ok(lines.length > 1);
  for (const line of lines) assert.ok([...line].length <= 16, line);
});

test('text past the last line ends in an ellipsis, and a word longer than a line is clipped', () => {
  const lines = wrapCaption('one two three four five six seven eight nine ten', 8, 2).split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[1].endsWith('…'));
  assert.equal(wrapCaption('Supercalifragilistic', 8, 2), 'Superca…');
});

test('a bay caption is about as wide as a bay at most, however long its names', () => {
  const bay = { id: 0, regionId: 'r', x: 0, z: 0, caption: LONG_CAPTION };
  const [label] = planLabels({ regions: [], bays: [bay] }).filter((item) => item.kind === LABEL_KINDS.bay);
  assert.ok(label.width <= BAY.width * 1.1, String(label.width));
});

test('a taller caption grows down toward the shelf, so its top stays level with the top of a one-line caption', () => {
  const caption = (text) => planLabels({ regions: [], bays: [{ id: 0, regionId: 'r', x: 0, z: 0, caption: text }] })[0];
  const one = caption('Ada Abbot');
  const three = caption(LONG_CAPTION);
  assert.ok(three.height > one.height);
  assert.ok(Math.abs((three.y + three.height / 2) - (one.y + one.height / 2)) < 1e-9);
  assert.deepEqual(labelSpan(three.text, three.height).height, three.height);
});
