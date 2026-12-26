import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrange, LAYOUTS } from '../src/layout/layouts.js';
import { NEAR_DISTRICT, DISTRICT_KINDS } from '../src/layout/living-layout.js';

const TAG_PATTERN = [['fantasy'], ['science-fiction'], ['fantasy', 'litrpg-progression'], []];
const books = Array.from({ length: 200 }, (_, id) => {
  const slugs = TAG_PATTERN[id % TAG_PATTERN.length];
  return {
    id, title: `Work ${id}`, author: ['Ann Ames', 'Bo Brook'][id % 2], series: '', seriesNumber: '', status: 'read',
    tagging: { tags: slugs.map((slug) => ({ slug })), placement: slugs.length ? 'tagged' : 'off-topic' },
  };
});
const districtOf = (arrangement, id) => arrangement.bays[arrangement.slots[id].bayId].districtId;
// Anchor 2 with a ranked list that mixes fantasy (0 mod 4), sci-fi (1 mod 4) and progression (2 mod 4) books.
const near = { anchorId: 2, bookIds: [6, 10, 5, 0, 9] };

test('the near district holds the anchor and its near books, anchor first, in nearness order', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, activeTags: [], near });
  const district = arrangement.districts.find((d) => d.id === NEAR_DISTRICT);
  assert.equal(district.kind, DISTRICT_KINDS.near);
  assert.equal(district.name, 'Near Work 2');
  assert.equal(district.workCount, 6);
  const order = [2, ...near.bookIds];
  order.forEach((id) => assert.equal(districtOf(arrangement, id), NEAR_DISTRICT, `book ${id}`));
  const bayIds = order.map((id) => arrangement.slots[id].bayId);
  bayIds.forEach((bayId, index) => assert.ok(index === 0 || bayId >= bayIds[index - 1], 'shelved in nearness order'));
});

test('every book, read or not, still gets exactly one slot of its own with an anchor', () => {
  for (const activeTags of [[], ['fantasy'], ['science-fiction', 'fantasy']]) {
    const { slots } = arrange(LAYOUTS.tower, { books, activeTags, near });
    assert.equal(slots.length, books.length);
    slots.forEach((slot, index) => assert.equal(slot.bookId, index));
    const places = new Set(slots.map((slot) => slot.position.map((value) => value.toFixed(3)).join(',')));
    assert.equal(places.size, books.length);
  }
});

test('a toggled tag limits the near books to those that carry it; the rest go back to their usual place', () => {
  const arrangement = arrange(LAYOUTS.tower, { books, activeTags: ['science-fiction'], near });
  assert.equal(districtOf(arrangement, 2), NEAR_DISTRICT, 'the anchor always stays');
  assert.equal(districtOf(arrangement, 5), NEAR_DISTRICT);
  assert.equal(districtOf(arrangement, 9), NEAR_DISTRICT);
  assert.equal(districtOf(arrangement, 1), 'science-fiction');
  assert.equal(districtOf(arrangement, 6), undefined, 'a fantasy book goes back to the tower');
});

test('the near district comes first, and tag districts keep their toggle order and tints', () => {
  const { districts } = arrange(LAYOUTS.tower, { books, activeTags: ['fantasy', 'science-fiction'], near });
  assert.deepEqual(districts.map((d) => d.id), [NEAR_DISTRICT, 'fantasy', 'science-fiction', 'off-topic']);
  assert.deepEqual(districts.filter((d) => d.kind === DISTRICT_KINDS.tag).map((d) => d.order), [0, 1]);
  for (let i = 1; i < districts.length; i += 1) assert.ok(districts[i].angle0 >= districts[i - 1].angle1 - 1e-9);
});

test('a series anchor stands every member in Near, then the near books', () => {
  const seriesNear = { anchorIds: [2, 6], bookIds: [10, 5], name: 'Near series Lantern Cycle' };
  const arrangement = arrange(LAYOUTS.tower, { books, activeTags: [], near: seriesNear });
  const district = arrangement.districts.find((d) => d.id === NEAR_DISTRICT);
  assert.equal(district.name, 'Near series Lantern Cycle');
  assert.equal(district.workCount, 4);
  for (const id of [2, 6, 10, 5]) assert.equal(districtOf(arrangement, id), NEAR_DISTRICT, `book ${id}`);
});

test('the radial floor ignores the anchor', () => {
  const plain = arrange(LAYOUTS.radial, { books, activeTags: [] });
  const anchored = arrange(LAYOUTS.radial, { books, activeTags: [], near });
  assert.deepEqual(anchored.slots, plain.slots);
});
