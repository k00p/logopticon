// World scale defaults from §2.4. One world unit is one meter.

export const BOOK = Object.freeze({ thickness: 0.045, height: 0.22, depth: 0.14, gap: 0.012 });

export const BAY = Object.freeze({
  width: 1.0,
  height: 2.2,
  depth: 0.3,
  sideMargin: 0.03,
  // Deck board heights, top deck first: books are shelved top-left to bottom-right.
  deckHeights: Object.freeze([1.75, 1.35, 0.95, 0.55, 0.15]),
});

export const AISLE_WIDTH = 1.8;
export const ROW_PITCH = BAY.depth + AISLE_WIDTH;
// Neighbouring bays in a row stand a hand apart so tilted bays never touch.
export const BAY_SPACING = BAY.width + 0.06;

export const SLOTS_PER_DECK = Math.floor(
  (BAY.width - 2 * BAY.sideMargin + BOOK.gap) / (BOOK.thickness + BOOK.gap),
);
export const SLOTS_PER_BAY = SLOTS_PER_DECK * BAY.deckHeights.length;

// The radial floor, measured from the booth at the origin (§2.6).
export const BOOTH_RADIUS = 2.8;
export const WALK_RING_OUTER_RADIUS = 7; // clear ring around the booth
export const GENRE_RING_WIDTH = 1.2;
export const SECTIONS_INNER_RADIUS = WALK_RING_OUTER_RADIUS + GENRE_RING_WIDTH;
// Clear channel kept beside the radial edge of a wedge, so you can walk between wedges.
export const WEDGE_SIDE_MARGIN = 0.6;
