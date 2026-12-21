// The Logopticon: a ground-level watchtower pad at the center of the plane,
// with its deck ring painted on the floor and a wireframe canopy overhead. The
// camera stands in the middle of the pad, and the whole circle of the library
// lies around it (§4.1).

import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { BOOTH_RADIUS } from '../layout/dimensions.js';

export const BOOTH = Object.freeze({
  radius: BOOTH_RADIUS,
  eyeHeight: 1.7, // above the ground, a natural standing eye height
  canopyHeight: 4.6, // above the ground; the same top as before the booth was lowered
});

const SEGMENTS = 32;
const POST_COUNT = 8;
const PAINT_LIFT = 0.01; // keeps floor paint off the grid plane
const DECK_RING_WIDTH = 0.15;
const DECK_RING_INSET = 0.2; // from the pad edge, as on the old raised deck

export function createBooth() {
  const booth = new THREE.Group();
  booth.add(createPad(), createDeckRing(), createCanopy());
  return booth;
}

// The dark disc where the raised plinth used to stand.
function createPad() {
  const pad = laidFlat(new THREE.CircleGeometry(BOOTH.radius, SEGMENTS), PALETTE.lcarsBlack);
  pad.position.y = PAINT_LIFT / 2;
  return pad;
}

function createDeckRing() {
  const outer = BOOTH.radius - DECK_RING_INSET;
  return laidFlat(new THREE.RingGeometry(outer - DECK_RING_WIDTH, outer, SEGMENTS), PALETTE.shelfCyan);
}

function laidFlat(geometry, color) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = PAINT_LIFT;
  return mesh;
}

function createCanopy() {
  const top = BOOTH.canopyHeight;
  const material = new THREE.LineBasicMaterial({ color: PALETTE.shelfCyan });
  const ringPoints = Array.from({ length: SEGMENTS + 1 }, (_, i) => {
    const angle = (i / SEGMENTS) * 2 * Math.PI;
    return new THREE.Vector3(BOOTH.radius * Math.cos(angle), top, BOOTH.radius * Math.sin(angle));
  });
  const posts = [];
  for (let i = 0; i < POST_COUNT; i += 1) {
    const angle = (i / POST_COUNT) * 2 * Math.PI;
    const x = BOOTH.radius * Math.cos(angle);
    const z = BOOTH.radius * Math.sin(angle);
    posts.push(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, top, z));
  }
  const canopy = new THREE.Group();
  canopy.add(
    new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPoints), material),
    new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(posts), material),
  );
  return canopy;
}
