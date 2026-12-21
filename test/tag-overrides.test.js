import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTagOverrides } from '../src/tags/tag-overrides.js';
import { vocabulary } from './tags/helpers.js';

const tags = (...slugs) => slugs.map((slug) => ({ slug, source: 'keyword', confidence: 'low' }));
const override = (tag, action, date, workId = 'dusk|fern|') => ({ workId, tag, action, date, source: 'logopticon' });
const slugs = (list) => list.map((tag) => tag.slug);

test('an add puts a tag from John on the book, and a later remove of the same tag cancels it', () => {
  const overrides = createTagOverrides([override('cozy', 'add', '2026-12-12'), override('cozy', 'remove', '2026-12-13')], vocabulary);
  assert.deepEqual(slugs(overrides.apply('dusk|fern|', tags('fantasy'))), ['fantasy']);
});

test('John\'s add wins over every other source and is marked as his override', () => {
  const overrides = createTagOverrides([override('cozy', 'add', '2026-12-13')], vocabulary);
  assert.deepEqual(overrides.apply('dusk|fern|', tags('fantasy', 'cozy')).map((tag) => [tag.slug, tag.source]), [['fantasy', 'keyword'], ['cozy', 'override']]);
});

test('a remove drops a tag any source gave', () => {
  const overrides = createTagOverrides([override('fantasy', 'remove', '2026-12-13')], vocabulary);
  assert.deepEqual(slugs(overrides.apply('dusk|fern|', tags('fantasy', 'cozy'))), ['cozy']);
});

test('other works, books with no work_id and unknown slugs are left alone', () => {
  const overrides = createTagOverrides([override('cozy', 'add', '2026-12-13', 'gone|nobody|'), override('not-a-tag', 'add', '2026-12-13')], vocabulary);
  assert.deepEqual(slugs(overrides.apply('dusk|fern|', tags('fantasy'))), ['fantasy']);
  assert.deepEqual(slugs(overrides.apply('', tags('fantasy'))), ['fantasy']);
});
