import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrange, LAYOUTS } from '../src/layout/layouts.js';
import { OFF_TOPIC_DISTRICT } from '../src/layout/living-layout.js';
import { TOWER_CENTER } from '../src/layout/tower-layout.js';

// A synthetic library: 600 works by 3 authors, so tower floors hold several decks. Tags follow the id, so the
// expected district of every book is known without running the layout.
const TAG_PATTERN = [['fantasy'], ['science-fiction'], ['fantasy', 'litrpg-progression'], ['science-fiction', 'litrpg-progression'], ['cozy'], []];
const books = Array.from({ length: 600 }, (_, id) => {
  const slugs = TAG_PATTERN[id % TAG_PATTERN.length];
  return {
    id,
    title: `Work ${id}`,
    author: ['Ann Ames', 'Bo Brook', 'Cy Cole'][id % 3],
    series: id % 4 === 0 ? `Series ${id % 7}` : '',
    seriesNumber: String(id % 5),
    status: id % 3 === 0 ? 'want' : 'read',
    tagging: { tags: slugs.map((slug) => ({ slug })), placement: slugs.length ? 'tagged' : 'off-topic' },
  };
});
const hasTag = (book, slug) => book.tagging.tags.some((tag) => tag.slug === slug);

function districtOf(arrangement, book) {
  const bay = arrangement.bays[arrangement.slots[book.id].bayId];
  return bay.districtId;
}

const ACTIVE_SETS = [[], ['fantasy'], ['fantasy', 'litrpg-progression'], ['cozy', 'science-fiction', 'fantasy', 'litrpg-progression']];

test('every book, read or not, gets exactly one slot of its own for any set of toggled tags', () => {
  for (const activeTags of ACTIVE_SETS) {
    const { slots } = arrange(LAYOUTS.tower, { books, activeTags });
    assert.equal(slots.length, books.length);
    slots.forEach((slot, index) => assert.equal(slot?.bookId, index, `book ${index} with [${activeTags}]`));
    const places = slots.map((slot) => slot.position.map((value) => value.toFixed(3)).join(','));
    assert.equal(new Set(places).size, places.length, `overlap with [${activeTags}]`);
  }
});

test('with no tag toggled, every book stands on the tower and there are no districts', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, activeTags: [] });
  assert.deepEqual(arrangement.districts, []);
  assert.ok(books.every((book) => districtOf(arrangement, book) === undefined));
});

test('a book that matches one toggled tag moves to that tag district', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, activeTags: ['fantasy'] });
  for (const book of books.filter((b) => hasTag(b, 'fantasy'))) assert.equal(districtOf(arrangement, book), 'fantasy');
});

test('a book that matches two toggled tags goes to the first one toggled and gets a multi-tag glyph', () => {
  const both = books.find((b) => hasTag(b, 'fantasy') && hasTag(b, 'litrpg-progression'));
  const fantasyFirst = arrange(LAYOUTS.tower, { books, activeTags: ['fantasy', 'litrpg-progression'] });
  const litrpgFirst = arrange(LAYOUTS.tower, { books, activeTags: ['litrpg-progression', 'fantasy'] });
  assert.equal(districtOf(fantasyFirst, both), 'fantasy');
  assert.equal(districtOf(litrpgFirst, both), 'litrpg-progression');
  assert.deepEqual(fantasyFirst.glyphs.get(both.id), ['fantasy', 'litrpg-progression']);
  const single = books.find((b) => hasTag(b, 'fantasy') && b.tagging.tags.length === 1);
  assert.equal(fantasyFirst.glyphs.has(single.id), false);
});

test('books with no authored tag move to the Off topic shelf as soon as any tag is toggled', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, activeTags: ['cozy'] });
  const offTopic = books.filter((b) => b.tagging.placement === 'off-topic');
  assert.equal(offTopic.length, 100);
  for (const book of offTopic) assert.equal(districtOf(arrangement, book), OFF_TOPIC_DISTRICT);
  const district = arrangement.districts.find((d) => d.id === OFF_TOPIC_DISTRICT);
  assert.equal(district.workCount, 100);
});

test('tagged books that match no toggled tag stay on the tower, and the tower shrinks', () => {
  const full = arrange(LAYOUTS.tower, { books, activeTags: [] });
  const living = arrange(LAYOUTS.tower, { books, activeTags: ['fantasy'] });
  const stayers = books.filter((b) => !hasTag(b, 'fantasy') && b.tagging.placement === 'tagged');
  for (const book of stayers) assert.equal(districtOf(living, book), undefined);
  assert.ok(living.focus.height < full.focus.height);
});

test('districts keep to their own wedge, in toggle order, and stay clear of the tower', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, activeTags: ['cozy', 'science-fiction', 'fantasy'] });
  const { districts } = arrangement;
  assert.deepEqual(districts.map((d) => d.id), ['cozy', 'science-fiction', 'fantasy', OFF_TOPIC_DISTRICT]);
  districts.slice(1).forEach((district, index) => assert.ok(district.angle0 >= districts[index].angle1 - 1e-9));
  for (const bay of arrangement.bays.filter((b) => b.districtId)) {
    assert.ok(Math.hypot(bay.x - TOWER_CENTER.x, bay.z - TOWER_CENTER.z) > 4, `bay ${bay.id} too close to the tower`);
  }
  arrangement.bays.forEach((bay, index) => assert.equal(bay.id, index));
});

test('when every tagged book leaves, the tower stands empty without failing', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, activeTags: ['fantasy', 'science-fiction', 'cozy'] });
  assert.equal(arrangement.floors.length, 0);
  assert.equal(arrangement.slots.length, books.length);
});

test('a toggled tag that no remaining book carries still gets an empty district', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, activeTags: ['litrpg-progression', 'grimdark'] });
  const empty = arrangement.districts.find((d) => d.id === 'grimdark');
  assert.equal(empty.workCount, 0);
});
