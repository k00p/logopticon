// A shallow orb-core wedge that sweeps from the booth, plus a one-shot pulse on
// the hollow books a cluster names (LOG-SCENE-005). The wedge stays faint so
// it does not wash out the sun, and it shows a face from the booth camera.
// Reduced motion skips the sweep and holds a steady gold mark. The mark uses
// normal blending so #ffcc66 covers the hollow green instead of adding into
// the tower glow, and it is wide enough to read on a phone tower.

import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { BOOK, BOOTH_RADIUS } from '../layout/dimensions.js';
import { bookMatrixOf } from './book-matrix.js';
import {
  BEAM_HEIGHT, BEAM_OPACITY, BEAM_WEDGE, beamOuterRadius,
} from './scan-sweep.js';

const PULSE_SCALE = 1.35;
const PULSE_OPACITY_BASE = 0.2;
const PULSE_OPACITY_GAIN = 0.4;
const REDUCED_PULSE = 1;
export const REDUCED_MARK_SCALE = 2;
export const REDUCED_MARK_OPACITY = 0.92;
const BOOK_GEOMETRY = new THREE.BoxGeometry(BOOK.thickness, BOOK.height, BOOK.depth);

export function createScanBeam(books) {
  const beam = createBeamMesh();
  const pulses = createPulseMesh(books);
  const object = new THREE.Group();
  object.add(beam.mesh, pulses.mesh);
  object.visible = false;

  return {
    object,
    setCampRadius(campRadius) {
      beam.setOuterRadius(beamOuterRadius(campRadius));
    },
    showSweep(layoutAngle) {
      object.visible = true;
      beam.mesh.visible = true;
      beam.mesh.rotation.y = -layoutAngle;
    },
    hideSweep() {
      beam.mesh.visible = false;
      object.visible = pulses.isActive;
    },
    showPulses(bookIds, amount, { reducedMotion = false } = {}) {
      object.visible = true;
      pulses.show(bookIds, amount, reducedMotion);
      if (!beam.mesh.visible && !pulses.isActive) object.visible = false;
    },
    hidePulses() {
      pulses.hide();
      if (!beam.mesh.visible) object.visible = false;
    },
    hide() {
      beam.mesh.visible = false;
      pulses.hide();
      object.visible = false;
    },
  };
}

function createBeamMesh() {
  const material = new THREE.MeshBasicMaterial({
    color: PALETTE.orbCore,
    transparent: true,
    opacity: BEAM_OPACITY,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const mesh = new THREE.Mesh(beamGeometry(beamOuterRadius(24)), material);
  mesh.visible = false;
  mesh.frustumCulled = false;
  return {
    mesh,
    setOuterRadius(outerRadius) {
      mesh.geometry.dispose();
      mesh.geometry = beamGeometry(outerRadius);
    },
  };
}

function beamGeometry(outerRadius) {
  const inner = BOOTH_RADIUS;
  const outer = Math.max(outerRadius, inner + 1);
  const half = BEAM_WEDGE / 2;
  const shape = new THREE.Shape();
  shape.moveTo(inner * Math.cos(-half), inner * Math.sin(-half));
  shape.lineTo(outer * Math.cos(-half), outer * Math.sin(-half));
  shape.absarc(0, 0, outer, -half, half, false);
  shape.lineTo(inner * Math.cos(half), inner * Math.sin(half));
  shape.absarc(0, 0, inner, half, -half, true);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: BEAM_HEIGHT,
    bevelEnabled: false,
    curveSegments: 10,
  });
  // Shape Y becomes world Z, and the extrusion rises from the floor.
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, BEAM_HEIGHT, 0);
  return geometry;
}

function createPulseMesh(books) {
  const material = new THREE.MeshBasicMaterial({
    color: PALETTE.orbCore,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.InstancedMesh(BOOK_GEOMETRY, material, Math.max(books.length, 1));
  mesh.count = 0;
  mesh.frustumCulled = false;
  const bookById = new Map(books.map((book) => [book.id, book]));
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  let active = false;

  return {
    mesh,
    get isActive() {
      return active;
    },
    show(bookIds, amount, reducedMotion) {
      const pulse = reducedMotion ? REDUCED_PULSE : amount;
      setPulseLook(material, reducedMotion, pulse);
      const scale = reducedMotion ? REDUCED_MARK_SCALE : 1 + (PULSE_SCALE - 1) * pulse;
      const ids = [...bookIds];
      ids.forEach((id, index) => {
        const book = bookById.get(id);
        if (!book?.position) {
          mesh.setMatrixAt(index, hidden);
          return;
        }
        const matrix = bookMatrixOf(book);
        matrix.scale(new THREE.Vector3(scale, scale, scale));
        mesh.setMatrixAt(index, matrix);
      });
      mesh.count = ids.length;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = ids.length > 0 && pulse > 0;
      active = mesh.visible;
    },
    hide() {
      mesh.count = 0;
      mesh.visible = false;
      active = false;
    },
  };
}

function setPulseLook(material, reducedMotion, pulse) {
  const blending = reducedMotion ? THREE.NormalBlending : THREE.AdditiveBlending;
  if (material.blending !== blending) {
    material.blending = blending;
    material.needsUpdate = true;
  }
  material.color.setHex(reducedMotion ? PALETTE.lcarsGold : PALETTE.orbCore);
  material.opacity = reducedMotion
    ? REDUCED_MARK_OPACITY
    : PULSE_OPACITY_BASE + PULSE_OPACITY_GAIN * pulse;
}
