// Hover, pull, and put back books (§2.7). Click a book to draw it off the shelf
// and open its card; click again or press Escape to put it back. Double-click
// a book to dolly down and stand in front of its bay. In walk view, Enter pulls
// the book under the center reticle. Touch taps arrive from TouchGestures
// (tap pulls, double tap glides) and look for a book within a fingertip.

import * as THREE from 'three';
import { BOOK } from '../layout/dimensions.js';
import { bookColorOf } from '../scene/book-color.js';
import { bookMatrixOf } from '../scene/book-matrix.js';
import { isFilled } from '../library/book-appearance.js';
import { isTypingTarget } from '../ui/typing-target.js';
import { isParkedBook } from '../layout/time-slider.js';

const CLICK_SLOP_PIXELS = 5;
const TOUCH_PICK_RADIUS_PIXELS = 18; // a fingertip is wider than a spine
const TOUCH_PICK_DIRECTIONS = 8;
const PULL_DISTANCE = 0.28;
const PULL_SECONDS = 0.35;
const SCREEN_CENTER = new THREE.Vector2(0, 0);

export class BookInspector {
  onHover = () => {};
  onPull = () => {};
  onPutBack = () => {};
  #camera;
  #element;
  #bookMeshes;
  #scene;
  #raycaster = new THREE.Raycaster();
  #pointer = new THREE.Vector2();
  #pressedAt;
  #lastPointerType = 'mouse';
  #pulled;
  #isMotionReduced;
  #onStandBefore;

