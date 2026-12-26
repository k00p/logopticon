import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACTIVE_TAGS_READOUT, LENS_READOUT, QUERY_READOUT, panelReadouts } from '../src/ui/panel-readouts.js';

const COUNTS = { total: 8, filled: 4, hollow: 4, candidates: 2 };

test('the panel shows only readouts for built features', () => {
  assert.deepEqual(panelReadouts(COUNTS).map((readout) => readout.label), ['Works', 'Filled', 'Hollow', 'Pool', 'Tags', 'Lens', 'Query']);
});

test('no readout shows roadmap text', () => {
  for (const { value } of panelReadouts(COUNTS)) assert.doesNotMatch(value, /arrives|absent|v\d/i);
});

test('the counts come straight from the library', () => {
  const values = Object.fromEntries(panelReadouts(COUNTS).map(({ label, value }) => [label, value]));
  assert.deepEqual(values, { Works: '8', Filled: '4', Hollow: '4', Pool: '2', Tags: 'None', Lens: 'Tags', Query: 'None' });
});

test('the lens readout names the active lens in plain English', () => {
  assert.equal(panelReadouts(COUNTS, 'year').find((readout) => readout.label === 'Lens').value, 'Year');
});

test('the tags readout carries the key the panel updates', () => {
  assert.equal(panelReadouts(COUNTS).filter((readout) => readout.key === ACTIVE_TAGS_READOUT).length, 1);
});

test('the lens readout carries the key the panel updates', () => {
  assert.equal(panelReadouts(COUNTS).filter((readout) => readout.key === LENS_READOUT).length, 1);
});

test('the query readout carries the key the panel updates', () => {
  assert.equal(panelReadouts(COUNTS).filter((readout) => readout.key === QUERY_READOUT).length, 1);
});
