import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { csvParse } from 'd3-dsv';
import { workIdOf } from '../src/library/work-id.js';
import { toBook } from '../src/library/book.js';

// Golden work ids for invented fixture titles; see docs/decisions/2026-12-14-work-id.md.
const golden = csvParse(readFileSync(new URL('./fixtures/work-ids.csv', import.meta.url), 'utf8'));

test('the derived work id matches the reading log\'s Python rule on every golden row', () => {
  for (const row of golden) assert.equal(workIdOf(row), row.work_id, row.title);
});

test('a books.csv row with no work_id column gets the derived id', () => {
  const book = toBook({ title: 'Lantern of Ash (Ember Road, #3)', author: 'Ada Abbot', status: 'read' }, 0);
  assert.equal(book.workId, 'lantern of ash|ada abbot|3');
});

test('a work_id written by the reading log wins over the derived one', () => {
  const book = toBook({ title: 'Lantern of Ash', author: 'Ada Abbot', status: 'read', work_id: 'lantern of ash|ada abbot|3' }, 0);
  assert.equal(book.workId, 'lantern of ash|ada abbot|3');
});
