// The tower's frame and signs (vision §2): wireframe bays for every floor in the
// same violet and cyan as the radial shelves, a gold ring at each new section,
// and a spire that keeps rising into the haze. Floor signs fade in as you fly
// near them; section signs read from far away.

import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { BAY } from '../layout/dimensions.js';
import { DECK_PITCH, SPIRE_HEIGHT, TOWER_CENTER, TOWER_FACES } from '../layout/tower-layout.js';
import { closeScale, fadedOpacities } from '../layout/label-plan.js';
import { LineBuilder } from './line-builder.js';
import { createTextSprite } from './labels.js';

const UPRIGHT = new THREE.Color(PALETTE.shelfViolet);
const DECK = new THREE.Color(PALETTE.shelfCyan).multiplyScalar(0.8);
const SECTION_RING = new THREE.Color(PALETTE.lcarsGold);
const FLOOR_SIGN_HEIGHT = 0.26;
const SECTION_SIGN_HEIGHT = 0.9;
const SIGN_OUT = 1.25; // from the tower axis, clear of the books
const SECTION_SIGN_OUT = 2.4;
export const TOWER_FLOOR_SIGN_FADE = Object.freeze({ near: 16, far: 30, hideWhenClose: false });
export const TOWER_SECTION_SIGN_FADE = Object.freeze({ near: 120, far: 170, hideWhenClose: false });
// Up close a sign would fill the view, so it stops growing on screen: full
// size from these distances out, smaller (in world units) inside them.
export const FLOOR_SIGN_FULL_SIZE_FROM = 6;
export const SECTION_SIGN_FULL_SIZE_FROM = 14;
const HALF = BAY.width / 2 + BAY.depth;
// Section signs alternate between the tower's right and left faces as seen
// from the booth, so short floors near the ground never stack two signs.
const SECTION_SIGN_FACES = Object.freeze([1, 3]);

export function createTowerScenery(arrangement) {
  const group = new THREE.Group();
  group.add(createFrame(arrangement));
  const signs = [];
  const captionOfBay = new Map();
  let sectionIndex = 0;
  arrangement.floors.forEach((floor, index) => {
    const floorSign = sign(`${floor.name} · ${floor.workCount}`, {
      height: FLOOR_SIGN_HEIGHT, color: PALETTE.lcarsLavender, face: floor.firstFace, out: SIGN_OUT, y: floor.baseY + 0.32, fade: TOWER_FLOOR_SIGN_FADE, fullSizeFrom: FLOOR_SIGN_FULL_SIZE_FROM,
    });
    signs.push(floorSign);
    for (let k = 0; k < TOWER_FACES; k += 1) captionOfBay.set(floor.firstBayId + k, floorSign.sprite);
    if (index === 0 || arrangement.floors[index - 1].section !== floor.section) {
      const face = SECTION_SIGN_FACES[sectionIndex % SECTION_SIGN_FACES.length];
      sectionIndex += 1;
      signs.push(sign(floor.section, {
        height: SECTION_SIGN_HEIGHT, color: PALETTE.lcarsGold, face, out: SECTION_SIGN_OUT, y: floor.baseY + 0.6, fade: TOWER_SECTION_SIGN_FADE, fullSizeFrom: SECTION_SIGN_FULL_SIZE_FROM,
      }));
    }
  });
  signs.forEach(({ sprite }) => group.add(sprite));
  return {
    object: group,
    fadeNearSigns(camera) {
      for (const { sprite, label, fullSize, fullSizeFrom } of signs) {
        const distance = sprite.position.distanceTo(camera.position);
        const opacity = fadedOpacities(label, distance).label;
        sprite.material.opacity = opacity;
        sprite.visible = opacity > 0;
        sprite.scale.copy(fullSize).multiplyScalar(closeScale(distance, fullSizeFrom));
      }
    },
    tintCaption(bayId, color) {
      const caption = captionOfBay.get(bayId);
      if (caption) caption.material.color.copy(color ?? caption.userData.restingColor);
    },
  };
}

function sign(text, { height, color, face, out, y, fade, fullSizeFrom }) {
  const sprite = createTextSprite(text, { worldHeight: height, color });
  const angle = (face * 2 * Math.PI) / TOWER_FACES;
  sprite.position.set(TOWER_CENTER.x + Math.sin(angle) * out, y, TOWER_CENTER.z + Math.cos(angle) * out);
  return { sprite, label: { fade, anchor: undefined }, fullSize: sprite.scale.clone(), fullSizeFrom };
}

function createFrame({ floors, bays, focus }) {
  const lines = new LineBuilder();
  for (const bay of bays) addFloorBay(lines, bay);
  const corners = [[-HALF, -HALF], [HALF, -HALF], [HALF, HALF], [-HALF, HALF]];
  const at = (x, y, z) => [TOWER_CENTER.x + x, y, TOWER_CENTER.z + z];
  for (let index = 1; index < floors.length; index += 1) {
    if (floors[index].section !== floors[index - 1].section) lines.addLoop(corners.map(([x, z]) => at(x, floors[index].baseY, z)), SECTION_RING);
  }
  const top = focus.height;
  for (const [x, z] of corners) lines.addSegment(at(x, 0, z), at(x, top, z), UPRIGHT);
  for (const [x, z] of corners) lines.addSegment(at(x, top, z), at(0, top + SPIRE_HEIGHT, 0), UPRIGHT);
  for (let y = top; y < top + SPIRE_HEIGHT; y += 4) {
    const shrink = 1 - (y - top) / SPIRE_HEIGHT;
    lines.addLoop(corners.map(([x, z]) => at(x * shrink, y, z * shrink)), DECK);
  }
  return lines.build({ transparent: true, opacity: 0.85 });
}

function addFloorBay(lines, bay) {
  const cos = Math.cos(bay.rotationY);
  const sin = Math.sin(bay.rotationY);
  const toWorld = (x, y, z) => [bay.x + x * cos + z * sin, y, bay.z - x * sin + z * cos];
  const halfWidth = BAY.width / 2;
  const halfDepth = BAY.depth / 2;
  const footprint = [[-halfWidth, -halfDepth], [halfWidth, -halfDepth], [halfWidth, halfDepth], [-halfWidth, halfDepth]];
  for (let deck = 0; deck <= bay.deckCount; deck += 1) {
    lines.addLoop(footprint.map(([x, z]) => toWorld(x, bay.y + deck * DECK_PITCH, z)), DECK);
  }
}
