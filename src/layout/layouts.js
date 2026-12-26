// Layouts are functions from (books, active tags, lens) to an arrangement: a
// target slot for every book plus the shelves and floor regions that hold
// them. The scene moves books between arrangements; the swarm animates the
// from/to slots. The tower takes the active tags (phase L2): each toggled tag
// raises a district around the booth, and an anchor (phase D1) raises a Near
// district of the books near it. A v1 lens (LOG-LAYOUT-010) regroups the
// floor by rating, year, narrator, format or status. The radial floor keeps
// its A to Z sections on the Tags lens, and regroups by a v1 lens.

import { arrangeLiving, arrangeRadialLens } from './living-layout.js';
import { STARTING_LENS, isLayoutLens } from './lenses.js';
import { layOutWorld } from './world-layout.js';

export const LAYOUTS = Object.freeze({ tower: 'tower', radial: 'radial' });
export const STARTING_LAYOUT = LAYOUTS.tower;

const ARRANGERS = Object.freeze({
  [LAYOUTS.tower]: ({ books, activeTags, near, lens, queryIds, timeYear }) => (
    arrangeLiving(books, activeTags, near, lens, queryIds, timeYear)
  ),
  [LAYOUTS.radial]: ({ books, activeTags, near, lens, queryIds, timeYear }) => {
    if (isLayoutLens(lens)) return arrangeRadialLens(books, lens, activeTags, near, queryIds, timeYear);
    const world = layOutWorld(books);
    return { ...world, focus: { x: 0, y: 0, z: 0, height: 0 }, districts: [], glyphs: new Map() };
  },
});

// Returns { camp, focus, bays, regions, slots, districts, glyphs, floors? }, with slots in book-id order.
// glyphs maps a book id to the toggled tags it carries, when it carries two or more.
// near is { anchorId, anchorIds, bookIds, name } (bookIds nearest first) or undefined.
// queryIds is a Set of book ids that match the committed query, or undefined.
export function arrange(layout, { books, activeTags = [], near, lens = STARTING_LENS, queryIds, timeYear }) {
  const arranger = ARRANGERS[layout];
  if (!arranger) throw new Error(`Unknown layout "${layout}"`);
  const arrangement = arranger({ books, activeTags, near, lens, queryIds, timeYear });
  const byBook = new Map(arrangement.slots.map((slot) => [slot.bookId, slot]));
  return { layout, lens, ...arrangement, slots: books.map((book) => byBook.get(book.id)) };
}
