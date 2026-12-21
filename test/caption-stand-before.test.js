import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LABEL_KINDS, planLabels } from '../src/layout/label-plan.js';
import { BAY, BOOK } from '../src/layout/dimensions.js';
import { EYE_HEIGHT } from '../src/camera/walk-mover.js';
import { baseFieldOfViewFor } from '../src/camera/field-of-view.js';
import { FAR_PLANE, NEAR_PLANE } from '../src/camera/view-constants.js';

// Mirrors CameraRig.standBefore for a radial bay: 1.7 m in front of the bay
// centre, at walking eye height, looking at the eye-level deck.
const STAND_OFF_FROM_BAY = 1.7;
const BOOK_LOOK_HEIGHT = BAY.deckHeights[1] + BOOK.height / 2;
const EDGE_MARGIN_PX = 8;

const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 720 },
  { name: 'phone', width: 390, height: 844 },
];
const CAPTIONS = {
  'one line': 'Esme Ellery',
  'two lines': 'Jonah Jessop … Pia Garrow Jr',
};

function standBeforeCamera({ width, height }) {
  const aspect = width / height;
  const camera = new THREE.PerspectiveCamera(baseFieldOfViewFor(aspect), aspect, NEAR_PLANE, FAR_PLANE);
  camera.position.set(0, EYE_HEIGHT, STAND_OFF_FROM_BAY);
  camera.lookAt(0, BOOK_LOOK_HEIGHT, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return camera;
}

function bayCaption(bayId, caption) {
  const bays = [{ id: bayId, regionId: 'r', x: 0, z: 0, caption }];
  return planLabels({ regions: [], bays }).find((label) => label.kind === LABEL_KINDS.bay);
}

function screenY(camera, viewport, worldY) {
  return ((1 - new THREE.Vector3(0, worldY, 0).project(camera).y) / 2) * viewport.height;
}

for (const viewport of VIEWPORTS) {
  for (const bayId of [0, 1]) {
    for (const [lines, caption] of Object.entries(CAPTIONS)) {
      const lane = bayId % 2 === 0 ? 'lower' : 'higher';
      test(`a ${lines} caption on the ${lane} lane is inside the ${viewport.name} frame at stand-before range`, () => {
        const camera = standBeforeCamera(viewport);
        const label = bayCaption(bayId, caption);
        const top = screenY(camera, viewport, label.y + label.height / 2);
        const bottom = screenY(camera, viewport, label.y - label.height / 2);
        assert.ok(top >= EDGE_MARGIN_PX, `caption top at ${top.toFixed(0)} px`);
        assert.ok(bottom <= viewport.height - EDGE_MARGIN_PX, `caption bottom at ${bottom.toFixed(0)} px`);
      });
    }
  }
}
