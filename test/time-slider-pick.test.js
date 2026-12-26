// LOG-UI-007: parked books wait under the grid and cannot be hovered or pulled.
// Once their year arrives they can be picked again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { arrange, LAYOUTS } from '../src/layout/layouts.js';
import { LENSES } from '../src/layout/lenses.js';
import { isParkedBook, PARKED_BAY_ID } from '../src/layout/time-slider.js';
import { LayoutSwitcher, standBooksAt } from '../src/interaction/layout-switcher.js';
import { createBookMeshes } from '../src/scene/book-meshes.js';
import { BookInspector } from '../src/interaction/book-inspector.js';

function library() {
  return [
    {
      id: 0, title: 'Work 0', author: 'Ann Ames', series: '', seriesNumber: '', status: 'read',
      rating: 5, dateFinished: '2023-03-01', narrator: '', formats: ['kindle'],
      tagging: { tags: [{ slug: 'fantasy' }], placement: 'tagged' },
    },
    {
      id: 1, title: 'Work 1', author: 'Bo Brook', series: '', seriesNumber: '', status: 'read',
      rating: 4, dateFinished: '2024-08-01', narrator: '', formats: ['kindle'],
      tagging: { tags: [{ slug: 'fantasy' }], placement: 'tagged' },
    },
    {
      id: 2, title: 'Work 2', author: 'Cy Cole', series: '', seriesNumber: '', status: 'want',
      rating: 0, dateFinished: '', narrator: '', formats: ['kindle'],
      tagging: { tags: [{ slug: 'fantasy' }], placement: 'tagged' },
    },
  ];
}

function standAt(books, timeYear) {
  const arrangement = arrange(LAYOUTS.tower, { books, lens: LENSES.year, timeYear });
  standBooksAt(books, arrangement);
  return arrangement;
}

function pickingExtent(meshes, book) {
  const matrix = new THREE.Matrix4();
  meshes.pickingMesh.getMatrixAt(book.id, matrix);
  const e = matrix.elements;
  return Math.hypot(e[0], e[1], e[2]);
}

function lookDownCamera(target) {
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  camera.position.set(target[0], 12, target[2] + 0.01);
  camera.lookAt(target[0], target[1], target[2]);
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();
  return camera;
}

function fakeElement() {
  const listeners = {};
  return {
    listeners,
    addEventListener(type, listener) {
      (listeners[type] ??= []).push(listener);
    },
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 100, height: 100 };
    },
    fire(type, event) {
      for (const listener of listeners[type] ?? []) listener(event);
    },
  };
}

function mountInspector(meshes, camera) {
  globalThis.window = { addEventListener() {} };
  const element = fakeElement();
  const scene = new THREE.Scene();
  scene.add(meshes.object);
  meshes.object.updateMatrixWorld(true);
  meshes.pickingMesh.updateMatrixWorld(true);
  const hovered = [];
  const pulled = [];
  const inspector = new BookInspector({
    camera,
    element,
    scene,
    bookMeshes: meshes,
    isMotionReduced: () => true,
    onStandBefore() {},
  });
  inspector.onHover = (book) => hovered.push(book);
  inspector.onPull = (book) => pulled.push(book);
  return { element, inspector, hovered, pulled };
}

function clickCenter(element) {
  element.fire('pointerdown', { pointerType: 'mouse', clientX: 50, clientY: 50 });
  element.fire('click', { clientX: 50, clientY: 50 });
}

test('a parked book is hidden from picking and cannot be hovered or pulled', () => {
  const books = library();
  standAt(books, 2023);
  const parked = books[1];
  assert.equal(parked.bayId, PARKED_BAY_ID);
  assert.equal(isParkedBook(parked), true);

  const meshes = createBookMeshes(books);
  meshes.refresh();
  assert.equal(pickingExtent(meshes, parked), 0);
  assert.ok(pickingExtent(meshes, books[0]) > 0);

  const camera = lookDownCamera(parked.position);
  const { element, inspector, hovered, pulled } = mountInspector(meshes, camera);
  element.fire('pointermove', { pointerType: 'mouse', clientX: 50, clientY: 50 });
  clickCenter(element);
  inspector.tap({ x: 50, y: 50 });
  inspector.pull(parked);

  assert.equal(hovered.at(-1), undefined);
  assert.deepEqual(pulled, []);
  assert.equal(inspector.pulledBook, undefined);
});

function movingWorld(meshes) {
  return {
    showScenery() {},
    riseScenery() {},
    showGlyphs() {},
    bookMeshes: meshes,
  };
}

test('a rising book is drawn during the forward move, and a book that stays parked stays hidden', () => {
  const books = [
    ...library(),
    {
      id: 3, title: 'Work 3', author: 'Dee Dunn', series: '', seriesNumber: '', status: 'read',
      rating: 5, dateFinished: '2025-01-02', narrator: '', formats: ['kindle'],
      tagging: { tags: [{ slug: 'fantasy' }], placement: 'tagged' },
    },
  ];
  standAt(books, 2023);
  const meshes = createBookMeshes(books);
  meshes.refresh();
  const layouts = new LayoutSwitcher({
    books,
    world: movingWorld(meshes),
    arrange,
    startingView: { layout: LAYOUTS.tower, activeTags: [], lens: LENSES.year, timeYear: 2023 },
    isMotionReduced: () => false,
  });
  layouts.setTimeYear(2024);
  layouts.update(0.4);
  assert.equal(layouts.isMoving, true);
  assert.notEqual(books[1].bayId, PARKED_BAY_ID);
  assert.ok(pickingExtent(meshes, books[1]) > 0);
  assert.equal(books[3].bayId, PARKED_BAY_ID);
  assert.equal(pickingExtent(meshes, books[3]), 0);
});

test('a book headed for parking hides during the backward move', () => {
  const books = library();
  standAt(books, 2024);
  const meshes = createBookMeshes(books);
  meshes.refresh();
  const layouts = new LayoutSwitcher({
    books,
    world: movingWorld(meshes),
    arrange,
    startingView: { layout: LAYOUTS.tower, activeTags: [], lens: LENSES.year, timeYear: 2024 },
    isMotionReduced: () => false,
  });
  layouts.setTimeYear(2023);
  layouts.update(0.4);
  assert.equal(layouts.isMoving, true);
  assert.equal(books[1].bayId, PARKED_BAY_ID);
  assert.equal(pickingExtent(meshes, books[1]), 0);
  assert.ok(pickingExtent(meshes, books[0]) > 0);
});

test('once its year arrives the same book can be hovered and pulled', () => {
  const books = library();
  standAt(books, 2024);
  const risen = books[1];
  assert.notEqual(risen.bayId, PARKED_BAY_ID);
  assert.equal(isParkedBook(risen), false);

  const meshes = createBookMeshes(books);
  meshes.refresh();
  assert.ok(pickingExtent(meshes, risen) > 0);

  const camera = lookDownCamera(risen.position);
  const { element, inspector, hovered, pulled } = mountInspector(meshes, camera);
  element.fire('pointermove', { pointerType: 'mouse', clientX: 50, clientY: 50 });
  clickCenter(element);

  assert.equal(hovered.at(-1), risen);
  assert.equal(pulled[0], risen);
  assert.equal(inspector.pulledBook, risen);
});
