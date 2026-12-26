// The living layout (vision §2, phase L2): the tower plus one floor district
// per toggled tag. Each district is a wedge of the floor around the booth with
// its own shelves. A book goes to the district of the first toggled tag it
// carries, and gets a multi-tag glyph when it carries more than one. Books
// with no authored tag go to the Off topic shelf, so every book stays
// represented. Tagged books that match no toggled tag stay on the tower,
// which shrinks as books leave.
//
// With an anchor (phase D1) a Near district comes first: the anchor and the
// books near it, nearest first. Toggled tags then limit which near books it
// holds; the others go back to their usual place.
//
// A v1 lens (LOG-LAYOUT-010) is a layout of its own: every matching book
// stands in its lens district. Toggled tags still limit who stands there, and
// the rest go to Off topic.
//
// A committed query (LOG-UI-006) is a filter on top of the lens and the
// toggled tags. A book that matches stays in its usual place. A book that
// does not match goes to Off topic.

import { arrangeTower } from './tower-layout.js';
import { packBand } from './shelf-packing.js';
import { compareForShelving } from './shelf-groups.js';
import { regionWeightOf } from './region-weight.js';
import { SECTIONS_INNER_RADIUS, WALK_RING_OUTER_RADIUS } from './dimensions.js';
import { FIRST_SECTION_ANGLE, FULL_TURN } from './world-layout.js';
import { PLACEMENT } from '../tags/summarize-tags.js';
import { isLayoutLens, lensCatalog, lensLabel, LENSES, STARTING_LENS } from './lenses.js';
import {
  compareByFinishOrder, isWaitingYear, parkSlots,
} from './time-slider.js';

export const OFF_TOPIC_DISTRICT = 'off-topic';
export const NEAR_DISTRICT = 'near';
export const DISTRICT_KINDS = Object.freeze({
  tag: 'tag', offTopic: 'off-topic', near: 'near', lens: 'lens',
});
// The wedge toward the tower stays clear, so the booth keeps its view of it.
const TOWER_GAP_HALF_ANGLE = 0.42;
// A district this narrow still fits one bay per row near the booth.
const MIN_DISTRICT_ANGLE = 0.3;
const DISTRICTS_START = FIRST_SECTION_ANGLE + TOWER_GAP_HALF_ANGLE;
const DISTRICTS_END = FIRST_SECTION_ANGLE + FULL_TURN - TOWER_GAP_HALF_ANGLE;

// near: { anchorId, anchorIds, bookIds, name } with bookIds nearest first, or undefined.
// A book anchor uses anchorId. A series or author anchor lists every member in anchorIds.
// queryIds: Set of book ids that match the committed query, or undefined.
export function arrangeLiving(books, activeTags, near, lens = STARTING_LENS, queryIds, timeYear) {
  if (isLayoutLens(lens)) return arrangeLensLiving(books, lens, activeTags, near, queryIds, timeYear);
  if (activeTags.length === 0 && !near && !queryIds) return { ...arrangeTower(books), districts: [], glyphs: new Map() };
  const nearMember = near && nearMemberOf(books, activeTags, near, queryIds);
  const { members, towerBooks, glyphs } = sortIntoDistricts(
    books, activeTags, new Set(nearMember?.books.map((book) => book.id)), queryIds,
  );
  if (nearMember) members.unshift(nearMember);
  return composeTowerDistricts(books, towerBooks, members, glyphs);
}

// Radial floor grouped by a v1 lens. Tags stay in force as a filter: books
// that miss the toggled tags stand in Off topic. The Tags lens keeps the A to
// Z radial floor, which still ignores tags.
export function arrangeRadialLens(books, lens, activeTags, near, queryIds, timeYear) {
  if (!isLayoutLens(lens)) throw new Error(`Lens "${lens}" does not rearrange the radial floor`);
  const nearMember = near && nearMemberOf(books, activeTags, near, queryIds);
  const sorted = sortIntoLensDistricts(
    books, lens, activeTags, new Set(nearMember?.books.map((book) => book.id) ?? []), queryIds,
  );
  const { members, parked } = applyTimeSlider(sorted.members, lens, timeYear);
  if (nearMember) members.unshift(nearMember);
  const districts = layOutDistricts(members, books, 0, { aroundTower: false });
  const outerRadius = districts.length ? Math.max(...districts.map((district) => district.radius1)) : SECTIONS_INNER_RADIUS;
  return {
    camp: { radius: outerRadius },
    focus: { x: 0, y: 0, z: 0, height: 0 },
    floors: [],
    bays: districts.flatMap((district) => district.bays),
    slots: [...districts.flatMap((district) => district.slots), ...parkSlots(parked)],
    regions: radialRegionsOf(lens, books, districts),
    districts: districts.map(({ bays, slots, ...district }) => district),
    glyphs: sorted.glyphs,
  };
}

