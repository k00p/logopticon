// LOG-LAYOUT-010: glyph lookup and Radial scenery after a layout switch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrange, LAYOUTS } from '../src/layout/layouts.js';
import { LENSES } from '../src/layout/lenses.js';
import { createWorld } from '../src/world.js';
import { standBooksAt } from '../src/interaction/layout-switcher.js';

function installCanvas() {
  const context = {
    font: '',
    textBaseline: '',
    textAlign: '',
    lineJoin: '',
    lineWidth: 0,
    strokeStyle: '',
    fillStyle: '',
    measureText(text) {
      return { width: String(text).length * 8 };
    },
    strokeText() {},
    fillText() {},
  };
  globalThis.document = {
    createElement(tag) {
      if (tag !== 'canvas') return {};
      return {
        width: 0,
        height: 0,
        getContext() {
          return context;
        },
      };
    },
  };
}

const books = [
  {
    id: 0, title: 'Work 0', author: 'Ann Ames', series: '', seriesNumber: '', status: 'read',
    rating: 5, dateFinished: '2025-01-02', narrator: 'Ada Reader', formats: ['audible'],
    tagging: { tags: [{ slug: 'fantasy' }, { slug: 'science-fiction' }], placement: 'tagged' },
  },
  {
    id: 1, title: 'Work 1', author: 'Bo Brook', series: '', seriesNumber: '', status: 'reading',
    rating: 0, dateFinished: '', narrator: '', formats: ['kindle'],
    tagging: { tags: [{ slug: 'science-fiction' }], placement: 'tagged' },
  },
  {
    id: 2, title: 'Work 2', author: 'Cy Cole', series: '', seriesNumber: '', status: 'want',
    rating: 0, dateFinished: '', narrator: '', formats: ['print'],
    tagging: { tags: [{ slug: 'fantasy' }], placement: 'tagged' },
  },
];

function withWorld(run) {
  const previous = globalThis.document;
  installCanvas();
  try {
    const placed = books.map((book) => ({ ...book, position: [0, 0, 0], rotationY: 0 }));
    const world = createWorld(placed, { nameOf: (slug) => slug });
    return run(world, placed);
  } finally {
    globalThis.document = previous;
  }
}

function sceneryObjects(world) {
  return world.scene.children.filter((child) => child !== world.bookMeshes.object
    && child !== world.hoverGlow.object
    && child !== world.selectedGlow.object);
}

function watchDispose(object) {
  const flags = [];
  object.traverse((node) => {
    if (!node.geometry) return;
    const flag = { disposed: false };
    node.geometry.addEventListener('dispose', () => {
      flag.disposed = true;
    });
    flags.push(flag);
  });
  return flags;
}

test('showGlyphs skips a missing district instead of throwing on a v1 lens', () => {
  withWorld((world, placed) => {
    const tagsLens = arrange(LAYOUTS.tower, {
      books: placed, lens: LENSES.tags, activeTags: ['fantasy', 'science-fiction'],
    });
    standBooksAt(placed, tagsLens);
    world.showScenery(tagsLens);
    world.showGlyphs(tagsLens);
    assert.ok(tagsLens.glyphs.size > 0);

    const rating = arrange(LAYOUTS.tower, {
      books: placed, lens: LENSES.rating, activeTags: ['fantasy', 'science-fiction'],
    });
    standBooksAt(placed, rating);
    assert.equal(rating.glyphs.size, 0);
    assert.doesNotThrow(() => world.showGlyphs(rating));
    assert.doesNotThrow(() => world.showGlyphs({
      glyphs: new Map([[0, ['fantasy', 'science-fiction']]]),
      districts: rating.districts,
    }));
  });
});

test('returning to a cached Radial arrangement builds fresh scenery', () => {
  withWorld((world, placed) => {
    const radial = arrange(LAYOUTS.radial, { books: placed, lens: LENSES.tags });
    const tower = arrange(LAYOUTS.tower, { books: placed, lens: LENSES.tags });
    standBooksAt(placed, radial);
    world.showScenery(radial);
    const firstRadial = world.scene.children.at(-1);
    const firstFlags = watchDispose(firstRadial);

    standBooksAt(placed, tower);
    world.showScenery(tower);
    assert.equal(firstFlags.some((flag) => flag.disposed), true);
    assert.equal(world.scene.children.includes(firstRadial), false);

    standBooksAt(placed, radial);
    world.showScenery(radial);
    const secondRadial = world.scene.children.at(-1);
    assert.notEqual(secondRadial, firstRadial);
    const secondFlags = watchDispose(secondRadial);
    assert.equal(secondFlags.some((flag) => flag.disposed), false);
    assert.ok(sceneryObjects(world).length > 0);
  });
});
