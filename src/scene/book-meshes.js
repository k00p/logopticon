// Every book on the plane, drawn in a handful of draw calls (§9.3): instanced
// solids for filled books, one merged line set for hollow outlines, instanced
// marks, multi-tag glyphs, and an invisible instanced proxy used only for picking. `refresh()`
// redraws every book from its current placement after a layout move.

import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { bookColorOf } from './book-color.js';
import { bookMatrixOf } from './book-matrix.js';
import { BOOK } from '../layout/dimensions.js';
import { appearanceOf, FORMS, MARKS } from '../library/book-appearance.js';
import { isParkedBook } from '../layout/time-slider.js';

const BOOK_GEOMETRY = new THREE.BoxGeometry(BOOK.thickness, BOOK.height, BOOK.depth);
const EDGE_POSITIONS = new THREE.EdgesGeometry(BOOK_GEOMETRY).attributes.position.array;
// Unlit face shading for filled books, in BoxGeometry face order
// (+x, -x, +y, -y, +z, -z). The spine faces the aisle (+z) and is brightest.
const FACE_SHADES = Object.freeze([0.5, 0.5, 0.78, 0.35, 1, 0.55]);
const VERTICES_PER_BOX_FACE = 4;
const VERTICES_PER_OUTLINE = EDGE_POSITIONS.length / 3;

const MARK_SHAPES = Object.freeze({
  [MARKS.ownedPip]: { size: [BOOK.thickness * 0.7, 0.02, 0.05], offsetY: -BOOK.height / 2 + 0.012, color: PALETTE.shelfCyan },
  [MARKS.startedCap]: { size: [BOOK.thickness * 1.1, 0.012, BOOK.depth * 1.05], offsetY: BOOK.height / 2 + 0.01, color: PALETTE.lcarsGold },
  // A small floating crown over a candidate, so it reads from across the aisle.
  [MARKS.candidateCrown]: { size: [BOOK.thickness * 0.9, 0.05, BOOK.thickness * 0.9], offsetY: BOOK.height / 2 + 0.06, color: PALETTE.orbShell },
});

export function createBookMeshes(books) {
  const filledBooks = books.filter((book) => appearanceOf(book).form === FORMS.filled);
  const hollowBooks = books.filter((book) => appearanceOf(book).form === FORMS.hollow);
  const filled = createFilledMesh(filledBooks);
  const hollow = createHollowOutlines(hollowBooks);
  const marks = Object.keys(MARK_SHAPES).map((mark) => createMarkMesh(books.filter((b) => appearanceOf(b).mark === mark), mark));
  const picking = createPickingMesh(books);
  const glyphs = createGlyphMesh(books);
  const hidden = new Set();

  const group = new THREE.Group();
  group.add(filled.mesh, hollow.lines, ...marks.map((mark) => mark.mesh), glyphs.mesh, picking.mesh);
  return {
    object: group,
    pickingMesh: picking.mesh,
    bookAtInstance: (instanceId) => books[instanceId],
    refresh() {
      const hiddenNow = hiddenIdsOf(books, hidden);
      filled.write(hiddenNow);
      hollow.write(hiddenNow);
      hollowBooks.forEach((book) => {
        hollow.setVisible(hollow.indexOf.get(book.id), book, !hiddenNow.has(book.id));
      });
      marks.forEach((mark) => mark.write(hiddenNow));
      glyphs.write(hiddenNow);
      picking.write(hiddenNow);
    },
    // colors: Map of book id to the glyph's THREE.Color; books not in it carry none.
    showGlyphs(colors) {
      glyphs.show(colors);
    },
    setBookVisible(book, isVisible) {
      if (isVisible) hidden.delete(book.id);
      else hidden.add(book.id);
      if (filled.indexOf.has(book.id)) filled.setVisible(filled.indexOf.get(book.id), book, isVisible);
      if (hollow.indexOf.has(book.id)) hollow.setVisible(hollow.indexOf.get(book.id), book, isVisible);
      glyphs.write(hiddenIdsOf(books, hidden));
    },
    // A copy of the book's glyph to carry on its pulled copy, or undefined.
    glyphCopyOf(book) {
      return glyphs.copyOf(book);
    },
  };
}