function arrangeLensLiving(books, lens, activeTags, near, queryIds, timeYear) {
  const nearMember = near && nearMemberOf(books, activeTags, near, queryIds);
  const sorted = sortIntoLensDistricts(
    books, lens, activeTags, new Set(nearMember?.books.map((book) => book.id) ?? []), queryIds,
  );
  const { members, parked } = applyTimeSlider(sorted.members, lens, timeYear);
  if (nearMember) members.unshift(nearMember);
  const arrangement = composeTowerDistricts(books, [], members, sorted.glyphs);
  return { ...arrangement, slots: [...arrangement.slots, ...parkSlots(parked)] };
}

// Year lens shelves read in finish order. When the time slider is set, years
// after that year stay off the plane and their books wait under the grid.
function applyTimeSlider(members, lens, timeYear) {
  if (lens !== LENSES.year) return { members, parked: [] };
  const parked = [];
  const next = [];
  for (const member of members) {
    const risen = [];
    for (const book of member.books) {
      if (isWaitingYear(book, timeYear)) parked.push(book);
      else risen.push(book);
    }
    if (member.id.startsWith('year-')) {
      const year = Number(member.id.slice(5));
      if (timeYear !== undefined && year > timeYear) continue;
      next.push({ ...member, books: [...risen].sort(compareByFinishOrder), isRanked: true });
      continue;
    }
    // A filter may have sent a later-year book to Off topic. It still waits
    // under the grid. An empty Off topic shelf is left off the plane.
    if (member.id === OFF_TOPIC_DISTRICT && risen.length === 0) continue;
    next.push({ ...member, books: risen });
  }
  parked.sort(compareByFinishOrder);
  return { members: next, parked };
}

function composeTowerDistricts(books, towerBooks, members, glyphs) {
  const tower = arrangeTower(towerBooks);
  const districts = members.length ? layOutDistricts(members, books, tower.bays.length) : [];
  const outerRadius = districts.length ? Math.max(...districts.map((district) => district.radius1)) : tower.camp.radius;
  return {
    ...tower,
    camp: { radius: Math.max(tower.camp.radius, outerRadius) },
    bays: [...tower.bays, ...districts.flatMap((district) => district.bays)],
    slots: [...tower.slots, ...districts.flatMap((district) => district.slots)],
    districts: districts.map(({ bays, slots, ...district }) => district),
    glyphs,
  };
}

function nearMemberOf(books, activeTags, near, queryIds) {
  const byId = new Map(books.map((book) => [book.id, book]));
  const anchorIds = anchorIdsOf(near);
  const anchors = anchorIds.map((id) => byId.get(id)).filter(Boolean);
  const anchorIdSet = new Set(anchorIds);
  const carriesActiveTag = (book) => activeTags.length === 0 || book.tagging.tags.some((tag) => activeTags.includes(tag.slug));
  const nearby = near.bookIds.map((id) => byId.get(id)).filter((book) => (
    book && !anchorIdSet.has(book.id) && carriesActiveTag(book) && passesQuery(book, queryIds)
  ));
  const name = near.name ?? `Near ${anchors[0]?.title ?? ''}`;
  return {
    id: NEAR_DISTRICT, kind: DISTRICT_KINDS.near, order: activeTags.length + 1, name,
    books: [...anchors, ...nearby], isRanked: true,
  };
}

function anchorIdsOf(near) {
  if (Array.isArray(near.anchorIds) && near.anchorIds.length > 0) return near.anchorIds;
  return near.anchorId !== undefined ? [near.anchorId] : [];
}

// nearIds: books already on the Near district, which no other district takes.
function sortIntoDistricts(books, activeTags, nearIds, queryIds) {
  const members = new Map([
    ...activeTags.map((slug) => [slug, { id: slug, kind: DISTRICT_KINDS.tag, order: activeTags.indexOf(slug), books: [] }]),
    [OFF_TOPIC_DISTRICT, { id: OFF_TOPIC_DISTRICT, kind: DISTRICT_KINDS.offTopic, order: activeTags.length, books: [] }],
  ]);
  const towerBooks = [];
  const glyphs = new Map();
  for (const book of books) {
    const matched = matchingTags(book, activeTags);
    if (matched.length > 1) glyphs.set(book.id, matched);
    if (nearIds.has(book.id)) continue;
    if (!passesQuery(book, queryIds)) {
      members.get(OFF_TOPIC_DISTRICT).books.push(book);
      continue;
    }
    if (matched.length > 0) members.get(matched[0]).books.push(book);
    else if (book.tagging.placement === PLACEMENT.offTopic) members.get(OFF_TOPIC_DISTRICT).books.push(book);
    else towerBooks.push(book);
  }
  return { members: [...members.values()], towerBooks, glyphs };
}

