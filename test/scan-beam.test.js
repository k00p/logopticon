// LOG-SCENE-005: the beam is a faint overlay, visible from the booth, and
// reduced motion uses gold.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  createScanBeam, REDUCED_MARK_OPACITY, REDUCED_MARK_SCALE,
} from '../src/scene/scan-beam.js';
import { PALETTE } from '../src/palette.js';
import { BEAM_OPACITY, BEAM_WEDGE } from '../src/scene/scan-sweep.js';
import { BOOTH } from '../src/scene/booth.js';
import { BOOTH_LOOK_DROP, FIELD_OF_VIEW } from '../src/camera/view-constants.js';
import { PORTRAIT_FIELD_OF_VIEW } from '../src/camera/field-of-view.js';
import { TOWER_CENTER } from '../src/layout/tower-layout.js';

const BOOKS = [
  { id: 1, position: [8, 1, 0], rotationY: 0 },
  { id: 2, position: [8.1, 1, 0], rotationY: 0 },
];
const SUN_ANGLE = -Math.PI / 2;
const CAMP_RADIUS = 24;

test('the scan beam stays hidden until a sweep starts', () => {
  const beam = createScanBeam(BOOKS);
  assert.equal(beam.object.visible, false);
  beam.showSweep(SUN_ANGLE);
  assert.equal(beam.object.visible, true);
  const wedge = beam.object.children[0];
  assert.equal(wedge.material.opacity, BEAM_OPACITY);
  assert.equal(wedge.material.color.getHex(), PALETTE.orbCore);
  assert.ok(BEAM_OPACITY < 0.25);
  beam.hide();
  assert.equal(beam.object.visible, false);
});

test('reduced motion paints the pulse gold and does not need a sweep', () => {
  const beam = createScanBeam(BOOKS);
  beam.showPulses([1, 2], 1, { reducedMotion: true });
  const pulses = beam.object.children[1];
  const markMatrix = new THREE.Matrix4();
  const markScale = new THREE.Vector3();
  pulses.getMatrixAt(0, markMatrix);
  markMatrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), markScale);
  assert.equal(beam.object.visible, true);
  assert.equal(beam.object.children.length, 2);
  assert.equal(pulses.material.color.getHex(), PALETTE.lcarsGold);
  assert.equal(pulses.material.opacity, REDUCED_MARK_OPACITY);
  assert.equal(pulses.material.blending, THREE.NormalBlending);
  assert.ok(Math.abs(markScale.x - REDUCED_MARK_SCALE) < 1e-5);
  assert.ok(REDUCED_MARK_SCALE > 1.5);
  assert.equal(pulses.count, 2);
  beam.hide();
  assert.equal(beam.object.visible, false);
});

test('a normal pulse stays orb-core additive after a reduced-motion mark', () => {
  const beam = createScanBeam(BOOKS);
  beam.showPulses([1, 2], 1, { reducedMotion: true });
  beam.showPulses([1, 2], 1);
  const pulses = beam.object.children[1];
  assert.equal(pulses.material.color.getHex(), PALETTE.orbCore);
  assert.equal(pulses.material.blending, THREE.AdditiveBlending);
  beam.hide();
});

test('the beam is a shallow wedge, not a solid lighthouse', () => {
  const beam = createScanBeam(BOOKS);
  const wedge = beam.object.children[0];
  assert.equal(wedge.geometry.type, 'ExtrudeGeometry');
  assert.equal(wedge.material.blending, THREE.AdditiveBlending);
  assert.equal(wedge.material.depthWrite, false);
  assert.ok(BEAM_WEDGE <= Math.PI / 12);
});

test('the booth camera hits the wedge face in tower, radial, and phone views', () => {
  const beam = createScanBeam(BOOKS);
  beam.setCampRadius(CAMP_RADIUS);
  beam.showSweep(SUN_ANGLE);
  const wedge = beam.object.children[0];

  assert.ok(boothHits(wedge, {
    lookAt: [TOWER_CENTER.x, BOOTH.eyeHeight + 9, TOWER_CENTER.z],
    fov: FIELD_OF_VIEW,
    aspect: 1280 / 720,
  }) > 0, 'tower booth');

  assert.ok(boothHits(wedge, {
    lookAt: [0, BOOTH.eyeHeight - BOOTH_LOOK_DROP, -CAMP_RADIUS],
    fov: FIELD_OF_VIEW,
    aspect: 1280 / 720,
  }) > 0, 'radial booth');

  assert.ok(boothHits(wedge, {
    lookAt: [0, BOOTH.eyeHeight - BOOTH_LOOK_DROP, -CAMP_RADIUS],
    fov: PORTRAIT_FIELD_OF_VIEW,
    aspect: 390 / 844,
  }) > 0, 'phone radial booth');

  assert.ok(boothHits(wedge, {
    lookAt: [TOWER_CENTER.x, BOOTH.eyeHeight + 9, TOWER_CENTER.z],
    fov: PORTRAIT_FIELD_OF_VIEW,
    aspect: 390 / 844,
  }) > 0, 'phone tower booth');
});

test('a vertical plane through the booth axis is edge-on from the booth', () => {
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(20, 3.2));
  plane.geometry.translate(12, 1.6, 0);
  plane.rotation.y = -SUN_ANGLE;
  plane.updateMatrixWorld(true);
  assert.equal(boothHits(plane, {
    lookAt: [0, BOOTH.eyeHeight - BOOTH_LOOK_DROP, -CAMP_RADIUS],
    fov: FIELD_OF_VIEW,
    aspect: 1280 / 720,
  }), 0);
});

function boothHits(mesh, { lookAt, fov, aspect }) {
  const camera = new THREE.PerspectiveCamera(fov, aspect, 0.05, 5000);
  camera.position.set(0, BOOTH.eyeHeight, 0);
  camera.lookAt(...lookAt);
  camera.updateMatrixWorld(true);
  mesh.updateMatrixWorld(true);
  const raycaster = new THREE.Raycaster();
  let hits = 0;
  for (const x of [-0.35, 0, 0.35]) {
    for (const y of [-0.45, -0.15, 0.15]) {
      raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
      hits += raycaster.intersectObject(mesh, false).length;
    }
  }
  return hits;
}
