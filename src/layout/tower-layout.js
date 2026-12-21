// The tower: the starting layout (vision §2). Every book stands on one tall,
// square bookshelf tower in front of the booth, toward the sun. Each shelf
// group (a prolific author, or a surname letter) gets its own floor, so the
// tower reads like the radial floor's alphabet stood on end: A at the ground,
// Z in the sky. Books fill a floor's decks top to bottom, and each floor
// starts one face further round, so reading order spirals up the tower.

import { buildShelfTree } from './shelf-groups.js';
import { BAY, BOOK, SLOTS_PER_DECK } from './dimensions.js';

export const TOWER_CENTER = Object.freeze({ x: 0, z: -16 });
export const TOWER_FACES = 4;
export const DECK_PITCH = 0.4;
export const LANDING_HEIGHT = 0.6; // clear band under each floor for its sign
export const SPIRE_HEIGHT = 40; // the frame keeps rising into the haze above the last floor
const FACE_OFFSET = BAY.width / 2 + BAY.depth / 2; // from the tower axis to a bay's center
const DECK_BOARD_LIFT = 0.15;
const BLANK_SLOT = -1;

export function arrangeTower(books) {
  const groups = books.length === 0 ? [] : buildShelfTree(books).children[0].children.flatMap((section) => (
    section.children.map((group) => ({ ...group, section: section.name }))
  ));
  const floors = [];
  const bays = [];
  const slots = [];
  let baseY = 0;
  groups.forEach((group, floorIndex) => {
    const sequence = slotSequenceOf(group.books);
    const deckCount = Math.ceil(sequence.length / (SLOTS_PER_DECK * TOWER_FACES));
    const topY = baseY + LANDING_HEIGHT + deckCount * DECK_PITCH;
    const firstFace = floorIndex % TOWER_FACES;
    const floorBays = Array.from({ length: TOWER_FACES }, (_, k) => {
      const bay = { id: bays.length + k, floorIndex, ...facePose((firstFace + k) % TOWER_FACES), y: baseY + LANDING_HEIGHT, deckCount };
      return bay;
    });
    bays.push(...floorBays);
    sequence.forEach((bookId, index) => {
      if (bookId !== BLANK_SLOT) slots.push(placeOnFloor({ bookId, index, floorBays, topY }));
    });
    floors.push({ name: group.name, section: group.section, workCount: group.books.length, baseY, topY, firstFace, firstBayId: floorBays[0].id });
    baseY = topY;
  });
  return {
    camp: { radius: Math.hypot(TOWER_CENTER.x, TOWER_CENTER.z) },
    focus: { x: TOWER_CENTER.x, y: baseY / 2, z: TOWER_CENTER.z, height: baseY },
    floors,
    bays,
    regions: [],
    slots,
  };
}

// A series stays together with a blank slot either side, as on the radial floor.
function slotSequenceOf(books) {
  const sequence = [];
  let previous;
  for (const book of books) {
    const isRunBoundary = previous && (previous.author !== book.author || previous.series !== book.series)
      && Boolean(previous.series || book.series);
    if (isRunBoundary && sequence.length % SLOTS_PER_DECK !== 0) sequence.push(BLANK_SLOT);
    sequence.push(book.id);
    previous = book;
  }
  return sequence;
}

// Face k looks outward along (sin a, cos a); a bay's front faces that way.
function facePose(face) {
  const angle = (face * 2 * Math.PI) / TOWER_FACES;
  return {
    x: TOWER_CENTER.x + Math.sin(angle) * FACE_OFFSET,
    z: TOWER_CENTER.z + Math.cos(angle) * FACE_OFFSET,
    rotationY: angle,
  };
}

// Fills a whole deck around all four faces before dropping to the next deck.
function placeOnFloor({ bookId, index, floorBays, topY }) {
  const deck = Math.floor(index / (SLOTS_PER_DECK * TOWER_FACES));
  const withinDeck = index % (SLOTS_PER_DECK * TOWER_FACES);
  const bay = floorBays[Math.floor(withinDeck / SLOTS_PER_DECK)];
  const slot = withinDeck % SLOTS_PER_DECK;
  const localX = -BAY.width / 2 + BAY.sideMargin + BOOK.thickness / 2 + slot * (BOOK.thickness + BOOK.gap);
  const y = topY - (deck + 1) * DECK_PITCH + DECK_BOARD_LIFT + BOOK.height / 2;
  const cos = Math.cos(bay.rotationY);
  const sin = Math.sin(bay.rotationY);
  return { bookId, bayId: bay.id, position: [bay.x + localX * cos, y, bay.z - localX * sin], rotationY: bay.rotationY };
}