function sortIntoLensDistricts(books, lens, activeTags, nearIds, queryIds) {
  const catalog = lensCatalog(lens, books);
  const members = catalog.districts.map((district, order) => ({
    id: district.id, kind: DISTRICT_KINDS.lens, order, name: district.name, books: [],
  }));
  const byId = new Map(members.map((member) => [member.id, member]));
  const needsOffTopic = activeTags.length > 0 || Boolean(queryIds);
  if (needsOffTopic) {
    members.push({
      id: OFF_TOPIC_DISTRICT, kind: DISTRICT_KINDS.offTopic, order: members.length, name: 'Off topic', books: [],
    });
    byId.set(OFF_TOPIC_DISTRICT, members.at(-1));
  }
  // Multi-tag diamonds belong to tag districts. A v1 lens groups by a field,
  // so its district ids are not tag slugs and glyphs stay empty.
  const glyphs = new Map();
  for (const book of books) {
    const matched = matchingTags(book, activeTags);
    if (nearIds.has(book.id)) continue;
    if (!passesQuery(book, queryIds) || (activeTags.length > 0 && matched.length === 0)) {
      byId.get(OFF_TOPIC_DISTRICT).books.push(book);
      continue;
    }
    const id = catalog.idOf(book);
    const member = byId.get(id);
    if (!member) throw new Error(`Lens "${lens}" has no district "${id}"`);
    member.books.push(book);
  }
  return { members, glyphs };
}

function passesQuery(book, queryIds) {
  return !queryIds || queryIds.has(book.id);
}

function matchingTags(book, activeTags) {
  return activeTags.filter((slug) => book.tagging.tags.some((tag) => tag.slug === slug));
}

// The Near district and then tag or lens districts run clockwise from the
// tower's right; the Off topic shelf closes the circle at the tower's left.
// On the radial floor the same districts fill the whole circle.
function layOutDistricts(members, allBooks, firstBayId, { aroundTower = true } = {}) {
  const start = aroundTower ? DISTRICTS_START : FIRST_SECTION_ANGLE;
  const end = aroundTower ? DISTRICTS_END : FIRST_SECTION_ANGLE + FULL_TURN;
  const anglePerWeight = FULL_TURN / regionWeightOf(allBooks);
  const naturalWidths = members.map((member) => Math.max(MIN_DISTRICT_ANGLE, regionWeightOf(member.books) * anglePerWeight));
  const available = end - start;
  const fit = Math.min(1, available / naturalWidths.reduce((sum, width) => sum + width, 0));
  const widths = naturalWidths.map((width) => width * fit);
  let nextAngle = start;
  let nextBayId = firstBayId;
  return members.map((member, index) => {
    const isOffTopic = aroundTower && member.kind === DISTRICT_KINDS.offTopic;
    const angle0 = isOffTopic ? end - widths[index] : nextAngle;
    const angle1 = angle0 + widths[index];
    nextAngle = angle1;
    const district = packDistrict(member, { angle0, angle1, firstBayId: nextBayId });
    nextBayId += district.bays.length;
    return district;
  });
}

function packDistrict({ id, kind, order, name, books, isRanked }, { angle0, angle1, firstBayId }) {
  const shelved = isRanked ? books : [...books].sort(compareForShelving);
  const band = packBand({ books: shelved, angle0, angle1, innerRadius: SECTIONS_INNER_RADIUS, stagger: order });
  const regionId = `group-district-${id}`;
  const bays = band.bays.map((bay, index) => ({ ...bay, id: firstBayId + index, regionId, districtId: id }));
  const slots = band.placements.map(({ bayIndex, ...placement }) => ({ ...placement, bayId: firstBayId + bayIndex }));
  return {
    id, kind, order, ...(name && { name }), workCount: books.length, angle0, angle1,
    radius0: SECTIONS_INNER_RADIUS, radius1: Math.max(band.outerRadius, SECTIONS_INNER_RADIUS + 2), bays, slots,
  };
}

function radialRegionsOf(lens, books, districts) {
  const regions = [{
    id: 'genre-0', kind: 'genre', name: lensLabel(lens), workCount: books.length,
    angle0: FIRST_SECTION_ANGLE, angle1: FIRST_SECTION_ANGLE + FULL_TURN,
    radius0: WALK_RING_OUTER_RADIUS, radius1: SECTIONS_INNER_RADIUS,
  }];
  for (const district of districts) {
    regions.push({
      id: `section-district-${district.id}`, kind: 'section', name: district.name ?? district.id,
      workCount: district.workCount, angle0: district.angle0, angle1: district.angle1,
      radius0: district.radius0, radius1: district.radius1,
    });
  }
  return regions;
}
