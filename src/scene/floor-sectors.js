// Annular sectors painted flat on the floor: the radial floor's regions and the
// living layout's districts. Angle `a` is measured so x = r cos a, z = r sin a.

import * as THREE from 'three';

export const FILL_HEIGHT = 0.02;
export const OUTLINE_HEIGHT = 0.03;
const RADIANS_PER_ARC_STEP = THREE.MathUtils.degToRad(2);

// A closed annular sector: inner arc out, outer arc back.
export function sectorOutline(region) {
  const inner = arcPoints(region.radius0, region.angle0, region.angle1);
  const outer = arcPoints(region.radius1, region.angle0, region.angle1).reverse();
  return [...inner, ...outer];
}

export function arcPoints(radius, angle0, angle1) {
  const steps = Math.max(1, Math.ceil((angle1 - angle0) / RADIANS_PER_ARC_STEP));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = angle0 + ((angle1 - angle0) * i) / steps;
    return [radius * Math.cos(angle), OUTLINE_HEIGHT, radius * Math.sin(angle)];
  });
}

// fills: [{ region, color }], all drawn at one opacity in one mesh.
export function sectorFillMesh(fills, opacity) {
  const positions = [];
  const colors = [];
  for (const { region, color } of fills) {
    for (const vertex of sectorTriangles(region)) {
      positions.push(...vertex);
      colors.push(color.r, color.g, color.b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide,
    // Pulls the paint toward the camera so the grid floor 2 cm below never wins
    // the depth test from far away.
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  return new THREE.Mesh(geometry, material);
}

function* sectorTriangles(region) {
  const inner = arcPoints(region.radius0, region.angle0, region.angle1).map(liftToFill);
  const outer = arcPoints(region.radius1, region.angle0, region.angle1).map(liftToFill);
  for (let i = 0; i < inner.length - 1; i += 1) {
    yield* [inner[i], outer[i], outer[i + 1], inner[i], outer[i + 1], inner[i + 1]];
  }
}

function liftToFill([x, , z]) {
  return [x, FILL_HEIGHT, z];
}
