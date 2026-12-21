// A bright glow around one book: an additive halo over the book plus a hot
// outline. The caller sets its color every frame. Works for filled and hollow
// books alike, and can follow a book that has been pulled off its shelf.

import * as THREE from 'three';
import { BOOK } from '../layout/dimensions.js';
import { bookMatrixOf } from './book-matrix.js';

const HALO_SCALE = 1.5;
const HALO_OPACITY = 0.38;
const OUTLINE_SCALE = 1.12;
const BOOK_GEOMETRY = new THREE.BoxGeometry(BOOK.thickness, BOOK.height, BOOK.depth);

export function createBookGlow() {
  const halo = new THREE.Mesh(BOOK_GEOMETRY, new THREE.MeshBasicMaterial({
    transparent: true, opacity: HALO_OPACITY, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  halo.scale.setScalar(HALO_SCALE);
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(BOOK_GEOMETRY), new THREE.LineBasicMaterial({ fog: false }));
  outline.scale.setScalar(OUTLINE_SCALE);
  const object = new THREE.Group();
  object.add(halo, outline);
  object.visible = false;

  return {
    object,
    get isShown() {
      return object.visible;
    },
    show(book) {
      bookMatrixOf(book).decompose(object.position, object.quaternion, object.scale);
      object.visible = true;
    },
    // Follows a pulled book: sets the glow's position directly.
    moveTo(position) {
      object.position.copy(position);
    },
    hide() {
      object.visible = false;
    },
    setColor(color) {
      halo.material.color.copy(color);
      outline.material.color.copy(color);
    },
  };
}