  constructor({ camera, element, scene, bookMeshes, isMotionReduced, onStandBefore }) {
    this.#camera = camera;
    this.#element = element;
    this.#scene = scene;
    this.#bookMeshes = bookMeshes;
    this.#isMotionReduced = isMotionReduced;
    this.#onStandBefore = onStandBefore;
    element.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'touch') this.onHover(this.#bookAt(this.#toPointer(event.clientX, event.clientY)));
    });
    element.addEventListener('pointerleave', () => this.onHover(undefined));
    element.addEventListener('pointerdown', (event) => {
      this.#lastPointerType = event.pointerType;
      this.#pressedAt = { x: event.clientX, y: event.clientY };
    });
    element.addEventListener('click', (event) => this.#onClick(event));
    element.addEventListener('dblclick', (event) => this.#onDoubleClick(event));
    window.addEventListener('keydown', (event) => this.#onKey(event));
  }

  get pulledBook() {
    return this.#pulled?.book;
  }

  get pulledPosition() {
    return this.#pulled?.proxy.position;
  }

  pull(book) {
    if (!book || isParkedBook(book)) return;
    this.putBack();
    this.#bookMeshes.setBookVisible(book, false);
    const proxy = createPulledProxy(book);
    const glyph = this.#bookMeshes.glyphCopyOf(book);
    if (glyph) proxy.add(glyph);
    this.#scene.add(proxy);
    const start = proxy.position.clone();
    const out = new THREE.Vector3(Math.sin(book.rotationY), 0, Math.cos(book.rotationY)).multiplyScalar(PULL_DISTANCE);
    this.#pulled = { book, proxy, start, end: start.clone().add(out), elapsed: this.#isMotionReduced() ? PULL_SECONDS : 0 };
    this.onPull(book);
  }

  putBack() {
    if (!this.#pulled) return;
    const { book, proxy } = this.#pulled;
    this.#scene.remove(proxy);
    proxy.traverse((child) => child.geometry?.dispose());
    this.#bookMeshes.setBookVisible(book, true);
    this.#pulled = undefined;
    this.onPutBack(book);
  }

  update(seconds) {
    if (!this.#pulled) return;
    const pulled = this.#pulled;
    if (this.#isMotionReduced()) pulled.elapsed = PULL_SECONDS;
    else pulled.elapsed = Math.min(pulled.elapsed + seconds, PULL_SECONDS);
    const t = pulled.elapsed / PULL_SECONDS;
    pulled.proxy.position.lerpVectors(pulled.start, pulled.end, 1 - (1 - t) * (1 - t));
  }

  // A tap on a book pulls it; a tap on a pulled book or on empty space puts it back.
  tap(point) {
    this.#select(this.#bookNear(this.#toPointer(point.x, point.y)));
  }

  // A double tap puts any pulled book back and glides to the tapped book's shelf.
  // The put-back comes first: the first tap hid the book it pulled, so only once
  // it is back on its shelf can the second tap find it.
  doubleTap(point) {
    this.putBack();
    const book = this.#bookNear(this.#toPointer(point.x, point.y));
    if (book && !isParkedBook(book)) this.#onStandBefore(book);
  }

  #toPointer(clientX, clientY) {
    const bounds = this.#element.getBoundingClientRect();
    return this.#pointer.set(
      ((clientX - bounds.left) / bounds.width) * 2 - 1,
      -((clientY - bounds.top) / bounds.height) * 2 + 1,
    );
  }

  #bookAt(pointer) {
    this.#raycaster.setFromCamera(pointer, this.#camera);
    const hits = this.#raycaster.intersectObject(this.#bookMeshes.pickingMesh);
    for (const hit of hits) {
      const book = this.#bookMeshes.bookAtInstance(hit.instanceId);
      if (book && !isParkedBook(book)) return book;
    }
    return undefined;
  }

  // The book under the fingertip: the exact spot first, then a ring around it,
  // nearest hit winning.
  #bookNear(pointer) {
    const exact = this.#bookAt(pointer);
    if (exact) return exact;
    const bounds = this.#element.getBoundingClientRect();
    const reach = new THREE.Vector2((2 * TOUCH_PICK_RADIUS_PIXELS) / bounds.width, (2 * TOUCH_PICK_RADIUS_PIXELS) / bounds.height);
    let nearest;
    for (let i = 0; i < TOUCH_PICK_DIRECTIONS; i += 1) {
      const angle = (i / TOUCH_PICK_DIRECTIONS) * 2 * Math.PI;
      this.#raycaster.setFromCamera(new THREE.Vector2(pointer.x + Math.cos(angle) * reach.x, pointer.y + Math.sin(angle) * reach.y), this.#camera);
      const hits = this.#raycaster.intersectObject(this.#bookMeshes.pickingMesh);
      const hit = hits.find((candidate) => {
        const book = this.#bookMeshes.bookAtInstance(candidate.instanceId);
        return book && !isParkedBook(book);
      });
      if (hit && (!nearest || hit.distance < nearest.distance)) nearest = hit;
    }
    return nearest ? this.#bookMeshes.bookAtInstance(nearest.instanceId) : undefined;
  }

  #select(book) {
    if (!book || book === this.pulledBook) this.putBack();
    else this.pull(book);
  }

  #onClick(event) {
    if (this.#lastPointerType === 'touch') return; // taps come through tap()
    const moved = this.#pressedAt && Math.hypot(event.clientX - this.#pressedAt.x, event.clientY - this.#pressedAt.y);
    if (moved > CLICK_SLOP_PIXELS) return;
    this.#select(this.#bookAt(this.#toPointer(event.clientX, event.clientY)));
  }

  #onDoubleClick(event) {
    if (this.#lastPointerType === 'touch') return;
    const book = this.#bookAt(this.#toPointer(event.clientX, event.clientY));
    if (book && !isParkedBook(book)) this.#onStandBefore(book);
  }

  #onKey(event) {
    if (isTypingTarget(event)) return;
    if (event.code === 'Escape') this.putBack();
    if (event.code === 'Enter') {
      const book = this.#bookAt(SCREEN_CENTER);
      if (book) this.pull(book);
    }
  }
}

function createPulledProxy(book) {
  const geometry = new THREE.BoxGeometry(BOOK.thickness, BOOK.height, BOOK.depth);
  const color = bookColorOf(book).multiplyScalar(1.4);
  const group = new THREE.Group();
  if (isFilled(book)) group.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color })));
  group.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: isFilled(book) ? 0xffffff : color })));
  bookMatrixOf(book).decompose(group.position, group.quaternion, group.scale);
  return group;
}
