// Composes the baked world: radial floor regions, shelf bays and a slot for
// every book. The browser only loads this result; nothing is laid out per
// frame (§9.3).
//
// Rings run outward from the booth: a clear walking ring, the genre ring, then
// the shelf bands. Sections are angular wedges sized by weight over the full
// 360 degrees; inside a wedge each shelf group is a band stacked outward.

import { hierarchy, partition } from 'd3-hierarchy';
import { buildShelfTree } from './shelf-groups.js';
import { regionWeightOf } from './region-weight.js';
import { packBand } from './shelf-packing.js';
import { SECTIONS_INNER_RADIUS, WALK_RING_OUTER_RADIUS } from './dimensions.js';

export const FULL_TURN = 2 * Math.PI;
// The alphabet starts straight ahead of the booth, toward the sun (-Z), and
// runs clockwise as seen from above.
export const FIRST_SECTION_ANGLE = -Math.PI / 2;

export function layOutWorld(books) {
  const shelfTree = buildShelfTree(books);
  const [genre] = shelfTree.children;
  const sections = sectionWedgesOf(shelfTree);

  const regions = [genreRegion(genre, books.length)];
  const bays = [];
  const slots = [];
  let outerRadius = SECTIONS_INNER_RADIUS;
  sections.forEach(({ section, angle0, angle1 }, sectionIndex) => {
    let bandInnerRadius = SECTIONS_INNER_RADIUS;
    section.children.forEach((group, groupIndex) => {
      const band = packBand({ books: group.books, angle0, angle1, innerRadius: bandInnerRadius, stagger: groupIndex });
      const regionId = `group-${sectionIndex}-${groupIndex}`;
      regions.push(region(regionId, group.kind, group.name, group.books.length, { angle0, angle1, radius0: bandInnerRadius, radius1: band.outerRadius }));
      band.bays.forEach((bay) => bays.push({ id: bays.length, regionId, ...bay }));
      const bayOffset = bays.length - band.bays.length;
      band.placements.forEach((placement) => slots.push({ ...placement, bayId: bayOffset + placement.bayIndex }));
      bandInnerRadius = band.outerRadius;
    });
    const workCount = section.children.reduce((sum, group) => sum + group.books.length, 0);
    regions.push(region(`section-${sectionIndex}`, 'section', section.name, workCount, { angle0, angle1, radius0: SECTIONS_INNER_RADIUS, radius1: bandInnerRadius }));
    outerRadius = Math.max(outerRadius, bandInnerRadius);
  });
  return { camp: { radius: outerRadius }, regions, bays, slots };
}

// D3's partition gives each section its angular share of the full circle.
function sectionWedgesOf(shelfTree) {
  const root = hierarchy(shelfTree, (node) => node.children).sum((node) => (node.books ? regionWeightOf(node.books) : 0));
  partition().size([FULL_TURN, 1])(root);
  const [genreNode] = root.children;
  return genreNode.children.map((node) => ({
    section: node.data,
    angle0: FIRST_SECTION_ANGLE + node.x0,
    angle1: FIRST_SECTION_ANGLE + node.x1,
  }));
}

function genreRegion(genre, workCount) {
  return region('genre-0', 'genre', genre.name, workCount, {
    angle0: FIRST_SECTION_ANGLE,
    angle1: FIRST_SECTION_ANGLE + FULL_TURN,
    radius0: WALK_RING_OUTER_RADIUS,
    radius1: SECTIONS_INNER_RADIUS,
  });
}

function region(id, kind, name, workCount, extent) {
  return { id, kind, name, workCount, ...extent };
}

