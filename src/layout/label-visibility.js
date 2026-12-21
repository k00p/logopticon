// Projects planned labels through the booth camera so a test can catch overlaps
// before a play-through. Uses the same field of view and eye pose as the app.

import * as THREE from 'three';
import { BOOTH } from '../scene/booth.js';
import { BOOTH_LOOK_DROP, FAR_PLANE, FIELD_OF_VIEW, NEAR_PLANE } from '../camera/view-constants.js';

export const PLAY_VIEWPORT = Object.freeze({ width: 1600, height: 900 });

// `heading` is 0 toward the sun (-Z) and increases to the viewer's right,
// matching the facing readout in the play harness.
export function boothCamera({ heading, campRadius, aspect = PLAY_VIEWPORT.width / PLAY_VIEWPORT.height }) {
  const eye = new THREE.Vector3(0, BOOTH.eyeHeight, 0);
  const target = new THREE.Vector3(
    -Math.sin(heading) * campRadius,
    eye.y - BOOTH_LOOK_DROP,
    -Math.cos(heading) * campRadius,
  );
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, aspect, NEAR_PLANE, FAR_PLANE);
  camera.position.copy(eye);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return camera;
}

export function screenBoxOf(label, camera, viewport = PLAY_VIEWPORT) {
  const mid = midpointOf(label).applyMatrix4(camera.matrixWorldInverse);
  if (mid.z >= 0) return undefined; // behind the camera (Three.js looks down -Z)
  const projected = [];
  for (const corner of cornersOf(label, camera)) {
    const view = corner.clone().applyMatrix4(camera.matrixWorldInverse);
    if (view.z >= -NEAR_PLANE) continue;
    const clip = corner.project(camera);
    if (Math.abs(clip.x) > 2 || Math.abs(clip.y) > 2) continue;
    projected.push(clip);
  }
  if (projected.length < 2) return undefined;
  const xs = projected.map((point) => ((point.x + 1) / 2) * viewport.width);
  const ys = projected.map((point) => ((1 - point.y) / 2) * viewport.height);
  const box = {
    id: label.id,
    kind: label.kind,
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
  if (box.right < 0 || box.left > viewport.width || box.bottom < 0 || box.top > viewport.height) return undefined;
  return box;
}

function midpointOf(label) {
  if (label.placement === 'floor') {
    const angle = (label.angle0 + label.angle1) / 2;
    const radius = (label.radius0 + label.radius1) / 2;
    return new THREE.Vector3(radius * Math.cos(angle), label.y, radius * Math.sin(angle));
  }
  return new THREE.Vector3(label.x, label.y, label.z);
}

// A two-pixel inset ignores hairline AABB touches at the corners of
// diagonally neighbouring labels. The stacked-caption bug this catches was
// tens of pixels of overlap in the middle of the booth view.
const OVERLAP_INSET = 2;

export function overlappingPairs(boxes, gap = 0) {
  const pairs = [];
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      if (boxesOverlap(inset(boxes[i], OVERLAP_INSET), inset(boxes[j], OVERLAP_INSET), gap)) {
        pairs.push([boxes[i], boxes[j]]);
      }
    }
  }
  return pairs;
}

function inset(box, pad) {
  return { ...box, left: box.left + pad, right: box.right - pad, top: box.top + pad, bottom: box.bottom - pad };
}

function boxesOverlap(a, b, gap) {
  return a.left < b.right + gap && a.right + gap > b.left && a.top < b.bottom + gap && a.bottom + gap > b.top;
}

function cornersOf(label, camera) {
  if (label.placement === 'floor') {
    const mid = (label.angle0 + label.angle1) / 2;
    return [label.angle0, mid, label.angle1].flatMap((angle) => [
      pointAt(label.radius0, angle, label.y),
      pointAt(label.radius1, angle, label.y),
    ]);
  }
  const center = new THREE.Vector3(label.x, label.y, label.z);
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  camera.matrixWorld.extractBasis(right, up, new THREE.Vector3());
  return [1, -1].flatMap((sx) => [1, -1].map((sy) => (
    center.clone().addScaledVector(right, sx * label.width / 2).addScaledVector(up, sy * label.height / 2)
  )));
}

function pointAt(radius, angle, y) {
  return new THREE.Vector3(radius * Math.cos(angle), y, radius * Math.sin(angle));
}
