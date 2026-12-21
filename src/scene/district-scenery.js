// The living layout's districts (vision §2, phase L2): each toggled tag paints
// its wedge of the floor in its tint, a glowing portal ring opens under every
// shelf, and the shelves rise out of the portals. The Off topic shelf is drawn
// the same way in a quiet plum, and the Near district (phase D1) in pale orb
// ice. rise(progress) runs the rising, 0 to 1.

import * as THREE from 'three';
import { districtTintAt, NEAR_TINT, OFF_TOPIC_TINT } from '../palette.js';
import { DISTRICT_KINDS } from '../layout/living-layout.js';
import { AISLE_WIDTH } from '../layout/dimensions.js';
import { LineBuilder } from './line-builder.js';
import { sectorFillMesh, sectorOutline } from './floor-sectors.js';
import { createShelfWireframes } from './shelf-wireframes.js';
import { createLabels, createTextSprite } from './labels.js';
import { fadedOpacities, LABEL_KINDS } from '../layout/label-plan.js';

export const OFF_TOPIC_NAME = 'Off topic';
const FILL_OPACITY = 0.16;
// Pale ice on a dark floor needs a thicker wash than a saturated tag tint to
// read as its own district.
const NEAR_FILL_OPACITY = 0.62;
const NEAR_NAME_INK = 0x1a1040; // deep violet: the pale wash would swallow a pale name
const PORTAL_RADIUS = 0.75;
const PORTAL_SEGMENTS = 40;
const PORTAL_HEIGHT = 0.04;
const PORTAL_OPEN_OPACITY = 1;
const PORTAL_SETTLED_OPACITY = 0.5;
const MIN_RISE = 0.001; // a zero scale would make the shelf matrix singular
const SIGN_HEIGHT = 0.42;
const SIGN_LIFT = 3.1;
const SIGN_FADE = Object.freeze({ near: 70, far: 120, hideWhenClose: false });

export function tintOfDistrict(district) {
  if (district.kind === DISTRICT_KINDS.offTopic) return OFF_TOPIC_TINT;
  if (district.kind === DISTRICT_KINDS.near) return NEAR_TINT;
  return districtTintAt(district.order);
}

// nameOf(slug) gives a tag's display name; the Near district brings its own name.
export function createDistrictScenery({ districts, bays }, { nameOf }) {
  const group = new THREE.Group();
  const districtBays = bays.filter((bay) => bay.districtId !== undefined);
  const named = districts.map((district) => ({
    ...district,
    name: district.name ?? (district.kind === DISTRICT_KINDS.offTopic ? OFF_TOPIC_NAME : nameOf(district.id)),
    color: new THREE.Color(tintOfDistrict(district)),
  }));
  const portals = createPortals(named, districtBays);
  const shelves = new THREE.Group();
  shelves.add(createShelfWireframes(districtBays));
  const labels = createLabels({ regions: named.map(labelRegionOf), bays: districtBays });
  const signs = named.map(createDistrictSign);
  group.add(createPaint(named), portals, shelves, labels.object, ...signs.map(({ sprite }) => sprite));
  return {
    object: group,
    rise(progress) {
      shelves.scale.y = Math.max(MIN_RISE, progress);
      portals.material.opacity = PORTAL_OPEN_OPACITY + (PORTAL_SETTLED_OPACITY - PORTAL_OPEN_OPACITY) * progress;
    },
    fadeNearSigns(camera) {
      labels.fadeNearSigns(camera);
      for (const { sprite, label } of signs) {
        sprite.material.opacity = fadedOpacities(label, sprite.position.distanceTo(camera.position)).label;
        sprite.visible = sprite.material.opacity > 0;
      }
    },
    tintCaption: labels.tintCaption,
  };
}

export function fillOpacityOf(district) {
  return district.kind === DISTRICT_KINDS.near ? NEAR_FILL_OPACITY : FILL_OPACITY;
}

function createPaint(districts) {
  const group = new THREE.Group();
  const lines = new LineBuilder();
  for (const district of districts) lines.addLoop(sectorOutline(district), district.color);
  for (const opacity of new Set(districts.map(fillOpacityOf))) {
    const fills = districts.filter((district) => fillOpacityOf(district) === opacity);
    group.add(sectorFillMesh(fills.map((district) => ({ region: district, color: district.color })), opacity));
  }
  group.add(lines.build({ transparent: true, opacity: 0.9 }));
  return group;
}

function createPortals(districts, bays) {
  const colorOf = new Map(districts.map((district) => [district.id, district.color]));
  const lines = new LineBuilder();
  for (const bay of bays) {
    const ring = Array.from({ length: PORTAL_SEGMENTS }, (_, i) => {
      const angle = (i / PORTAL_SEGMENTS) * 2 * Math.PI;
      return [bay.x + Math.cos(angle) * PORTAL_RADIUS, PORTAL_HEIGHT, bay.z + Math.sin(angle) * PORTAL_RADIUS];
    });
    lines.addLoop(ring, colorOf.get(bay.districtId));
  }
  return lines.build({ transparent: true, opacity: PORTAL_OPEN_OPACITY, blending: THREE.AdditiveBlending, depthWrite: false });
}

// The radial floor's section label paints the name on the district's floor.
function labelRegionOf(district) {
  return {
    id: `section-district-${district.id}`, kind: LABEL_KINDS.section, name: district.name, workCount: district.workCount,
    tint: district.kind === DISTRICT_KINDS.near ? NEAR_NAME_INK : district.color.getHex(), angle0: district.angle0, angle1: district.angle1, radius0: district.radius0, radius1: district.radius1,
  };
}

// An upright sign over the district's aisle, readable from orbit and the tower.
function createDistrictSign(district) {
  const sprite = createTextSprite(`${district.name} · ${district.workCount}`, { worldHeight: SIGN_HEIGHT, color: district.color });
  const angle = (district.angle0 + district.angle1) / 2;
  const radius = district.radius0 + AISLE_WIDTH / 2;
  sprite.position.set(radius * Math.cos(angle), SIGN_LIFT, radius * Math.sin(angle));
  return { sprite, label: { fade: SIGN_FADE, anchor: undefined } };
}