function createFilledMesh(books) {
  const mesh = new THREE.InstancedMesh(shadedBookGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true }), books.length);
  const indexOf = new Map();
  books.forEach((book, index) => {
    mesh.setMatrixAt(index, bookMatrixOf(book));
    mesh.setColorAt(index, bookColorOf(book));
    indexOf.set(book.id, index);
  });
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  return {
    mesh,
    indexOf,
    write(hiddenIds) {
      books.forEach((book, index) => mesh.setMatrixAt(index, hiddenIds.has(book.id) ? hidden : bookMatrixOf(book)));
      mesh.instanceMatrix.needsUpdate = true;
    },
    setVisible(index, book, isVisible) {
      mesh.setMatrixAt(index, isVisible ? bookMatrixOf(book) : hidden);
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

function shadedBookGeometry() {
  const geometry = BOOK_GEOMETRY.clone();
  const shades = FACE_SHADES.flatMap((shade) => Array(VERTICES_PER_BOX_FACE * 3).fill(shade));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  return geometry;
}

function createHollowOutlines(books) {
  const positions = new Float32Array(books.length * EDGE_POSITIONS.length);
  const colors = new Float32Array(positions.length);
  const indexOf = new Map();
  const vertex = new THREE.Vector3();
  const writePositions = () => books.forEach((book, index) => {
    const matrix = bookMatrixOf(book);
    for (let v = 0; v < VERTICES_PER_OUTLINE; v += 1) {
      vertex.fromArray(EDGE_POSITIONS, v * 3).applyMatrix4(matrix);
      vertex.toArray(positions, (index * VERTICES_PER_OUTLINE + v) * 3);
    }
  });
  books.forEach((book, index) => {
    const color = bookColorOf(book);
    indexOf.set(book.id, index);
    for (let v = 0; v < VERTICES_PER_OUTLINE; v += 1) color.toArray(colors, (index * VERTICES_PER_OUTLINE + v) * 3);
  });
  writePositions();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  return {
    lines,
    indexOf,
    // Hidden (pulled) books keep their black outline color, so only positions move.
    write() {
      writePositions();
      geometry.attributes.position.needsUpdate = true;
      geometry.computeBoundingSphere();
    },
    setVisible(index, book, isVisible) {
      const color = isVisible ? bookColorOf(book) : new THREE.Color(0, 0, 0);
      const colorAttribute = geometry.attributes.color;
      for (let v = 0; v < VERTICES_PER_OUTLINE; v += 1) colorAttribute.setXYZ(index * VERTICES_PER_OUTLINE + v, color.r, color.g, color.b);
      colorAttribute.needsUpdate = true;
    },
  };
}

function createMarkMesh(books, mark) {
  const shape = MARK_SHAPES[mark];
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(...shape.size), new THREE.MeshBasicMaterial({ color: shape.color }), books.length);
  const lift = new THREE.Matrix4().makeTranslation(0, shape.offsetY, 0);
  const hiddenMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  const write = (hiddenIds = new Set()) => {
    books.forEach((book, index) => {
      mesh.setMatrixAt(index, hiddenIds.has(book.id) ? hiddenMatrix : bookMatrixOf(book).multiply(lift));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  write();
  return { mesh, write };
}

// The multi-tag glyph (docs/tags-vocabulary.md, decision 5): a small diamond
// on the spine of a book that carries more than one toggled tag.
const GLYPH_GEOMETRY = new THREE.BoxGeometry(0.026, 0.026, 0.008).rotateZ(Math.PI / 4);
const GLYPH_OFFSET = new THREE.Matrix4().makeTranslation(0, BOOK.height / 2 - 0.035, BOOK.depth / 2 + 0.005);

function createGlyphMesh(books) {
  const mesh = new THREE.InstancedMesh(GLYPH_GEOMETRY, new THREE.MeshBasicMaterial({ toneMapped: false }), books.length);
  const bookById = new Map(books.map((book) => [book.id, book]));
  const hiddenMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  let marked = [];
  let colorOf = new Map();
  mesh.count = 0;
  const write = (hiddenIds = new Set()) => {
    marked.forEach((book, index) => mesh.setMatrixAt(index, hiddenIds.has(book.id) ? hiddenMatrix : bookMatrixOf(book).multiply(GLYPH_OFFSET)));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  };
  return {
    mesh,
    write,
    copyOf(book) {
      const color = colorOf.get(book.id);
      if (!color) return undefined;
      const copy = new THREE.Mesh(GLYPH_GEOMETRY.clone(), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
      copy.applyMatrix4(GLYPH_OFFSET);
      return copy;
    },
    show(colors) {
      colorOf = colors;
      marked = [...colors.keys()].map((id) => bookById.get(id));
      marked.forEach((book, index) => mesh.setColorAt(index, colors.get(book.id)));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.count = marked.length;
      write();
    },
  };
}

function createPickingMesh(books) {
  const mesh = new THREE.InstancedMesh(BOOK_GEOMETRY, new THREE.MeshBasicMaterial({ visible: false }), books.length);
  const hiddenMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  const write = (hiddenIds = new Set()) => {
    books.forEach((book, index) => {
      mesh.setMatrixAt(index, hiddenIds.has(book.id) ? hiddenMatrix : bookMatrixOf(book));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  };
  write();
  return { mesh, write };
}

function hiddenIdsOf(books, pulledIds) {
  const hiddenIds = new Set(pulledIds);
  for (const book of books) {
    if (isParkedBook(book)) hiddenIds.add(book.id);
  }
  return hiddenIds;
}

