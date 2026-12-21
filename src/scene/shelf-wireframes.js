// Wireframe shelf bays: violet uprights, cyan deck edges, no solid boards (§2.3).

import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { BAY } from '../layout/dimensions.js';
import { LineBuilder } from './line-builder.js';

const UPRIGHT = new THREE.Color(PALETTE.shelfViolet);
const DECK = new THREE.Color(PALETTE.shelfCyan).multiplyScalar(0.8);

export function createShelfWireframes(bays) {
  const lines = new LineBuilder();
  for (const bay of bays) addBay(lines, bay);
  return lines.build({ transparent: true, opacity: 0.85 });
}

function addBay(lines, bay) {
  const toWorld = bayTransform(bay);
  const halfWidth = BAY.width / 2;
  const halfDepth = BAY.depth / 2;
  const footprint = [[-halfWidth, -halfDepth], [halfWidth, -halfDepth], [halfWidth, halfDepth], [-halfWidth, halfDepth]];
  for (const [x, z] of footprint) lines.addSegment(toWorld(x, 0, z), toWorld(x, BAY.height, z), UPRIGHT);
  for (const height of [...BAY.deckHeights, BAY.height]) {
    lines.addLoop(footprint.map(([x, z]) => toWorld(x, height, z)), DECK);
  }
}

function bayTransform(bay) {
  const cos = Math.cos(bay.rotationY);
  const sin = Math.sin(bay.rotationY);
  return (x, y, z) => [bay.x + x * cos + z * sin, y, bay.z - x * sin + z * cos];
}
