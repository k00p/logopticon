// Packs a shelf group's books onto wireframe bays inside one band of the radial
// floor (§2.4, §7.7). A band is an annular sector: bays stand in arcs around the
// booth with their fronts toward it, and reading runs clockwise as seen from the
// booth. A series stays together in reading order, with a blank slot on either
// side so it reads as a group; standalone books by different authors pack tight.

import {
  AISLE_WIDTH, BAY, BAY_SPACING, BOOK, ROW_PITCH, SLOTS_PER_BAY, SLOTS_PER_DECK, WEDGE_SIDE_MARGIN,
} from './dimensions.js';

const BLANK_SLOT = -1;
const CAPTION_MAX_NAMES = 2;
const MAX_ROWS_PER_BAND = 40;

// Angle `a` is measured so that x = r cos a and z = r sin a. Looking outward,
// increasing `a` runs to the viewer's right.
export function packBand({ books, angle0, angle1, innerRadius, stagger = 0 }) {
  const slots = slotSequenceOf(books);
  const bayCount = Math.ceil(slots.length / SLOTS_PER_BAY);
  const { bays, outerRadius } = bayPositions({ bayCount, angle0, angle1, innerRadius, stagger });

  const placements = [];
  slots.forEach((bookId, slotIndex) => {
    if (bookId !== BLANK_SLOT) placements.push(placeInBay(bays, bookId, slotIndex));
  });
  const byBay = Map.groupBy(placements, (placement) => placement.bayIndex);
  bays.forEach((bay, index) => {
    bay.caption = captionOf((byBay.get(index) ?? []).map((p) => p.bookId), books);
  });
  return { bays, placements, outerRadius };
}

function slotSequenceOf(books) {
  const slots = [];
  let previous;
  for (const book of books) {
    const startsNewDeck = slots.length % SLOTS_PER_DECK === 0;
    if (previous && isSeriesBoundary(previous, book) && !startsNewDeck) slots.push(BLANK_SLOT);
    slots.push(book.id);
    previous = book;
  }
  return slots;
}

function isSeriesBoundary(previous, next) {
  const isSameRun = previous.author === next.author && previous.series === next.series;
  return !isSameRun && Boolean(previous.series || next.series);
}

// Rows run outward from the band's inner edge, one aisle behind the previous
// band. A row that is too narrow for even one bay is skipped, so a thin wedge
// reaches outward until it is wide enough. Adjacent rows (and neighbouring
// bands, via `stagger`) sit in different angular lanes so a shelf does not
// hide the one behind it from the booth.
function bayPositions({ bayCount, angle0, angle1, innerRadius, stagger }) {
  const bays = [];
  let backRadius = innerRadius;
  for (let row = 0; bays.length < bayCount; row += 1) {
    if (row >= MAX_ROWS_PER_BAND) {
      throw new Error(`Wedge of ${(angle1 - angle0).toFixed(3)} rad at radius ${innerRadius.toFixed(1)} m is too narrow for ${bayCount} bays`);
    }
    const frontRadius = innerRadius + AISLE_WIDTH + row * ROW_PITCH;
    const usable = frontRadius * (angle1 - angle0) - 2 * WEDGE_SIDE_MARGIN;
    const capacity = Math.floor(usable / BAY_SPACING);
    if (capacity < 1) continue;
    const centerRadius = frontRadius + BAY.depth / 2;
    const baysInRow = Math.min(capacity, bayCount - bays.length);
    const slack = usable - baysInRow * BAY_SPACING;
    for (const angle of rowAngles({ angle0, angle1, centerRadius, baysInRow, slack, row, stagger })) {
      bays.push(bayAt(centerRadius, angle));
    }
    backRadius = frontRadius + BAY.depth;
  }
  return { bays, outerRadius: backRadius };
}

// Spreads single-bay rows across the wedge so no two share a heading, even
// when there are more rows than the wedge can fit side by side.
const GOLDEN_FRACTION = 0.6180339887498949;

function rowAngles({ angle0, angle1, centerRadius, baysInRow, slack, row, stagger }) {
  const middleAngle = (angle0 + angle1) / 2;
  const spacing = BAY_SPACING / centerRadius;
  if (baysInRow === 1) {
    const travel = Math.max(0, slack);
    const t = ((row + stagger) * GOLDEN_FRACTION) % 1;
    return [middleAngle + (t - 0.5) * travel / centerRadius];
  }
  const shift = ((row + stagger) % 2 === 0 ? -1 : 1) * Math.min(BAY_SPACING / 2, slack / 2);
  const start = middleAngle + shift / centerRadius - ((baysInRow - 1) / 2) * spacing;
  return Array.from({ length: baysInRow }, (_, i) => start + i * spacing);
}

function bayAt(radius, angle) {
  const x = radius * Math.cos(angle);
  const z = radius * Math.sin(angle);
  return { x, z, rotationY: Math.atan2(-x, -z) }; // front faces the booth
}

function placeInBay(bays, bookId, slotIndex) {
  const bayIndex = Math.floor(slotIndex / SLOTS_PER_BAY);
  const deck = Math.floor((slotIndex % SLOTS_PER_BAY) / SLOTS_PER_DECK);
  const slot = slotIndex % SLOTS_PER_DECK;
  const bay = bays[bayIndex];
  const localX = -BAY.width / 2 + BAY.sideMargin + BOOK.thickness / 2 + slot * (BOOK.thickness + BOOK.gap);
  const y = BAY.deckHeights[deck] + BOOK.height / 2;
  const cos = Math.cos(bay.rotationY);
  const sin = Math.sin(bay.rotationY);
  return {
    bookId,
    bayIndex,
    position: [bay.x + localX * cos, y, bay.z - localX * sin],
    rotationY: bay.rotationY,
  };
}

function captionOf(bookIds, books) {
  const byId = new Map(books.map((book) => [book.id, book]));
  const names = [];
  for (const id of bookIds) {
    const book = byId.get(id);
    const name = book.series || book.author;
    if (!names.includes(name)) names.push(name);
  }
  return names.length > CAPTION_MAX_NAMES ? `${names[0]} … ${names.at(-1)}` : names.join(' · ');
}
