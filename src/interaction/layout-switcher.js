// Moves every book from the current arrangement to the next one. A view is
// the layout, the lens, the toggled tags in toggle order, and the anchor's
// near books (phase D1) if an anchor is set. The radial floor ignores tags
// and the anchor on the Tags lens; toggling a tag or setting an anchor brings
// the tower back. A v1 lens keeps the current Tower or Radial geometry.
// Books school to their new shelves (layout/swarm.js) while the new shelves
// rise from their portals; reduced motion cuts in one step. The current slot
// of a book lives on the book itself (position, rotationY, bayId), which is
// what the meshes, glow and inspector read.

import { planSwarm, placeSwarmBook } from '../layout/swarm.js';
import { LAYOUTS } from '../layout/layouts.js';
import { isLens, isLayoutLens, STARTING_LENS } from '../layout/lenses.js';

const SCENERY_SWAP_AT = 0.35;
const RISE_SHARE = 0.4; // of the move, from the swap
// Every anchor and slider stop is a new view, so only the latest arrangements are kept.
const KEPT_ARRANGEMENTS = 16;

// Each book keeps its own position array, so the swarm can write into it in place.
export function standBooksAt(books, arrangement) {
  books.forEach((book, index) => {
    const { position, ...slot } = arrangement.slots[index];
    Object.assign(book, slot);
    book.position = [...position];
  });
}

export class LayoutSwitcher {
  onViewChange = () => {};
  onArrangementChange = () => {};
  #books;
  #world;
  #arrange;
  #isMotionReduced;
  #move;
  #arrangements = new Map();
  view;
  arrangement;

  // arrange(layout, { books, activeTags, near, lens }) is layout/layouts.js arrange().
  constructor({ books, world, arrange, startingView, isMotionReduced }) {
    this.#books = books;
    this.#world = world;
    this.#arrange = arrange;
    this.#isMotionReduced = isMotionReduced;
    this.view = { lens: STARTING_LENS, ...startingView };
    this.arrangement = this.#arrangementOf(this.view);
  }

  get isMoving() {
    return Boolean(this.#move);
  }

  get layout() {
    return this.view.layout;
  }

  get lens() {
    return this.view.lens;
  }

  switchTo(layout) {
    if (!Object.values(LAYOUTS).includes(layout)) throw new Error(`Unknown layout "${layout}"`);
    this.#show({ ...this.view, layout });
  }

  switchLens(lens) {
    if (!isLens(lens)) throw new Error(`Unknown lens "${lens}"`);
    this.#show({ ...this.view, lens });
  }

  toggleTag(slug) {
    const { activeTags } = this.view;
    const next = activeTags.includes(slug) ? activeTags.filter((tag) => tag !== slug) : [...activeTags, slug];
    const layout = isLayoutLens(this.view.lens) ? this.view.layout : LAYOUTS.tower;
    this.#show({ ...this.view, layout, activeTags: next });
  }

  // near: { anchorId, bookIds, minimum }, bookIds nearest first (discovery/nearness.js).
  setAnchor(near) {
    const layout = isLayoutLens(this.view.lens) ? this.view.layout : LAYOUTS.tower;
    this.#show({ ...this.view, layout, near });
  }

  dropAnchor() {
    this.#show({ ...this.view, near: undefined });
  }

  clearTags() {
    this.#show({ ...this.view, activeTags: [] });
  }

  update(seconds) {
    const move = this.#move;
    if (!move) return;
    if (this.#isMotionReduced()) {
      this.#finish();
      return;
    }
    move.elapsed += seconds;
    const t = Math.min(move.elapsed / move.swarm.seconds, 1);
    if (t >= SCENERY_SWAP_AT && !move.sceneryShown) {
      this.#world.showScenery(this.arrangement);
      move.sceneryShown = true;
    }
    if (move.sceneryShown) this.#world.riseScenery(Math.min(1, (t - SCENERY_SWAP_AT) / RISE_SHARE));
    if (t >= 1) {
      this.#finish();
      return;
    }
    this.#books.forEach((book, index) => placeSwarmBook(move.swarm, index, move.elapsed, book));
    this.#world.bookMeshes.refresh();
  }

  #show(view) {
    const arrangement = this.#arrangementOf(view);
    this.view = view;
    this.onViewChange(view);
    if (arrangement === this.arrangement && !this.#move) return;
    const from = this.#books.map(({ position, rotationY }) => ({ position: [...position], rotationY }));
    this.arrangement = arrangement;
    this.#world.showGlyphs(arrangement);
    this.onArrangementChange(arrangement);
    if (this.#isMotionReduced()) {
      this.#finish();
      return;
    }
    this.#move = { swarm: planSwarm(from, arrangement.slots), elapsed: 0, sceneryShown: false };
  }

  #arrangementOf({ layout, activeTags, near, lens = STARTING_LENS }) {
    const anchorKey = near ? `@${near.anchorId}:${near.bookIds.join(',')}` : '';
    const lensKey = lens ?? STARTING_LENS;
    const radialIgnoresTags = layout === LAYOUTS.radial && !isLayoutLens(lensKey);
    const key = radialIgnoresTags
      ? `${layout}:${lensKey}`
      : `${layout}:${lensKey}:${activeTags.join('|')}${anchorKey}`;
    const arrangement = this.#arrangements.get(key) ?? this.#arrange(layout, {
      books: this.#books, activeTags, near, lens: lensKey,
    });
    this.#arrangements.delete(key);
    this.#arrangements.set(key, arrangement);
    if (this.#arrangements.size > KEPT_ARRANGEMENTS) this.#arrangements.delete(this.#arrangements.keys().next().value);
    return arrangement;
  }

  #finish() {
    this.#move = undefined;
    standBooksAt(this.#books, this.arrangement);
    this.#world.showScenery(this.arrangement);
    this.#world.bookMeshes.refresh();
  }
}
